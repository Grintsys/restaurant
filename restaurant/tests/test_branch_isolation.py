"""A branch never sees or touches the tables, orders, kitchen or totals of another branch or company."""

from uuid import uuid4

import frappe
from frappe.tests.utils import FrappeTestCase
from frappe.utils import now_datetime, today

from restaurant import pos
from restaurant.kitchen import kds
from restaurant.pos_context import _get_active_user_branch, _get_default_company, _get_foreign_branches
from restaurant.reports.dashboard import get_dashboard_data
from restaurant.reports.funnel import get_order_funnel
from restaurant.restaurant.report.sales_period import get_sales_period
from restaurant.tests.fixtures import ensure_restaurant_test_baseline, item_tax_rows


class TestBranchIsolation(FrappeTestCase):
    def setUp(self):
        super().setUp()
        ensure_restaurant_test_baseline()
        frappe.set_user("Administrator")
        self.addCleanup(frappe.set_user, "Administrator")
        frappe.db.savepoint("branch_isolation")
        self.addCleanup(frappe.db.rollback, save_point="branch_isolation")
        self.suffix = uuid4().hex[:6]
        self.company = _get_default_company()
        self.item = frappe.get_doc({
            "doctype": "Item", "item_code": f"QA-SUC-{self.suffix}", "item_name": "Platillo de sucursal",
            "item_group": frappe.db.get_value("Item Group", {"is_group": 0}, "name"),
            "stock_uom": frappe.db.get_value("UOM", {}, "name"), "is_stock_item": 0, "taxes": item_tax_rows(),
        }).insert().name
        self.sites = {label: self.make_site(label) for label in ("Uno", "Dos")}

    def make_site(self, label):
        branch = frappe.get_doc({"doctype": "Branch", "branch": f"QA {label} {self.suffix}"}).insert().name
        area = frappe.get_doc({
            "doctype": "Restaurant Area", "area_name": branch, "branch": branch, "capacity": 4, "status": "Activa",
        }).insert().name
        table = frappe.get_doc({
            "doctype": "Restaurant Table", "restaurant_area": area, "table_number": label, "seats": 4,
            "status": "Disponible",
        }).insert().name
        source = frappe.db.get_value("POS Profile", {"disabled": 0, "company": self.company}, "name")
        profile = frappe.copy_doc(frappe.get_doc("POS Profile", source))
        profile.update({"branch": branch, "applicable_for_users": []})
        profile.insert(set_name=f"QA POS {label} {self.suffix}")
        order = frappe.get_doc({
            "doctype": "Restaurant Order", "order_name": branch, "company": self.company, "restaurant_table": table,
            "pos_profile": profile.name, "service_type": "Comer en el local",
            "items": [{"item_code": self.item, "qty": 1, "base_rate": 10}],
        }).insert().name
        return frappe._dict(branch=branch, area=area, table=table, profile=profile.name, order=order)

    def make_user(self, role, branch=None):
        user = frappe.get_doc({
            "doctype": "User", "email": f"qa-suc-{uuid4().hex[:8]}@example.com", "first_name": "QA Sucursal",
            "send_welcome_email": 0, "roles": [{"role": role}],
        }).insert().name
        if branch:
            frappe.get_doc({
                "doctype": "Employee", "first_name": "QA", "last_name": self.suffix, "company": self.company,
                "gender": frappe.db.get_value("Gender", {}, "name"), "date_of_birth": "1995-01-01",
                "date_of_joining": "2024-01-01", "status": "Active", "user_id": user, "branch": branch,
                "create_user_permission": 0,
            }).insert()
        return user

    def new_account(self, site, **values):
        return {
            "order_name": f"Nueva {self.suffix}", "company": self.company, "restaurant_table": site.table,
            "service_type": "Comer en el local", "items": [{"item_code": self.item, "qty": 1, "base_rate": 10}], **values,
        }

    # What each person sees

    def test_cashier_only_sees_the_tables_orders_and_tills_of_the_branch(self):
        one, two = self.sites["Uno"], self.sites["Dos"]
        frappe.set_user(self.make_user("Restaurant Cashier", one.branch))
        data = pos.get_pos_bootstrap()
        self.assertEqual(data["active_branch"], one.branch)
        self.assertEqual({area["branch"] for area in data["areas"]}, {one.branch})
        orders = {order["name"] for order in data["orders"]}
        self.assertIn(one.order, orders)
        self.assertNotIn(two.order, orders)
        profiles = {profile["name"] for profile in data["pos_profiles"]}
        self.assertIn(one.profile, profiles)
        self.assertNotIn(two.profile, profiles)

    def test_kitchen_only_receives_the_orders_of_the_branch(self):
        one, two = self.sites["Uno"], self.sites["Dos"]
        display = kds.save_display({
            "display_name": f"QA {self.suffix}", "enabled": 1, "auto_clear": 0, "auto_clear_minutes": 10,
            "stages": frappe.get_all("Restaurant Preparation Stage", limit=3, pluck="name"),
            "pos_profiles": [], "item_groups": [],
        })["name"]
        frappe.set_user(self.make_user("Restaurant Manager"))
        for site in (one, two):
            pos.send_order_to_kitchen(site.order)
        frappe.set_user("Administrator")
        frappe.set_user(self.make_user("Restaurant User", one.branch))
        names = {order["name"] for order in kds.get_kds_state(display)["orders"]}
        self.assertIn(one.order, names)
        self.assertNotIn(two.order, names)

    def test_staff_without_branch_is_asked_to_get_one(self):
        frappe.set_user(self.make_user("Restaurant User"))
        for read in (pos.get_pos_bootstrap, kds.get_kds_state, pos.get_emitted_commands):
            with self.assertRaisesRegex(frappe.PermissionError, "no tiene una sucursal asignada"):
                read()

    def test_supervisor_without_branch_sees_every_branch_of_the_company(self):
        frappe.set_user(self.make_user("Restaurant Manager"))
        branches = {area["branch"] for area in pos.get_pos_bootstrap()["areas"]}
        self.assertLessEqual({site.branch for site in self.sites.values()}, branches)

    def test_manager_of_a_branch_only_gets_its_totals(self):
        one, two = self.sites["Uno"], self.sites["Dos"]
        frappe.set_user(self.make_user("Restaurant Manager", one.branch))
        data = get_dashboard_data(self.company)
        self.assertEqual(data["open_orders"]["count"], 1)
        self.assertEqual(data["tables"]["total"], 1)
        self.assertEqual([row["order"] for row in data["recent_activity"]], [one.order])
        self.assertEqual(get_order_funnel(company=self.company)["stages"][0]["count"], 1)
        period = {"company": self.company, "from_date": today(), "to_date": today()}
        self.assertEqual(get_sales_period(period)[0].branch, one.branch)
        with self.assertRaises(frappe.PermissionError):
            get_sales_period({**period, "branch": two.branch})
        with self.assertRaises(frappe.PermissionError):
            get_order_funnel(company=self.company, branch=two.branch)

    # What each person can do

    def test_another_branch_cannot_operate_on_an_order(self):
        two = self.sites["Dos"]
        cashier = self.make_user("Restaurant Cashier", self.sites["Uno"].branch)
        row = frappe.db.get_value("Restaurant Order Item", {"parent": two.order}, "name")
        frappe.set_user(cashier)
        operations = {
            "cobrar": lambda: pos.pay_and_invoice_order(two.order, payments=[]),
            "enviar a cocina": lambda: pos.send_order_to_kitchen(two.order),
            "precuenta": lambda: pos.get_precuenta_data(two.order),
            "cancelar": lambda: pos.cancel_pos_order(two.order, reason="QA"),
            "dividir": lambda: pos.split_order(two.order, [{"item_row": row, "qty": 1}]),
            "trasladar": lambda: pos.transfer_order_table(two.order, target_table=self.sites["Uno"].table),
            "guardar": lambda: pos.save_pos_order({"name": two.order, "customer_note": "QA"}),
        }
        for label, operation in operations.items():
            with self.subTest(label), self.assertRaisesRegex(frappe.PermissionError, "pertenece a la sucursal"):
                operation()

    def test_new_account_cannot_use_a_table_of_another_branch(self):
        one, two = self.sites["Uno"], self.sites["Dos"]
        frappe.set_user(self.make_user("Restaurant User", one.branch))
        self.assertEqual(pos.save_pos_order(self.new_account(one))["order"]["branch"], one.branch)
        with self.assertRaisesRegex(frappe.PermissionError, "pertenece a la sucursal"):
            pos.save_pos_order(self.new_account(two))

    def test_open_till_decides_the_branch(self):
        two = self.sites["Dos"]
        cashier = self.make_user("Restaurant Cashier", self.sites["Uno"].branch)
        frappe.get_doc({
            "doctype": "POS Opening Shift", "name": f"QA-{self.suffix}", "company": self.company,
            "pos_profile": two.profile, "user": cashier, "docstatus": 1, "status": "Open",
            "posting_date": today(), "period_start_date": now_datetime(),
        }).db_insert()
        frappe.set_user(cashier)
        self.assertEqual(_get_active_user_branch(), two.branch)

    def test_cashier_assigned_in_the_pos_profile_takes_its_branch(self):
        one = self.sites["Uno"]
        cashier = self.make_user("Restaurant Cashier")
        profile = frappe.get_doc("POS Profile", one.profile)
        profile.append("applicable_for_users", {"user": cashier})
        profile.save()
        frappe.set_user(cashier)
        self.assertEqual(_get_active_user_branch(), one.branch)

    def test_single_branch_user_permission_assigns_the_branch(self):
        one = self.sites["Uno"]
        cashier = self.make_user("Restaurant Cashier")
        frappe.get_doc({"doctype": "User Permission", "user": cashier, "allow": "Branch", "for_value": one.branch}).insert()
        frappe.set_user(cashier)
        self.assertEqual(_get_active_user_branch(), one.branch)

    def test_cashier_cannot_open_the_till_of_another_branch(self):
        frappe.set_user(self.make_user("Restaurant Cashier", self.sites["Uno"].branch))
        with self.assertRaisesRegex(frappe.PermissionError, "es de la sucursal"):
            pos.open_pos_shift(pos_profile=self.sites["Dos"].profile)

    def test_till_without_branch_cannot_be_opened(self):
        one = self.sites["Uno"]
        frappe.db.set_value("POS Profile", one.profile, "branch", None)
        frappe.set_user(self.make_user("Restaurant Cashier", one.branch))
        with self.assertRaisesRegex(frappe.ValidationError, "no tiene sucursal"):
            pos.open_pos_shift(pos_profile=one.profile)

    # Configuration

    def other_company(self):
        company = frappe.db.get_value("Company", {"name": ["!=", self.company]}, "name")
        if not company:
            self.skipTest("This scenario needs two companies")
        return company

    def test_branch_cannot_belong_to_two_companies(self):
        profile = frappe.get_doc("POS Profile", self.sites["Uno"].profile)
        frappe.db.set_value("POS Profile", self.sites["Dos"].profile, "company", self.other_company())
        profile.branch = self.sites["Dos"].branch
        with self.assertRaisesRegex(frappe.ValidationError, "ya pertenece a la empresa"):
            profile.save()

    def test_branch_of_another_company_is_hidden_from_supervisors(self):
        two = self.sites["Dos"]
        frappe.db.set_value("POS Profile", two.profile, "company", self.other_company())
        self.assertIn(two.branch, _get_foreign_branches(self.company))
        frappe.set_user(self.make_user("Restaurant Manager"))
        self.assertNotIn(two.branch, {area["branch"] for area in pos.get_pos_bootstrap()["areas"]})

    def test_profile_with_foreign_open_accounts_cannot_change_branch(self):
        one, two = self.sites["Uno"], self.sites["Dos"]
        profile = frappe.get_doc("POS Profile", one.profile)
        profile.branch = two.branch
        with self.assertRaisesRegex(frappe.ValidationError, "1 cuenta"):
            profile.save()
        frappe.db.set_value("Restaurant Order", one.order, "status", "Cancelada")
        profile.reload()
        profile.branch = two.branch
        profile.save()
        self.assertEqual(profile.branch, two.branch)
