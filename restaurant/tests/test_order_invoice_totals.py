"""The billed order shows the issued invoice totals, and recovers its own totals on cancellation."""

import json
import os
import subprocess
from uuid import uuid4

import frappe
from frappe.tests.utils import FrappeTestCase
from frappe.utils import flt

from restaurant import pos
from restaurant.tests import test_checkout_acceptance
from restaurant.tests.fixtures import get_test_item_tax_template, get_test_sales_tax_template


class TestOrderInvoiceTotals(FrappeTestCase):
    def setUp(self):
        super().setUp()
        self.checkout = test_checkout_acceptance.TestCheckoutAcceptance()
        self.addCleanup(self.checkout.doCleanups)
        self.checkout.setUp()

    def order_totals(self, name):
        return frappe.db.get_value(
            "Restaurant Order",
            name,
            ["subtotal", "taxed_amount_15", "isv_15", "tax_amount", "grand_total", "status"],
            as_dict=True,
        )

    def _evaluate_pos_js(self, bootstrap_payload, script_body):
        js_path = os.path.join(
            frappe.get_app_path("restaurant"),
            "restaurant",
            "page",
            "restaurant_pos",
            "restaurant_pos.js",
        )
        runner = f"""
const fs = require("fs");
const vm = require("vm");
const code = fs.readFileSync({json.dumps(js_path)}, "utf8");
const bootstrapPayload = {frappe.as_json(bootstrap_payload)};
const sandbox = {{
    console,
    Number, Math, String, Boolean, Array, Object, Map, Set, Date, RegExp, JSON, Promise,
    setTimeout, clearTimeout,
    window: {{ localStorage: {{ getItem: () => null, setItem: () => {{}} }} }},
    document: {{
        createElement: () => ({{ className: "", appendChild: () => {{}}, style: {{}} }}),
        querySelector: () => null,
    }},
    $: () => ({{ find: () => ({{ hide: () => {{}} }}) }}),
    frappe: {{
        pages: {{ "restaurant-pos": {{}} }},
        session: {{ user: "Administrator" }},
        boot: {{ sysdefaults: {{ rounding_method: bootstrapPayload.rounding_method }} }},
        ui: {{
            make_app_page: () => ({{
                main: [{{ appendChild: () => {{}} }}],
                page_form: {{ hide: () => {{}} }},
            }}),
        }},
        utils: {{ escape_html: (s) => String(s ?? "") }},
        call: async () => ({{ message: bootstrapPayload }}),
    }},
}};
sandbox.sandbox = sandbox;
sandbox.frappe.ui.make_app_page = () => {{
    const mainArr = [{{ appendChild: () => {{}} }}];
    mainArr.empty = () => {{}};
    return {{ main: mainArr, page_form: {{ hide: () => {{}} }} }};
}};
vm.createContext(sandbox);
vm.runInContext(code + "\\n;globalThis.LeafRestaurantPOS = LeafRestaurantPOS;", sandbox);
(async () => {{
    const app = new sandbox.LeafRestaurantPOS({{}});
    await app.loadBootstrap(false);
    {script_body}
}})().catch(err => {{
    console.error(err);
    process.exit(1);
}});
"""
        proc = subprocess.run(["node", "-"], input=runner, capture_output=True, text=True, check=True)
        return json.loads(proc.stdout.strip().splitlines()[-1])

    def test_global_discount_is_reflected_on_the_order(self):
        order = self.checkout.make_order()
        before = self.order_totals(order["name"])
        invoice = self.checkout.invoice(
            order, [{"mode_of_payment": self.checkout.cash, "amount": 103.50}], global_discount_percentage=10,
        )
        after = self.order_totals(order["name"])

        self.assertLess(flt(invoice.grand_total), flt(before.grand_total))
        self.assertEqual(flt(after.grand_total, 2), flt(invoice.grand_total, 2))
        self.assertEqual(flt(after.subtotal, 2), flt(invoice.net_total, 2))
        self.assertEqual(flt(after.isv_15, 2), flt(invoice.isv_15, 2))
        self.assertEqual(flt(after.subtotal + after.tax_amount, 2), flt(after.grand_total, 2))

    def test_cancelled_invoice_restores_the_order_totals(self):
        order = self.checkout.make_order()
        before = self.order_totals(order["name"])
        invoice = self.checkout.invoice(
            order, [{"mode_of_payment": self.checkout.cash, "amount": 103.50}], global_discount_percentage=10,
        )
        invoice.reload()
        invoice.flags.ignore_permissions = True
        invoice.cancel()

        reopened = self.order_totals(order["name"])
        self.assertEqual(reopened.status, "En curso")
        self.assertEqual(flt(reopened.grand_total, 2), flt(before.grand_total, 2))
        self.assertEqual(flt(reopened.subtotal, 2), flt(before.subtotal, 2))

    def test_pos_bootstrap_exposes_tax_inclusive_for_inclusive_and_net_templates(self):
        company = self.checkout.sale.company
        profile_name = self.checkout.sale.profile
        net_tpl = get_test_sales_tax_template(company, included_in_print_rate=0, include_18=True)
        incl_tpl = get_test_sales_tax_template(company, included_in_print_rate=1, include_18=True)

        frappe.db.set_value("POS Profile", profile_name, "taxes_and_charges", net_tpl)
        net_boot = pos.get_pos_bootstrap()
        self.assertIs(net_boot["tax_inclusive"], False)
        net_prof = next(p for p in net_boot["pos_profiles"] if p["name"] == profile_name)
        self.assertIs(net_prof["tax_inclusive"], False)

        frappe.db.set_value("POS Profile", profile_name, "taxes_and_charges", incl_tpl)
        incl_boot = pos.get_pos_bootstrap()
        self.assertIs(incl_boot["tax_inclusive"], True)
        incl_prof = next(p for p in incl_boot["pos_profiles"] if p["name"] == profile_name)
        self.assertIs(incl_prof["tax_inclusive"], True)

    def test_baleada_45_tax_inclusive_parity_before_command_after_command_and_on_invoice(self):
        company = self.checkout.sale.company
        profile_name = self.checkout.sale.profile
        incl_tpl = get_test_sales_tax_template(company, included_in_print_rate=1, include_18=True)
        net_tpl = get_test_sales_tax_template(company, included_in_print_rate=0, include_18=True)
        frappe.db.set_value("POS Profile", profile_name, "taxes_and_charges", incl_tpl)

        baleada_code = self.checkout.sale.make_item(
            f"BALEADA-45-{uuid4().hex[:6]}",
            is_stock_item=0,
            standard_rate=45.00,
            taxes=[{"item_tax_template": get_test_item_tax_template(company, 15)}],
        )
        boot = pos.get_pos_bootstrap()
        self.assertIs(boot["tax_inclusive"], True)

        # 1. Before commanding: evaluate real LeafRestaurantPOS JS cart & checkout preview
        js_result = self._evaluate_pos_js(
            boot,
            f"""
            app.currentOrder = app.createBlankOrder({{ pos_profile: {json.dumps(profile_name)} }});
            app.currentOrder.items = [{{
                item_code: {json.dumps(baleada_code)},
                item_name: "Baleada",
                qty: 1,
                base_rate: 45,
                options_rate: 0,
                discount_percentage: 0,
                tax_rate: 15,
                kds_status: "Pendiente",
            }}];
            app.recalculateLocalTotals();
            const cartPreview = {{
                taxInclusive: app.taxInclusive,
                subtotal: app.currentOrder.subtotal,
                taxed_amount_15: app.currentOrder.taxed_amount_15,
                isv_15: app.currentOrder.isv_15,
                tax_amount: app.currentOrder.tax_amount,
                grand_total: app.currentOrder.grand_total,
            }};
            const exoInclusive = app.computeCheckoutPreviewBreakdown({{ isExonerated: true, globalDiscountPct: 0 }});
            const exoInclusiveDisc10 = app.computeCheckoutPreviewBreakdown({{ isExonerated: true, globalDiscountPct: 10 }});

            // Switch profile in session to net pricing (tax_inclusive = false) and verify Exonerado does NOT divide
            app.bootstrap.pos_profiles = app.bootstrap.pos_profiles.map(
                p => p.name === {json.dumps(profile_name)} ? {{ ...p, tax_inclusive: false }} : p
            );
            app.syncTaxInclusive({json.dumps(profile_name)});
            app.currentOrder.items = [{{
                item_code: "NET-100",
                item_name: "Platillo Neto",
                qty: 1,
                base_rate: 100,
                options_rate: 0,
                discount_percentage: 0,
                tax_rate: 18,
                kds_status: "Pendiente",
            }}];
            app.recalculateLocalTotals();
            const exoNet = app.computeCheckoutPreviewBreakdown({{ isExonerated: true, globalDiscountPct: 0 }});
            console.log(JSON.stringify({{ cartPreview, exoInclusive, exoInclusiveDisc10, exoNet, switchedTaxInclusive: app.taxInclusive }}));
            """,
        )

        self.assertIs(js_result["cartPreview"]["taxInclusive"], True)
        self.assertEqual(flt(js_result["cartPreview"]["subtotal"], 2), 39.13)
        self.assertEqual(flt(js_result["cartPreview"]["taxed_amount_15"], 2), 39.13)
        self.assertEqual(flt(js_result["cartPreview"]["isv_15"], 2), 5.87)
        self.assertEqual(flt(js_result["cartPreview"]["tax_amount"], 2), 5.87)
        self.assertEqual(flt(js_result["cartPreview"]["grand_total"], 2), 45.00)

        self.assertEqual(flt(js_result["exoInclusive"]["subtotal"], 2), 39.13)
        self.assertEqual(flt(js_result["exoInclusive"]["taxAmount"], 2), 0.00)
        self.assertEqual(flt(js_result["exoInclusive"]["grandTotal"], 2), 39.13)

        self.assertEqual(flt(js_result["exoInclusiveDisc10"]["subtotal"], 2), 35.22)
        self.assertEqual(flt(js_result["exoInclusiveDisc10"]["grandTotal"], 2), 35.22)

        self.assertIs(js_result["switchedTaxInclusive"], False)
        self.assertEqual(flt(js_result["exoNet"]["subtotal"], 2), 100.00)
        self.assertEqual(flt(js_result["exoNet"]["taxAmount"], 2), 0.00)
        self.assertEqual(flt(js_result["exoNet"]["grandTotal"], 2), 100.00)

        # 2. After saving and commanding to kitchen: Restaurant Order totals match 39.13 / 5.87 / 45.00
        saved = pos.save_pos_order({
            "order_name": f"BAL-{uuid4().hex[:6]}",
            "pos_profile": profile_name,
            "pos_opening_shift": self.checkout.shift,
            "customer": self.checkout.sale.customer,
            "service_type": "Para llevar",
            "items": [{"item_code": baleada_code, "qty": 1, "base_rate": 45.00}],
        })["order"]
        self.assertEqual(flt(saved["subtotal"], 2), 39.13)
        self.assertEqual(flt(saved["tax_amount"], 2), 5.87)
        self.assertEqual(flt(saved["grand_total"], 2), 45.00)

        sent = pos.send_order_to_kitchen(saved["name"])["order"]
        self.assertEqual(flt(sent["subtotal"], 2), 39.13)
        self.assertEqual(flt(sent["tax_amount"], 2), 5.87)
        self.assertEqual(flt(sent["grand_total"], 2), 45.00)

        # 3. On invoicing (Contribuyente): Sales Invoice and synced order keep 39.13 / 5.87 / 45.00
        invoice = self.checkout.invoice(
            sent, [{"mode_of_payment": self.checkout.cash, "amount": 45.00}],
        )
        self.assertEqual(flt(invoice.net_total, 2), 39.13)
        self.assertEqual(flt(invoice.taxed_amount_15, 2), 39.13)
        self.assertEqual(flt(invoice.isv_15, 2), 5.87)
        self.assertEqual(flt(invoice.grand_total, 2), 45.00)
        billed_totals = self.order_totals(sent["name"])
        self.assertEqual(flt(billed_totals.subtotal, 2), 39.13)
        self.assertEqual(flt(billed_totals.tax_amount, 2), 5.87)
        self.assertEqual(flt(billed_totals.grand_total, 2), 45.00)

        # 4. On invoicing (Exonerado with included_in_print_rate = 1): matches JS preview 39.13
        frappe.db.set_value("Customer", self.checkout.sale.customer, {
            "custom_subtipo_exonerado": "Constancia SAR / SAG / SEFIN",
            "custom_constancia_exonerado": "QA-EXO-BAL-01",
        })
        exo_order = pos.save_pos_order({
            "order_name": f"BAL-EXO-{uuid4().hex[:6]}",
            "pos_profile": profile_name,
            "pos_opening_shift": self.checkout.shift,
            "customer": self.checkout.sale.customer,
            "service_type": "Para llevar",
            "items": [{"item_code": baleada_code, "qty": 1, "base_rate": 45.00}],
        })["order"]
        exo_invoice = self.checkout.invoice(
            exo_order,
            [{"mode_of_payment": self.checkout.cash, "amount": 39.13}],
            tax_category="Exonerado",
            custom_orden_compra_exenta="QA-OC-BAL-01",
            custom_constancia_exonerado="QA-EXO-BAL-01",
        )
        self.assertEqual(flt(exo_invoice.exonerated_amount, 2), 39.13)
        self.assertEqual(flt(exo_invoice.isv_15, 2), 0.00)
        self.assertEqual(flt(exo_invoice.grand_total, 2), 39.13)

        # Restore net template for any cleanups
        frappe.db.set_value("POS Profile", profile_name, "taxes_and_charges", net_tpl)
