"""Area occupancy shown on the restaurant POS area tabs (guests in open orders vs. area capacity)."""

from uuid import uuid4

import frappe
from frappe.tests.utils import FrappeTestCase

from restaurant.tables.location import get_area_occupancy_level
from restaurant.orders.serialization import _get_areas_with_live_tables


class TestAreaOccupancyLevel(FrappeTestCase):
    def test_area_below_eighty_percent_has_room(self):
        self.assertEqual(get_area_occupancy_level(31, 40), "free")

    def test_area_at_eighty_percent_is_almost_full(self):
        self.assertEqual(get_area_occupancy_level(32, 40), "high")

    def test_area_at_capacity_is_full(self):
        self.assertEqual(get_area_occupancy_level(40, 40), "full")

    def test_area_over_capacity_is_still_full(self):
        self.assertEqual(get_area_occupancy_level(45, 40), "full")

    def test_area_without_capacity_never_warns(self):
        self.assertEqual(get_area_occupancy_level(10, 0), "free")
        self.assertEqual(get_area_occupancy_level(10, None), "free")


class TestAreaOccupancyOnPos(FrappeTestCase):
    def setUp(self):
        super().setUp()
        original_user = frappe.session.user
        frappe.set_user("Administrator")
        self.addCleanup(frappe.set_user, original_user)
        frappe.db.savepoint("area_occupancy")
        self.addCleanup(frappe.db.rollback, save_point="area_occupancy")

        self.company = frappe.db.get_value("Company", {}, "name")
        if not self.company:
            self.skipTest("This scenario needs at least one Company")

        suffix = uuid4().hex[:8]
        self.branch = self.make_doc("Branch", {"name": "QA Sucursal " + suffix, "branch": "QA Sucursal " + suffix})
        self.area = self.make_doc("Restaurant Area", {
            "name": "QA Ocupacion " + suffix, "area_name": "QA Ocupacion " + suffix,
            "branch": self.branch, "capacity": 10, "status": "Activa",
            "icon": "Terraza", "floor_background": "Madera cálida",
        })
        self.table = self.make_doc("Restaurant Table", {
            "name": "QA-MESA-" + suffix, "restaurant_area": self.area, "branch": self.branch,
            "table_number": "QA" + suffix, "seats": 4, "status": "Disponible",
        })

    def make_doc(self, doctype, values):
        doc = frappe.get_doc({"doctype": doctype, **values})
        # Seed rows directly: these checks are about the POS read model, not the form validations.
        doc.db_insert()
        return doc.name

    def make_order(self, status, guests, area=None, table=None):
        return self.make_doc("Restaurant Order", {
            "name": "QA-ORD-" + uuid4().hex[:10], "order_name": "QA", "status": status,
            "company": self.company, "branch": self.branch, "service_type": "Comer en el local",
            "restaurant_area": area, "restaurant_table": table, "guests": guests,
        })

    def area_payload(self):
        areas = _get_areas_with_live_tables(branch=self.branch, company=self.company)
        return next(area for area in areas if area["name"] == self.area)

    def test_open_orders_add_their_guests_to_the_area(self):
        self.make_order("En curso", 3, area=self.area, table=self.table)
        self.make_order("En curso", 5, area=self.area)
        area = self.area_payload()
        self.assertEqual(area["occupied_guests"], 8)
        self.assertEqual(area["capacity"], 10)
        self.assertEqual(area["occupancy_level"], "high")

    def test_invoiced_and_cancelled_orders_do_not_occupy_the_area(self):
        self.make_order("Facturada", 6, area=self.area)
        self.make_order("Cancelada", 6, area=self.area)
        area = self.area_payload()
        self.assertEqual(area["occupied_guests"], 0)
        self.assertEqual(area["occupancy_level"], "free")

    def test_order_with_only_a_table_counts_in_the_table_area(self):
        self.make_order("En curso", 2, table=self.table)
        self.assertEqual(self.area_payload()["occupied_guests"], 2)

    def test_order_without_guests_counts_as_one_person(self):
        self.make_order("En curso", 0, area=self.area)
        self.assertEqual(self.area_payload()["occupied_guests"], 1)

    def test_area_full_when_guests_reach_capacity(self):
        self.make_order("En curso", 10, area=self.area)
        self.assertEqual(self.area_payload()["occupancy_level"], "full")
