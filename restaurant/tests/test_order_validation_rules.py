"""Characterization tests for validate_order: each rule it enforces and the totals it computes.

They pin today's behavior so the function can be split into smaller pieces without changing it.
Expected amounts are worked out by hand, never with the code's own formula.
"""

from unittest.mock import patch

import frappe
from frappe.tests.utils import FrappeTestCase

from restaurant.pos_context import _get_order_company
from restaurant.tests import test_kds as preparation_fixtures
from restaurant.tests.fixtures import _ensure_pos_profile, item_tax_rows


class TestOrderValidationRules(FrappeTestCase):
    transaction_doctypes = preparation_fixtures.TestPreparationDisplay.transaction_doctypes
    make_order = preparation_fixtures.TestPreparationDisplay.make_order
    make_display = preparation_fixtures.TestPreparationDisplay.make_display
    make_table = preparation_fixtures.TestPreparationDisplay.make_table
    tearDown = preparation_fixtures.TestPreparationDisplay.tearDown

    def setUp(self):
        preparation_fixtures.TestPreparationDisplay.setUp(self)

    def new_order(self, **values):
        return self.make_order(sent=False, **values)

    def validate_unsaved(self, **values):
        """Run validate_order alone, before Frappe's own link and option checks get a chance to reject the value."""
        from restaurant.orders.validation import validate_order

        payload = {
            "doctype": "Restaurant Order", "order_name": "Prueba " + self.suffix, "company": _get_order_company(),
            "status": "En curso", "service_type": "Comer en el local", "guests": 1,
            "items": [{"item_code": self.items[0], "qty": 1, "base_rate": 100}],
        }
        payload.update(values)
        validate_order(frappe.get_doc(payload))

    def with_tax_inclusive(self, inclusive):
        return patch("restaurant.catalog.taxes.is_tax_template_inclusive", return_value=inclusive)

    # Header rules

    def test_unknown_status_is_rejected(self):
        with self.assertRaisesRegex(frappe.ValidationError, "estado de la orden debe ser"):
            self.new_order(status="Perdida")

    def test_unknown_service_type_is_rejected(self):
        frappe.get_doc({
            "doctype": "Restaurant Order Preset", "preset_name": "Para llevar " + self.suffix,
            "color_bg": "#cce3fd", "color_border": "#3b82f6", "enabled": 1,
        }).insert()
        with self.assertRaisesRegex(frappe.ValidationError, "no es válida"):
            self.validate_unsaved(service_type="Servicio inexistente " + self.suffix)

    def test_unknown_kitchen_status_falls_back_to_not_sent(self):
        order = self.new_order(kds_status="Volando")
        self.assertEqual(order.kds_status, "Sin enviar")

    def test_guests_are_at_least_one_and_notes_are_trimmed(self):
        order = self.new_order(guests=0, reference_note="  " + "r" * 200 + "  ")
        self.assertEqual(order.guests, 1)
        self.assertEqual(order.reference_note, "r" * 140)

    def test_unknown_customer_is_rejected(self):
        with self.assertRaisesRegex(frappe.ValidationError, "cliente válido"):
            self.validate_unsaved(customer="Cliente inexistente " + self.suffix)

    def test_table_of_another_branch_than_the_till_is_rejected(self):
        table = self.make_table("V-1")
        other_branch = frappe.get_doc({"doctype": "Branch", "branch": "_Test Otra " + self.suffix}).insert().name
        company = _get_order_company()
        _ensure_pos_profile(company)
        profile = frappe.db.get_value("POS Profile", {"disabled": 0, "company": company}, "name")
        frappe.db.set_value("POS Profile", profile, "branch", other_branch)
        with self.assertRaisesRegex(frappe.ValidationError, "pertenece a la sucursal"):
            self.validate_unsaved(restaurant_table=table, pos_profile=profile)

    # Saved orders

    def test_billed_order_cannot_be_changed(self):
        order = self.new_order()
        frappe.db.set_value("Restaurant Order", order.name, "status", "Facturada")
        order.reload()
        order.reference_note = "Cambio"
        with self.assertRaisesRegex(frappe.PermissionError, "facturada no puede modificarse"):
            order.save()

    def test_line_sent_to_kitchen_cannot_be_removed_reduced_or_unsent(self):
        order = self.make_order(sent=True, groups=(0,))
        order.items[0].qty = 3
        order.save()

        order.items[0].qty = 1
        with self.assertRaisesRegex(frappe.PermissionError, "No puedes reducir"):
            order.save()
        order.reload()

        order.items[0].kds_status = "Pendiente"
        with self.assertRaisesRegex(frappe.PermissionError, "revertir el estado"):
            order.save()
        order.reload()

        order.items = []
        with self.assertRaisesRegex(frappe.PermissionError, "No puedes eliminar"):
            order.save()

    # Lines

    def test_quantity_must_be_greater_than_zero(self):
        with self.assertRaisesRegex(frappe.ValidationError, "mayor que cero"):
            self.new_order(items=[{"item_code": self.items[0], "qty": 0, "base_rate": 100}])

    def test_waiter_cannot_apply_a_discount(self):
        with patch("restaurant.orders.validation.is_waiter_only", return_value=True):
            with self.assertRaisesRegex(frappe.PermissionError, "descuentos"):
                self.new_order(items=[{
                    "item_code": self.items[0], "qty": 1, "base_rate": 100, "discount_percentage": 10,
                }])

    def test_product_without_tax_template_is_rejected(self):
        item = frappe.get_doc({
            "doctype": "Item", "item_code": "_Test-SinISV-" + self.suffix, "item_name": "Sin ISV",
            "item_group": self.groups[0], "stock_uom": frappe.db.get_value("UOM", {}, "name"),
            "is_stock_item": 0, "is_sales_item": 1,
        }).insert().name
        with self.assertRaisesRegex(frappe.ValidationError, "plantilla de impuesto"):
            self.new_order(items=[{"item_code": item, "qty": 1, "base_rate": 100}])

    # Totals

    def lines(self):
        item_18 = frappe.get_doc({
            "doctype": "Item", "item_code": "_Test-ISV18-" + self.suffix, "item_name": "Bebida alcohólica",
            "item_group": self.groups[1], "stock_uom": frappe.db.get_value("UOM", {}, "name"),
            "is_stock_item": 0, "is_sales_item": 1, "taxes": item_tax_rows(18),
        }).insert().name
        return [
            {"item_code": self.items[0], "qty": 2, "base_rate": 100, "discount_percentage": 10},
            {"item_code": item_18, "qty": 1, "base_rate": 50},
            {"item_code": self.items[1], "qty": 1, "base_rate": 999, "is_cancelled": 1, "kds_status": "Cancelado"},
        ]

    def test_totals_when_prices_do_not_include_isv(self):
        # 2 x 100 with 10 % off = 180 at 15 %; 1 x 50 at 18 %; the cancelled line counts 0.
        with self.with_tax_inclusive(False):
            order = self.new_order(items=self.lines(), tip_percentage=10)
        cancelled = order.items[2]
        self.assertEqual((cancelled.amount, cancelled.is_cancelled), (0, 1))
        self.assertEqual(order.items[0].rate, 90)
        self.assertEqual(order.subtotal, 230)
        self.assertEqual((order.taxed_amount_15, order.isv_15), (180, 27))
        self.assertEqual((order.taxed_amount_18, order.isv_18), (50, 9))
        self.assertEqual(order.tax_amount, 36)
        self.assertEqual(order.tip_amount, 23)
        self.assertEqual(order.grand_total, 289)

    def test_totals_when_prices_include_isv(self):
        # 180 / 1.15 = 156.52 (ISV 23.48); 50 / 1.18 = 42.37 (ISV 7.63); tip is 10 % of the 230 charged.
        with self.with_tax_inclusive(True):
            order = self.new_order(items=self.lines(), tip_percentage=10)
        self.assertEqual((order.taxed_amount_15, order.isv_15), (156.52, 23.48))
        self.assertEqual((order.taxed_amount_18, order.isv_18), (42.37, 7.63))
        self.assertEqual(order.subtotal, 198.89)
        self.assertEqual(order.tax_amount, 31.11)
        self.assertEqual(order.tip_amount, 23)
        self.assertEqual(order.grand_total, 253)

    def test_fixed_tip_is_kept_when_there_is_no_percentage(self):
        with self.with_tax_inclusive(False):
            order = self.new_order(
                items=[{"item_code": self.items[0], "qty": 1, "base_rate": 100}], tip_amount=12.5,
            )
        self.assertEqual(order.tip_amount, 12.5)
        self.assertEqual(order.grand_total, 127.5)
