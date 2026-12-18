"""Printed precuentas and the voluntary tip at the end of the invoice."""

import frappe
from frappe.tests.utils import FrappeTestCase

from restaurant import pos
from restaurant.tests import test_cash_tickets as tickets
from restaurant.tests import test_checkout_acceptance as acceptance

TIP_FORMAT = "Restaurante Formato 3 con Logo"


class TestPrecuentaFormat(FrappeTestCase):
    prepare_checkout = acceptance.TestCheckoutAcceptance.prepare_checkout
    make_item = acceptance.TestCheckoutAcceptance.make_item
    make_order = acceptance.TestCheckoutAcceptance.make_order
    invoice = acceptance.TestCheckoutAcceptance.invoice
    print_text = tickets.TestCashTickets.print_text

    def setUp(self):
        super().setUp()
        self.prepare_checkout()
        form_dict = frappe.local.form_dict
        self.addCleanup(lambda: setattr(frappe.local, "form_dict", form_dict))

    def precuenta(self, print_format, **tip):
        order = self.make_order()
        data = pos.get_precuenta_data(order["name"], **tip)
        return data["order"], self.print_text("Restaurant Order", order["name"], print_format)

    def test_both_designs_print_the_saved_totals_and_say_they_are_not_fiscal(self):
        for print_format in ("Precuenta", "Precuenta Detallada"):
            with self.subTest(print_format=print_format):
                order, text = self.precuenta(print_format)
                for expected in (
                    "ESTA NO ES SU FACTURA FISCAL", f"No. {order['precuenta_number']}", order["name"], f"{order['isv_15']:,.2f}",
                    f"{order['isv_18']:,.2f}", f"L {order['grand_total']:,.2f}", "RTN:",
                ):
                    self.assertIn(expected, text)
                self.assertNotIn("CAI", text)

    def test_a_suggested_tip_is_the_same_the_till_would_charge(self):
        order, text = self.precuenta("Precuenta")
        charged = pos.get_precuenta_data(order["name"], tip_percentage=10)["order"]
        self.assertRegex(text, rf"Propina Sugerida \(10%\): L {charged['tip_amount']:,.2f}")
        self.assertRegex(text, rf"TOTAL CON PROPINA: L {charged['grand_total']:,.2f}")
        self.assertEqual(frappe.db.get_value("Restaurant Order", order["name"], "grand_total"), charged["grand_total"])

    def test_a_chosen_tip_replaces_the_suggestion(self):
        order, text = self.precuenta("Precuenta", tip_percentage=0, tip_amount=25)
        self.assertIn("Propina: L 25.00", text)
        self.assertNotIn("Sugerida", text)
        _order, text = self.precuenta("Precuenta Detallada", tip_percentage=0, tip_amount=25)
        self.assertNotIn("No deseo dejar propina", text)
        self.assertRegex(text, rf"TOTAL CON PROPINA: L {order['grand_total']:,.2f}")

    def test_a_till_without_tips_does_not_suggest_one(self):
        frappe.db.set_value("POS Profile", self.sale.profile, "restaurant_tips_enabled", 0)
        frappe.clear_document_cache("POS Profile", self.sale.profile)
        for print_format in ("Precuenta", "Precuenta Detallada"):
            self.assertNotIn("propina", self.precuenta(print_format)[1].lower())

    def test_detailed_design_has_the_spaces_the_customer_fills_by_hand(self):
        text = self.precuenta("Precuenta Detallada")[1]
        for expected in (
            "10%", "12%", "15%", "Otro monto", "No deseo dejar propina", "Acepto Propina", "DATOS FISCALES",
            "NOMBRE/RAZÓN SOCIAL", "DATOS PARA DESCUENTOS", "CÉDULA", "APELLIDOS", "TELÉFONO", "FECHA NACIMIENTO", "FIRMA",
        ):
            self.assertIn(expected, text)

    def test_number_is_consecutive_and_a_reprint_keeps_it(self):
        first, second = self.make_order()["name"], self.make_order()["name"]
        number = pos.get_precuenta_data(first)["order"]["precuenta_number"]
        self.assertEqual(pos.get_precuenta_data(first)["order"]["precuenta_number"], number)
        following = pos.get_precuenta_data(second)["order"]["precuenta_number"]
        self.assertEqual(int(following.split("-")[1]), int(number.split("-")[1]) + 1)

    def test_each_till_prints_the_design_it_chose(self):
        order = self.make_order()["name"]
        self.assertEqual(pos.get_precuenta_data(order)["print_format"], "Precuenta")
        frappe.db.set_value("POS Profile", self.sale.profile, "restaurant_precuenta_format", "Precuenta Detallada")
        self.assertEqual(pos.get_precuenta_data(order)["print_format"], "Precuenta Detallada")

    def test_customer_text_is_escaped(self):
        order = self.make_order()["name"]
        frappe.db.set_value("Restaurant Order", order, {"waiter_name": "<b>Ana</b>", "table_label": "<i>4</i>", "reference_note": "<u>x</u>"})
        for print_format in ("Precuenta", "Precuenta Detallada"):
            text = self.print_text("Restaurant Order", order, print_format)
            for escaped in ("&lt;b&gt;Ana", "&lt;i&gt;4", "&lt;u&gt;x"):
                self.assertIn(escaped, text)

    def test_invoice_shows_the_tip_after_the_fiscal_total(self):
        invoice = self.invoice(
            self.make_order(), [{"mode_of_payment": self.cash, "amount": 112.50}], global_discount_percentage=10, tip_amount=10,
        )
        text = self.print_text("Sales Invoice", invoice.name, TIP_FORMAT)
        self.assertRegex(text, r"TOTAL A PAGAR L\. 102\.50")
        self.assertIn("CIENTO DOS CON 50/100", text)
        self.assertRegex(text, r"FIN DE FACTURA PROPINA VOLUNTARIA: L\. 10\.00 TOTAL \+ PROPINA: L\. 112\.50")
        self.assertRegex(text, r"TOTAL PAGADO: L\. 112\.50")
        self.assertIn("ACEPTACIÓN DEL CLIENTE", text)

    def test_invoice_without_tip_prints_a_zero_tip_and_the_same_total(self):
        invoice = self.invoice(
            self.make_order(), [{"mode_of_payment": self.cash, "amount": 103.50}], global_discount_percentage=10,
        )
        text = self.print_text("Sales Invoice", invoice.name, TIP_FORMAT)
        self.assertRegex(text, r"TOTAL A PAGAR L\. 103\.50")
        self.assertRegex(text, r"FIN DE FACTURA PROPINA VOLUNTARIA: L\. 0\.00 TOTAL \+ PROPINA: L\. 103\.50 ACEPTACIÓN DEL CLIENTE")
