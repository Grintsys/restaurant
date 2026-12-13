"""The patch keeps visible what the restaurant POS already showed and respects a checkbox in use."""

from uuid import uuid4

import frappe
from frappe.tests.utils import FrappeTestCase

from restaurant.patches.v14_0 import mark_restaurant_pos_items as patch


class TestMarkRestaurantPosItems(FrappeTestCase):
    def setUp(self):
        super().setUp()
        self.savepoint = f"mark_pos_items_{uuid4().hex[:8]}"
        frappe.db.savepoint(self.savepoint)
        self.addCleanup(frappe.db.rollback, save_point=self.savepoint)
        frappe.db.sql("update `tabItem` set restaurant_pos_visible = 0")
        self.dish = self.make_item(frappe.db.get_value("Item Group", {"is_group": 0, "name": ["not in", patch.PREVIOUSLY_HIDDEN_GROUPS]}, "name"))
        self.raw_material = self.make_item(self.hidden_group())
        self.not_for_sale = self.make_item(frappe.db.get_value("Item", self.dish, "item_group"), is_sales_item=0)

    def hidden_group(self):
        if not frappe.db.exists("Item Group", "Materia prima"):
            frappe.get_doc({"doctype": "Item Group", "item_group_name": "Materia prima", "parent_item_group": "All Item Groups"}).insert(ignore_permissions=True)
        return "Materia prima"

    def make_item(self, group, **values):
        return frappe.get_doc({
            "doctype": "Item", "item_code": f"QA-POS-{uuid4().hex[:8]}", "item_group": group,
            "stock_uom": frappe.db.get_value("UOM", {}, "name"), "is_stock_item": 0, "is_sales_item": 1, **values,
        }).insert(ignore_permissions=True).name

    def visible(self, item):
        return frappe.db.get_value("Item", item, "restaurant_pos_visible")

    def test_marks_what_the_pos_showed_before(self):
        patch.execute()
        self.assertEqual(self.visible(self.dish), 1)
        self.assertEqual(self.visible(self.raw_material), 0)
        self.assertEqual(self.visible(self.not_for_sale), 0)

    def test_respects_a_checkbox_already_in_use(self):
        frappe.db.set_value("Item", self.raw_material, "restaurant_pos_visible", 1)
        patch.execute()
        self.assertEqual(self.visible(self.dish), 0)
        self.assertEqual(self.visible(self.raw_material), 1)
