"""Printed tickets of the cash movements and the shift closing."""

import re
from unittest.mock import patch

import frappe
from frappe.tests.utils import FrappeTestCase
from frappe.www.printview import get_context

from restaurant.cash.shift import (
    DEFAULT_CLOSING_FORMAT,
    DEFAULT_MOVEMENT_FORMAT,
    close_pos_shift,
    create_cash_movement,
)
from restaurant.tests import test_checkout_acceptance as acceptance


class TestCashTickets(FrappeTestCase):
    prepare_checkout = acceptance.TestCheckoutAcceptance.prepare_checkout

    def setUp(self):
        super().setUp()
        self.prepare_checkout()
        form_dict = frappe.local.form_dict
        self.addCleanup(lambda: setattr(frappe.local, "form_dict", form_dict))

    def print_text(self, doctype, name, print_format):
        """Text of the same page the POS opens to print (/printview)."""
        frappe.local.form_dict = frappe._dict(doctype=doctype, name=name, format=print_format, no_letterhead="0")
        body = get_context(frappe._dict())["body"]
        body = re.sub(r"<style.*?</style>|<script.*?</script>", " ", body, flags=re.S)
        return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", body))

    def close_shift(self, counted):
        result = close_pos_shift(self.shift, [{"mode_of_payment": self.cash, "closing_amount": counted}])
        return result["pos_closing_shift"]

    def test_movement_ticket_shows_type_amount_and_escaped_reason(self):
        for movement, title in (("Ingreso", "ENTRADA DE EFECTIVO"), ("Retiro", "SALIDA DE EFECTIVO")):
            with self.subTest(movement=movement):
                created = create_cash_movement(movement, 1250.5, "Compra <b>hielo</b>", self.shift)["created"]
                text = self.print_text("Retiro de efectivo", created["name"], DEFAULT_MOVEMENT_FORMAT)
                for expected in (title, created["name"], self.sale.profile, "L 1,250.50", "&lt;b&gt;hielo"):
                    self.assertIn(expected, text)

    def test_closing_ticket_shows_movements_and_the_real_difference(self):
        create_cash_movement("Ingreso", 300, "Cambio sencillo", self.shift)
        create_cash_movement("Retiro", 100, "Pago de hielo", self.shift)
        text = self.print_text("POS Closing Shift", self.close_shift(190), DEFAULT_CLOSING_FORMAT)
        self.assertRegex(text, r"Cambio sencillo 300\.00")
        self.assertRegex(text, r"Pago de hielo 100\.00")
        self.assertRegex(text, r"TOTAL CONTADO 190\.00 Total esperado: 200\.00 Diferencia: -10\.00")

    def test_closing_ticket_hides_the_expected_amount_when_the_till_hides_it(self):
        frappe.db.set_value("POS Profile", self.sale.profile, "hide_expected_amount", 1)
        closing = self.close_shift(50)
        with patch("restaurant.cash.closing_report.is_supervisor", return_value=False):
            text = self.print_text("POS Closing Shift", closing, DEFAULT_CLOSING_FORMAT)
        self.assertIn("TOTAL CONTADO 50.00", text)
        for hidden in ("sperado", "Diferencia", "FACTURACIÓN", "TOTAL RECIBIDO"):
            self.assertNotIn(hidden, text)

    def test_cash_roles_can_print_both_tickets(self):
        for role in ("Restaurant Cashier", "Restaurant Direct Cashier", "Restaurant Manager"):
            for doctype in ("Retiro de efectivo", "POS Closing Shift"):
                with self.subTest(role=role, doctype=doctype):
                    self.assertTrue(frappe.db.exists("Custom DocPerm", {
                        "parent": doctype, "role": role, "permlevel": 0, "read": 1, "print": 1,
                    }))
