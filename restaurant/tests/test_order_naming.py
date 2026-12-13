"""An account without a name takes its table, or the number of its native ID (ORD-00210 -> 00210)."""

import frappe
from frappe.tests.utils import FrappeTestCase

from restaurant.tests import test_kds as preparation_fixtures


class TestOrderNaming(FrappeTestCase):
    transaction_doctypes = preparation_fixtures.TestPreparationDisplay.transaction_doctypes
    make_order = preparation_fixtures.TestPreparationDisplay.make_order
    make_display = preparation_fixtures.TestPreparationDisplay.make_display
    make_table = preparation_fixtures.TestPreparationDisplay.make_table
    tearDown = preparation_fixtures.TestPreparationDisplay.tearDown

    def setUp(self):
        preparation_fixtures.TestPreparationDisplay.setUp(self)
        self.table = self.make_table("N-1")

    def test_account_without_name_takes_the_number_of_its_id(self):
        first = self.make_order(sent=False, order_name="")
        second = self.make_order(sent=False, order_name="")
        self.assertEqual(first.order_name, first.name.rsplit("-", 1)[-1])
        self.assertEqual(second.order_name, second.name.rsplit("-", 1)[-1])
        self.assertNotEqual(first.order_name, second.order_name)
        # Clearing the name of a saved account gives it back its number.
        first.order_name = ""
        first.save()
        self.assertEqual(first.order_name, first.name.rsplit("-", 1)[-1])

    def test_account_at_a_table_takes_the_table_and_a_typed_name_stays(self):
        at_table = self.make_order(sent=False, order_name="", restaurant_table=self.table)
        self.assertEqual(at_table.order_name, "Mesa N-1")
        named = self.make_order(sent=False, order_name="  Familia López ")
        self.assertEqual(named.order_name, "Familia López")

    def test_unsaved_account_without_name_is_rejected(self):
        from restaurant.orders.validation import _default_order_name

        with self.assertRaises(frappe.ValidationError):
            _default_order_name(frappe._dict(name=None, restaurant_table=None))
