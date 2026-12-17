"""Tests for Honduras SAR Ticket Print Format, exact centavos, and exoneration traceability."""

import frappe
from frappe.tests.utils import FrappeTestCase
from frappe.utils import flt

from restaurant.pos import _get_effective_rpos_config, pay_and_invoice_order
from restaurant.checkout.sar_format import (
    _get_net_lines,
    format_amount_words_with_cents,
    format_lempiras_in_words,
    get_sar_ticket_context,
)
from restaurant.tests.fixtures import (
    set_till_taxes,
    ensure_restaurant_test_baseline,
    get_test_sales_tax_template,
    item_tax_rows,
)


class TestSarTicket(FrappeTestCase):
    """Verify SAR formatting, non-rounding behavior, custom fields, and Ticket rendering."""

    def setUp(self):
        self.original_user = frappe.session.user
        frappe.set_user("Administrator")
        self.savepoint = "sar_ticket_test"
        frappe.db.savepoint(self.savepoint)

    def tearDown(self):
        frappe.set_user("Administrator")
        frappe.db.rollback(save_point=self.savepoint)
        frappe.set_user(self.original_user)

    def test_format_lempiras_in_words_exact_centavos(self):
        self.assertEqual(
            format_lempiras_in_words(485.00),
            "**CUATROCIENTOS OCHENTA Y CINCO LEMPIRAS EXACTOS**",
        )
        self.assertEqual(
            format_lempiras_in_words(17.83),
            "**DIECISIETE LEMPIRAS CON 83/100**",
        )
        self.assertEqual(
            format_lempiras_in_words(1.00),
            "**UN LEMPIRA EXACTO**",
        )
        self.assertEqual(
            format_lempiras_in_words(1.50),
            "**UN LEMPIRA CON 50/100**",
        )
        self.assertEqual(
            format_lempiras_in_words(100.00),
            "**CIEN LEMPIRAS EXACTOS**",
        )
        self.assertEqual(
            format_lempiras_in_words(1000000.00),
            "**UN MILLON DE LEMPIRAS EXACTOS**",
        )

    def test_amount_in_words_with_cents(self):
        self.assertEqual(format_amount_words_with_cents(393), "TRESCIENTOS NOVENTA Y TRES CON 00/100 LEMPIRAS")
        self.assertEqual(format_amount_words_with_cents(17.75), "DIECISIETE CON 75/100 LEMPIRAS")

    def test_net_lines_without_discount_use_the_stored_net_values(self):
        # L 705.00 with ISV included = 613.04 + 91.96.
        doc = frappe._dict(net_total=613.04, isv_15=91.96, items=[
            frappe._dict(qty=3, rate=235, net_rate=204.346667, net_amount=613.04),
        ])
        lines, invoice_discount, line_discounts = _get_net_lines(doc)
        self.assertEqual(lines[0]["net_gross_amount"], 613.04)
        self.assertEqual((invoice_discount, line_discounts), (0.0, 0.0))

    def test_net_lines_show_discounts_without_isv(self):
        # L 115.00 with 10 % off the line (L 11.50) and then L 10.35 off the invoice: L 93.15 = 81.00 + 12.15.
        doc = frappe._dict(
            net_total=81, isv_15=12.15, discount_amount=10.35, apply_discount_on="Grand Total",
            items=[frappe._dict(qty=1, rate=103.5, discount_amount=11.5, net_rate=81, net_amount=81)],
        )
        lines, invoice_discount, line_discounts = _get_net_lines(doc)
        self.assertEqual((lines[0]["net_price"], lines[0]["net_discount"], lines[0]["net_amount"]), (100, 10, 90))
        self.assertEqual((invoice_discount, line_discounts), (9, 10))

    def test_net_lines_support_a_fully_discounted_invoice(self):
        doc = frappe._dict(
            net_total=0, discount_amount=115, apply_discount_on="Grand Total",
            items=[frappe._dict(qty=1, rate=115, net_rate=0, net_amount=0)],
        )
        lines, invoice_discount, _line_discounts = _get_net_lines(doc)
        self.assertEqual((lines[0]["net_amount"], invoice_discount), (115, 115))

    def test_restaurant_invoice_formats_print_every_sar_value(self):
        doc = frappe.new_doc("Sales Invoice")
        doc.update({
            "name": "000-001-01-00000123", "company": frappe.get_all("Company", limit=1, pluck="name")[0],
            "company_tax_id": "08011990123456", "customer_name": "Cliente <b>Prueba</b>", "tax_id": "05011990000001",
            "posting_date": "2026-12-11", "posting_time": "15:05:00", "cai": "AAAAAA-BBBBBB-CCCCCC-DDDDDD-EEEEEE-01",
            "due_date_cai": "2027-09-21", "authorized_range": "000-001-01-00000001 al 000-001-01-00000500",
            "tax_category": "Exonerado", "custom_orden_compra_exenta": "OC-77", "custom_constancia_exonerado": "CR-88",
            "cashier": "Administrator", "pos_profile": "Caja de Prueba", "restaurant_waiter_name": "Ana Mesera",
            "custom_registro_sag": "SAG-99", "custom_carnet_diplomatico": "DIP-55",
            "custom_subtipo_exonerado": "Subtipo de prueba", "net_total": 613.04, "taxed_amount_15": 613.04, "isv_15": 91.96,
            "grand_total": 705, "paid_amount": 1000, "change_amount": 295,
        })
        doc.append("items", {"item_name": "Super Combo", "qty": 3, "rate": 235, "net_rate": 204.346667})
        for mode, amount in (("Efectivo", 605), ("Tarjeta", 250.25), ("Transferencia", 144.75), ("Cheque", 0)):
            doc.append("payments", {"mode_of_payment": mode, "amount": amount})
        for name in ("Restaurante Formato 1", "Restaurante Formato 2", "Restaurante Formato 3 con Logo"):
            folder = frappe.scrub(name)
            path = frappe.get_app_path("restaurant", "restaurant", "print_format", folder, f"{folder}.html")
            html = frappe.render_template(frappe.read_file(path), {"doc": doc})
            for expected in (
                "000-001-01-00000123", "08011990123456", "05011990000001", "AAAAAA-BBBBBB-CCCCCC-DDDDDD-EEEEEE-01",
                "21/09/2027", "000-001-01-00000001", "000-001-01-00000500", "SUPER COMBO", "OC-77", "CR-88", "SAG-99",
                "DIP-55", "Subtipo de prueba", "EFECTIVO", "605.00", "TARJETA", "250.25", "TRANSFERENCIA", "144.75", "1,000.00",
                "613.04", "91.96", "705.00", "295.00", "SETECIENTOS CINCO", "&lt;B&gt;",
            ):
                self.assertIn(expected, html, f"{name}: {expected}")
            self.assertNotIn("CHEQUE", html, name)
            self.assertIn("CAJA DE PRUEBA", html.upper(), name)
            for label, person in (("MESERO:", "ANA MESERA"), ("CAJERO:", "ADMINISTRATOR")):
                self.assertRegex(html.upper(), rf"{label}\s*(</TD><TD>)?{person}", name)

    def test_sar_custom_fields_and_rounding_defaults(self):
        cust_meta = frappe.get_meta("Customer")
        si_meta = frappe.get_meta("Sales Invoice")
        if frappe.db.exists("Custom Field", {"dt": "Customer", "fieldname": "custom_registro_sag"}):
            self.assertTrue(cust_meta.has_field("custom_registro_sag"))
            self.assertTrue(si_meta.has_field("custom_registro_sag"))
        for fname in (
            "restaurant_order",
            "restaurant_order_number",
            "restaurant_table_label",
            "restaurant_service_type",
            "restaurant_waiter_name",
        ):
            self.assertTrue(si_meta.has_field(fname), f"Missing Sales Invoice field: {fname}")

        cfg = _get_effective_rpos_config("POS 01 HNL" if frappe.db.exists("POS Profile", "POS 01 HNL") else None)
        self.assertEqual(int(cfg.get("enable_rounded_total", 0)), 0)

    def test_ticket_print_format_renders_historical_invoice_with_exact_cents(self):
        inv_name = "000-001-01-00000009"
        if not frappe.db.exists("Sales Invoice", inv_name):
            self.skipTest(f"Historical invoice {inv_name} not present in site DB")

        html = frappe.get_print("Sales Invoice", inv_name, "Ticket", no_letterhead=1)
        for expected in (
            f"FACTURA No. {inv_name}",
            "CAI",
            "No.OC Exenta",
            "No.CR Exonerado",
            "No.Reg.Sec.Agro",
            "DESCUENTOS Y REBAJAS L.",
            "EXENTO L.",
            "EXONERADO L.",
            "GRAVADO 15% L.",
            "GRAVADO 18% L.",
            "IMPTO. 15% L.",
            "IMPTO. 18% L.",
            "TOTAL FACTURA L.",
            "DIECISIETE LEMPIRAS CON 83/100",
            "Rango Autorizado",
            "Fecha Limite de Emision",
            "Original: Cliente",
            "Copia: Obligado tributario emisor.",
        ):
            self.assertIn(expected, html)

        self.assertNotIn("Constancia SAR / SAG / SEFIN", html)

    def _ensure_sar_test_prereqs(self):
        ensure_restaurant_test_baseline()
        active_shift = frappe.db.get_value(
            "POS Opening Shift",
            {"user": "Administrator", "status": "Open", "docstatus": 1},
            ["company", "pos_profile"],
            as_dict=True,
            order_by="creation desc",
        )
        if active_shift and active_shift.company and active_shift.pos_profile:
            company = active_shift.company
            pos_profile = active_shift.pos_profile
        else:
            company = frappe.db.get_default("company") or frappe.db.get_value("Company", {}, "name")
            pos_profile = frappe.db.get_value("POS Profile", {"disabled": 0, "company": company}, "name")
        customer = frappe.db.get_value("Customer", {"disabled": 0}, "name")
        if not (company and pos_profile and customer):
            self.skipTest("Site missing baseline Company / POS Profile / Customer")
        set_till_taxes(pos_profile, get_test_sales_tax_template(company, included_in_print_rate=0, include_18=True), False)

        test_item_code = "_TEST_SAR_PLATILLO"
        if not frappe.db.exists("Item", test_item_code):
            item_group = frappe.db.get_value("Item Group", {"is_group": 0}, "name") or "All Item Groups"
            uom = frappe.db.get_value("UOM", {}, "name") or "Unidad"
            frappe.get_doc({
                "doctype": "Item",
                "item_code": test_item_code,
                "item_name": "Combo Familiar Prueba SAR",
                "item_group": item_group,
                "stock_uom": uom,
                "is_stock_item": 0,
                "is_sales_item": 1,
                "standard_rate": 15.50,
                "taxes": item_tax_rows(),
            }).insert(ignore_permissions=True)
        else:
            existing_item = frappe.get_doc("Item", test_item_code)
            existing_item.set("taxes", item_tax_rows())
            existing_item.save(ignore_permissions=True)

        if not active_shift:
            shift = frappe.get_doc({
                "doctype": "POS Opening Shift",
                "period_start_date": frappe.utils.now_datetime(),
                "company": company,
                "user": "Administrator",
                "pos_profile": pos_profile,
                "balance_details": [{"mode_of_payment": "Efectivo", "opening_amount": 0}],
            })
            shift.insert(ignore_permissions=True)
            shift.submit()
        return company, pos_profile, customer

    def _ensure_non_stock_item(self, item_code, item_name, rate):
        if frappe.db.exists("Item", item_code):
            existing_item = frappe.get_doc("Item", item_code)
            existing_item.set("taxes", item_tax_rows())
            existing_item.save(ignore_permissions=True)
            return existing_item
        item_group = frappe.db.get_value("Item Group", {"is_group": 0}, "name") or "All Item Groups"
        uom = frappe.db.get_value("UOM", {}, "name") or "Unidad"
        return frappe.get_doc({
            "doctype": "Item",
            "item_code": item_code,
            "item_name": item_name,
            "item_group": item_group,
            "stock_uom": uom,
            "is_stock_item": 0,
            "is_sales_item": 1,
            "standard_rate": rate,
            "taxes": item_tax_rows(),
        }).insert(ignore_permissions=True)

    def test_pay_and_invoice_order_disables_rounding_and_renders_ticket(self):
        if not frappe.db.exists("Print Format", "Ticket"):
            self.fail("Print Format 'Ticket' must exist")

        company, pos_profile, customer = self._ensure_sar_test_prereqs()
        item = self._ensure_non_stock_item("_TEST_SAR_PLATILLO", "Combo Familiar Prueba SAR", 15.50)

        table_name = frappe.db.get_value("Restaurant Table", {}, "name") if frappe.db.exists("DocType", "Restaurant Table") else None
        order = frappe.get_doc({
            "doctype": "Restaurant Order",
            "order_name": "9991",
            "company": company,
            "pos_profile": pos_profile,
            "customer": customer,
            "service_type": "Comer en el local" if table_name else "Para llevar",
            "restaurant_table": table_name or "",
            "waiter_name": "Cajero SAR",
            "currency": "HNL",
            "items": [
                {
                    "item_code": item.name,
                    "item_name": item.item_name,
                    "qty": 1,
                    "uom": item.stock_uom,
                    "base_rate": 15.50,
                    "options_rate": 0,
                    "options_summary": "Papas Grandes, Sin Salsa",
                    "note": "Caliente",
                    "rate": 15.50,
                    "amount": 15.50,
                    "tax_rate": 15.0,
                }
            ],
        })
        order.insert(ignore_permissions=True)

        expected_grand = flt(order.grand_total, 2)
        result = pay_and_invoice_order(
            order_name=order.name,
            payments=[{"mode_of_payment": "Efectivo", "amount": expected_grand}],
            customer=customer,
        )
        inv_name = result["invoice"]["name"]
        si = frappe.get_doc("Sales Invoice", inv_name)

        self.assertEqual(int(si.disable_rounded_total), 1)
        self.assertEqual(flt(si.grand_total, 2), expected_grand)
        self.assertEqual(flt(si.taxed_amount_15, 2), 15.50)
        self.assertEqual(flt(si.isv_15, 2), 2.33)
        self.assertEqual(flt(si.exempt_amount, 2), 0.0)
        self.assertEqual(si.restaurant_order, order.name)
        self.assertEqual(si.restaurant_order_number, "9991")
        self.assertEqual(si.restaurant_table_label, order.table_label or "")
        self.assertEqual(si.restaurant_service_type, order.service_type)

        ctx = get_sar_ticket_context(si)
        expected_badge = "** COMER EN LOCAL **" if table_name else "** LLEVAR **"
        self.assertEqual(ctx["service_badge"], expected_badge)
        self.assertIn("PAPAS GRANDES", ctx["items"][0]["sublines"])

        html = frappe.get_print("Sales Invoice", si.name, "Ticket", no_letterhead=1)
        self.assertIn(si.name, html)
        self.assertIn("17.83", html)
        self.assertIn("Original: Cliente", html)
        if "ORDEN 9991" in html:
            if order.table_label:
                expected_table_txt = order.table_label.upper() if order.table_label.upper().startswith("MESA") else f"MESA {order.table_label.upper()}"
                self.assertIn(expected_table_txt, html)
            self.assertIn(expected_badge, html)
            self.assertIn("PAPAS GRANDES", html)
            self.assertIn(format_lempiras_in_words(si.grand_total), html)

    def test_exact_tax_accumulation_30_70_and_strict_cent_validation(self):
        company, pos_profile, customer = self._ensure_sar_test_prereqs()
        half_item = self._ensure_non_stock_item("_TEST_SAR_15_35", "Item Mitad Centavo", 15.35)

        order = frappe.get_doc({
            "doctype": "Restaurant Order",
            "order_name": "9992",
            "company": company,
            "pos_profile": pos_profile,
            "customer": customer,
            "service_type": "Para llevar",
            "currency": "HNL",
            "items": [
                {
                    "item_code": half_item.name,
                    "item_name": half_item.item_name,
                    "qty": 1,
                    "uom": half_item.stock_uom,
                    "base_rate": 15.35,
                    "rate": 15.35,
                    "amount": 15.35,
                    "tax_rate": 15.0,
                },
                {
                    "item_code": half_item.name,
                    "item_name": half_item.item_name,
                    "qty": 1,
                    "uom": half_item.stock_uom,
                    "base_rate": 15.35,
                    "rate": 15.35,
                    "amount": 15.35,
                    "tax_rate": 15.0,
                },
            ],
        })
        order.insert(ignore_permissions=True)

        self.assertEqual(flt(order.subtotal, 2), 30.70)
        self.assertEqual(flt(order.isv_15, 2), 4.61)
        self.assertEqual(flt(order.grand_total, 2), 35.31)

        with self.assertRaises(frappe.ValidationError):
            pay_and_invoice_order(
                order_name=order.name,
                payments=[{"mode_of_payment": "Efectivo", "amount": 35.30}],
                customer=customer,
            )

        res = pay_and_invoice_order(
            order_name=order.name,
            payments=[{"mode_of_payment": "Efectivo", "amount": 35.31}],
            customer=customer,
        )
        si = frappe.get_doc("Sales Invoice", res["invoice"]["name"])
        self.assertEqual(flt(si.grand_total, 2), 35.31)
        self.assertEqual(flt(si.paid_amount, 2), 35.31)
        self.assertEqual(flt(si.taxed_amount_15, 2), 30.70)
        self.assertEqual(flt(si.isv_15, 2), 4.61)
        self.assertEqual(flt(si.exempt_amount, 2), 0.0)

    def test_persisted_sar_tax_breakdown_matches_invoice_and_ticket_for_19_90(self):
        company, pos_profile, customer = self._ensure_sar_test_prereqs()
        drink = self._ensure_non_stock_item("_TEST_SAR_DRINK_2_20", "Refresco Prueba SAR", 2.20)
        burger = self._ensure_non_stock_item("_TEST_SAR_PLATILLO", "Combo Familiar Prueba SAR", 15.50)

        order = frappe.get_doc({
            "doctype": "Restaurant Order",
            "order_name": "9993",
            "company": company,
            "pos_profile": pos_profile,
            "customer": customer,
            "service_type": "Para llevar",
            "currency": "HNL",
            "items": [
                {
                    "item_code": drink.name,
                    "item_name": drink.item_name,
                    "qty": 1,
                    "uom": drink.stock_uom,
                    "base_rate": 2.20,
                    "rate": 2.20,
                    "amount": 2.20,
                    "tax_rate": 15.0,
                },
                {
                    "item_code": burger.name,
                    "item_name": burger.item_name,
                    "qty": 1,
                    "uom": burger.stock_uom,
                    "base_rate": 15.50,
                    "rate": 15.50,
                    "amount": 15.50,
                    "tax_rate": 15.0,
                },
                {
                    "item_code": drink.name,
                    "item_name": "Jugo Prueba SAR",
                    "qty": 1,
                    "uom": drink.stock_uom,
                    "base_rate": 2.20,
                    "rate": 2.20,
                    "amount": 2.20,
                    "tax_rate": 15.0,
                },
            ],
        })
        order.insert(ignore_permissions=True)

        self.assertEqual(flt(order.subtotal, 2), 19.90)
        self.assertEqual(flt(order.isv_15, 2), 2.99)
        self.assertEqual(flt(order.grand_total, 2), 22.89)

        res = pay_and_invoice_order(
            order_name=order.name,
            payments=[{"mode_of_payment": "Efectivo", "amount": 22.89}],
            customer=customer,
        )
        si = frappe.get_doc("Sales Invoice", res["invoice"]["name"])
        self.assertEqual(flt(si.grand_total, 2), 22.89)
        self.assertEqual(flt(si.taxed_amount_15, 2), 19.90)
        self.assertEqual(flt(si.isv_15, 2), 2.99)
        self.assertEqual(flt(si.exempt_amount, 2), 0.0)
        self.assertEqual(flt(si.exonerated_amount, 2), 0.0)

        html = frappe.get_print("Sales Invoice", si.name, "Ticket", no_letterhead=1)
        if "EXENTO L." in html:
            self.assertRegex(html, r"EXENTO L\.\s*</td>\s*<td[^>]*>\s*0\.00")
            self.assertRegex(html, r"GRAVADO 15% L\.\s*</td>\s*<td[^>]*>\s*19\.90")
            self.assertRegex(html, r"IMPTO\. 15% L\.\s*</td>\s*<td[^>]*>\s*2\.99")
        else:
            # Native Grintsys Ticket: labels and amounts live in sibling <td> columns.
            self.assertIn("Importe Gravado 15%:", html)
            self.assertIn("19.90", html)
            self.assertIn("2.99", html)
