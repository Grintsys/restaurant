"""Restaurant settings screens update the native POS Profile payments without losing row settings."""

import frappe
from frappe.tests.utils import FrappeTestCase

from restaurant.pos_settings.config import set_profile_payments


class TestProfilePayments(FrappeTestCase):
    def setUp(self):
        super().setUp()
        self.modes = frappe.get_all("Mode of Payment", filters={"enabled": 1}, pluck="name", order_by="name", limit=3)
        if len(self.modes) < 3:
            self.skipTest("Needs three enabled Modes of Payment")
        self.profile = frappe.new_doc("POS Profile")
        self.profile.append("payments", {"mode_of_payment": self.modes[0], "default": 0, "allow_in_returns": 1})
        self.profile.append("payments", {"mode_of_payment": self.modes[1], "default": 1, "allow_in_returns": 0})

    def rows(self):
        return [(row.mode_of_payment, row.default, row.allow_in_returns) for row in self.profile.payments]

    def test_kept_rows_keep_their_returns_setting_and_default(self):
        a, b, c = self.modes
        set_profile_payments(self.profile, [a, b, c, a, "No existe"])
        self.assertEqual(self.rows(), [(a, 0, 1), (b, 1, 0), (c, 0, 0)])

    def test_explicit_default_wins_and_removed_modes_go_away(self):
        a, b, c = self.modes
        set_profile_payments(self.profile, [a, c], default_mode=c)
        self.assertEqual(self.rows(), [(a, 0, 1), (c, 1, 0)])

    def test_empty_list_leaves_the_table_unchanged(self):
        before = self.rows()
        set_profile_payments(self.profile, [])
        self.assertEqual(self.rows(), before)
