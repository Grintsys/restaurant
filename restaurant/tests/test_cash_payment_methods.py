"""The cash Mode of Payment comes from native configuration, never from its name."""

from uuid import uuid4

import frappe
from frappe.tests.utils import FrappeTestCase

from restaurant.cash.payment_methods import (
    fill_profile_cash_mode,
    get_cash_modes_of_payment,
    resolve_cash_mode_of_payment,
)
from restaurant.cash.cash_count import _classify_payment_method


class TestCashPaymentMethods(FrappeTestCase):
    def setUp(self):
        super().setUp()
        frappe.set_user("Administrator")
        self.savepoint = "cash_payment_methods_test"
        frappe.db.savepoint(self.savepoint)
        suffix = uuid4().hex[:6]
        self.bank_named_cash = self.make_mode(f"Efectivo en banco {suffix}", "Bank")
        self.real_cash = self.make_mode(f"Caja {suffix}", "Cash")
        self.card = self.make_mode(f"Tarjeta {suffix}", "Bank")

    def tearDown(self):
        frappe.db.rollback(save_point=self.savepoint)
        super().tearDown()

    def make_mode(self, name, mode_type):
        return frappe.get_doc({"doctype": "Mode of Payment", "mode_of_payment": name, "type": mode_type}).insert().name

    def test_only_native_cash_type_counts_as_cash(self):
        modes = [self.bank_named_cash, self.real_cash, self.card]
        self.assertEqual(get_cash_modes_of_payment(modes), {self.real_cash})
        self.assertEqual(resolve_cash_mode_of_payment(None, modes), self.real_cash)

    def test_a_name_with_efectivo_is_not_cash_by_itself(self):
        self.assertIsNone(resolve_cash_mode_of_payment(None, [self.bank_named_cash, self.card]))
        self.assertNotEqual(_classify_payment_method(self.bank_named_cash, "Bank"), "cash")
        self.assertEqual(_classify_payment_method(self.real_cash, "Cash"), "cash")

    def test_profile_cash_mode_wins_when_it_is_in_use(self):
        if not frappe.get_meta("POS Profile").has_field("posa_cash_mode_of_payment"):
            self.skipTest("POS Awesome is not installed")
        profile = frappe.get_all("POS Profile", pluck="name", limit=1)
        if not profile:
            self.skipTest("No POS Profile on this site")
        frappe.db.set_value("POS Profile", profile[0], "posa_cash_mode_of_payment", self.card)
        self.assertEqual(resolve_cash_mode_of_payment(profile[0], [self.real_cash, self.card]), self.card)
        self.assertEqual(resolve_cash_mode_of_payment(profile[0], [self.real_cash]), self.real_cash)

    def test_profile_without_cash_mode_gets_its_native_cash_payment(self):
        if not frappe.get_meta("POS Profile").has_field("posa_cash_mode_of_payment"):
            self.skipTest("POS Awesome is not installed")
        self.assertIn(
            "restaurant.cash.payment_methods.fill_profile_cash_mode",
            frappe.get_hooks("doc_events")["POS Profile"]["validate"],
        )
        profile = frappe.new_doc("POS Profile")
        for mode in (self.card, self.bank_named_cash, self.real_cash):
            profile.append("payments", {"mode_of_payment": mode})
        fill_profile_cash_mode(profile)
        self.assertEqual(profile.posa_cash_mode_of_payment, self.real_cash)

        profile.posa_cash_mode_of_payment = self.card
        fill_profile_cash_mode(profile)
        self.assertEqual(profile.posa_cash_mode_of_payment, self.card)
