"""Regression and RBAC security tests for Restaurant POS and Cash Count."""

from uuid import uuid4

import frappe
from frappe.tests.utils import FrappeTestCase

from restaurant import pos
from restaurant.orders import order_operations
from restaurant.setup import ensure_link_permissions, ensure_restaurant_roles
from restaurant.tests.fixtures import item_tax_rows


class TestRBACSecurityRegression(FrappeTestCase):
    def setUp(self):
        super().setUp()
        frappe.set_user("Administrator")
        ensure_restaurant_roles()
        ensure_link_permissions()
        self.suffix = uuid4().hex[:6]

    def tearDown(self):
        frappe.set_user("Administrator")
        super().tearDown()

    def _make_user(self, prefix, roles):
        email = f"{prefix}-{self.suffix}@leaf.test"
        doc = frappe.get_doc({
            "doctype": "User",
            "email": email,
            "first_name": prefix,
            "enabled": 1,
            "user_type": "System User",
            "send_welcome_email": 0,
            "roles": [{"role": r} for r in roles],
        }).insert(ignore_permissions=True)
        return doc.name

    def _make_item(self, rate=100.0):
        item_group = frappe.db.get_value("Item Group", {"is_group": 0}, "name") or "All Item Groups"
        uom = frappe.db.get_value("UOM", {"must_be_whole_number": 1}, "name") or "Nos"
        item = frappe.get_doc({
            "doctype": "Item",
            "item_code": f"QA-ITEM-{self.suffix}",
            "item_name": f"Platillo QA {self.suffix}",
            "item_group": item_group,
            "stock_uom": uom,
            "is_stock_item": 0,
            "standard_rate": rate,
            "taxes": item_tax_rows(),
        }).insert(ignore_permissions=True)
        return item.name

    def _make_area_and_table(self, status="Disponible"):
        branch = frappe.db.get_value("Branch", {}, "name")
        if not branch:
            branch = frappe.get_doc({"doctype": "Branch", "branch": f"Sucursal QA {self.suffix}"}).insert(ignore_permissions=True).name
        area = frappe.get_doc({
            "doctype": "Restaurant Area",
            "area_name": f"Salon QA {self.suffix}",
            "branch": branch,
            "capacity": 20,
            "display_order": 1,
            "enabled": 1,
            "floor_background": "Madera cálida",
        }).insert(ignore_permissions=True)
        table = frappe.get_doc({
            "doctype": "Restaurant Table",
            "table_number": f"T-{self.suffix}",
            "restaurant_area": area.name,
            "branch": branch,
            "seats": 4,
            "status": status,
        }).insert(ignore_permissions=True)
        return area.name, table.name

    def test_waiter_cannot_open_or_close_pos_shift(self):
        waiter = self._make_user("qa-waiter-shift", ["Restaurant User"])
        frappe.set_user(waiter)
        with self.assertRaises(frappe.PermissionError):
            pos.open_pos_shift()
        with self.assertRaises(frappe.PermissionError):
            pos.close_pos_shift("NO-SHIFT")

    def test_waiter_cannot_create_cash_movement(self):
        waiter = self._make_user("qa-waiter-mv", ["Restaurant User"])
        frappe.set_user(waiter)
        with self.assertRaises(frappe.PermissionError):
            pos.create_cash_movement("Retiro", 50.0, note="Prueba no autorizada")

    def test_direct_cashier_blocked_on_table_transfer(self):
        direct_cashier = self._make_user("qa-direct", ["Restaurant Cashier", "Restaurant Direct Cashier"])
        _area, table_name = self._make_area_and_table("Disponible")
        frappe.set_user(direct_cashier)
        with self.assertRaises(frappe.PermissionError):
            order_operations.transfer_account("ORD-DUMMY", target_table=table_name)

    def test_waiter_has_read_only_table_area_customer_permissions(self):
        waiter = self._make_user("qa-waiter-perms", ["Restaurant User"])
        frappe.set_user(waiter)
        for doctype in ("Restaurant Table", "Restaurant Area", "Customer"):
            self.assertTrue(frappe.has_permission(doctype, "read"), f"{doctype} should be readable by Restaurant User")
            self.assertTrue(frappe.has_permission(doctype, "select"), f"{doctype} should be selectable by Restaurant User")
        for doctype in ("Restaurant Table", "Restaurant Area"):
            self.assertFalse(frappe.has_permission(doctype, "write"), f"{doctype} must not be writable by Restaurant User")
            self.assertFalse(frappe.has_permission(doctype, "create"), f"{doctype} must not be creatable by Restaurant User")
            self.assertFalse(frappe.has_permission(doctype, "delete"), f"{doctype} must not be deletable by Restaurant User")

    def test_manager_can_pick_pos_profile_and_currency(self):
        # Given a supervisor who configures kitchen displays and cash denominations, and a waiter who does not,
        # When each one looks up POS Profiles and Currencies,
        # Then only the supervisor configures the till, and neither creates tills or changes currencies.
        manager = self._make_user("qa-manager-pos", ["Restaurant Manager"])
        waiter = self._make_user("qa-waiter-pos", ["Restaurant User"])
        frappe.set_user(manager)
        self.assertTrue(frappe.has_permission("POS Profile", "select"))
        self.assertTrue(frappe.has_permission("POS Profile", "write"))
        self.assertFalse(frappe.has_permission("POS Profile", "create"))
        self.assertFalse(frappe.has_permission("POS Profile", "delete"))
        self.assertTrue(frappe.has_permission("Currency", "select"))
        self.assertFalse(frappe.has_permission("Currency", "write"))
        frappe.set_user(waiter)
        self.assertFalse(frappe.has_permission("POS Profile", "select"))

    def test_supervisor_has_operational_master_permissions(self):
        manager = self._make_user("qa-manager-masters", ["Restaurant Manager", "Restaurant User"])
        waiter = self._make_user("qa-waiter-masters", ["Restaurant User"])
        company = frappe.db.get_value("Company", {}, "name")
        gender = frappe.db.get_value("Gender", {}, "name")
        frappe.set_user(manager)
        for doctype in ("Item", "Item Group", "Item Price", "Customer"):
            for right in ("read", "create", "write"):
                self.assertTrue(frappe.has_permission(doctype, right), (doctype, right))
        for doctype in ("Purchase Order", "BOM"):
            self.assertTrue(frappe.has_permission(doctype, "read"), doctype)
            self.assertFalse(frappe.has_permission(doctype, "write"), doctype)
        self.assertTrue(frappe.has_permission("Bank", "create"))
        self.assertTrue(frappe.has_permission("Bank", "write"))
        # Password reset links leave through these accounts: only administrators manage them.
        for doctype in ("Email Account", "Email Domain"):
            for right in ("read", "create", "write", "delete"):
                self.assertFalse(frappe.has_permission(doctype, right), (doctype, right))
        self.assertTrue(frappe.has_permission("Restaurant Telegram Settings", "write"))
        self.assertTrue(frappe.has_permission("Employee", "create"))
        self.assertTrue(frappe.has_permission("Employee", "write"))
        self.assertFalse(frappe.has_permission("Employee", "delete"))
        from restaurant.pos_auth import waiter_employee_permission, waiter_employee_query

        self.assertIn("'Mesero'", waiter_employee_query(manager))
        self.assertFalse(waiter_employee_permission(frappe._dict(designation="Contador"), "read", manager))
        self.assertFalse(waiter_employee_permission(frappe._dict(designation="Contador"), "create", manager))
        self.assertFalse(waiter_employee_permission(frappe._dict(designation="Contador"), "write", manager))
        self.assertIsNone(waiter_employee_permission(frappe._dict(designation="Mesero"), "read", manager))
        employee = frappe.get_doc({
            "doctype": "Employee", "first_name": f"QA Mesero {self.suffix}",
            "company": company, "gender": gender, "designation": "Mesero",
            "date_of_birth": "1990-01-01", "date_of_joining": "2020-01-01", "status": "Active",
            "create_user_permission": 0,
        }).insert()
        employee.last_name = "Prueba"
        employee.save()
        employee.designation = "Contador"
        with self.assertRaises(frappe.PermissionError):
            employee.save()
        frappe.set_user(waiter)
        for doctype in ("Item", "Item Price", "Customer"):
            self.assertFalse(frappe.has_permission(doctype, "create"), doctype)
        self.assertFalse(frappe.has_permission("Email Account", "read"))
        self.assertFalse(frappe.has_permission("Employee", "create"))

    def test_supervisor_can_create_and_edit_mode_of_payment(self):
        manager = self._make_user("qa-manager-payment-mode", ["Restaurant Manager", "Restaurant User"])
        waiter = self._make_user("qa-waiter-payment-mode", ["Restaurant User"])
        account = frappe.db.get_value("Account", {"account_type": "Cash", "is_group": 0}, ["name", "company"], as_dict=True)
        frappe.set_user(manager)
        self.assertTrue(frappe.has_permission("Mode of Payment", "create"))
        self.assertTrue(frappe.has_permission("Mode of Payment", "write"))
        self.assertTrue(frappe.has_permission("Account", "select"))
        self.assertFalse(frappe.has_permission("Account", "write"))
        mode = frappe.get_doc({
            "doctype": "Mode of Payment", "mode_of_payment": f"QA Restaurante {self.suffix}",
            "type": "Cash", "enabled": 1,
            "accounts": [{"company": account.company, "default_account": account.name}],
        }).insert()
        mode.enabled = 0
        mode.save()
        self.assertEqual(frappe.db.get_value("Mode of Payment", mode.name, "enabled"), 0)
        frappe.set_user(waiter)
        self.assertFalse(frappe.has_permission("Mode of Payment", "create"))
        self.assertFalse(frappe.has_permission("Mode of Payment", "write"))

    def test_supervisor_profile_has_native_accounting_and_bank_access(self):
        from restaurant.setup import ensure_restaurant_role_profiles

        ensure_restaurant_role_profiles("Supervisor de Restaurante")
        manager = frappe.get_doc({
            "doctype": "User", "email": f"qa-supervisor-accounting-{self.suffix}@leaf.test",
            "first_name": "QA Supervisor", "user_type": "System User", "send_welcome_email": 0,
            "role_profile_name": "Supervisor de Restaurante",
        }).insert(ignore_permissions=True).name
        waiter = self._make_user("qa-waiter-banks", ["Restaurant User"])
        frappe.set_user(manager)
        self.assertTrue({"Restaurant Manager", "Accounts User", "Accounts Manager"}.issubset(frappe.get_roles()))
        for doctype in ("Account", "Bank Account", "Sales Invoice", "Purchase Invoice", "Payment Entry", "Journal Entry"):
            self.assertTrue(frappe.has_permission(doctype, "create"), doctype)
            self.assertTrue(frappe.has_permission(doctype, "write"), doctype)
        self.assertTrue(frappe.has_permission("GL Entry", "read"))
        self.assertFalse(frappe.has_permission("GL Entry", "create"))
        bank = frappe.get_doc({"doctype": "Bank", "bank_name": f"QA Banco {self.suffix}"}).insert()
        bank.website = "https://example.com"
        bank.save()
        self.assertEqual(frappe.db.get_value("Bank", bank.name, "website"), "https://example.com")
        for right in ("create", "write"):
            self.assertTrue(frappe.has_permission("POS Profile", right), right)
        self.assertTrue(frappe.has_permission("Print Format", "select"))
        with self.assertRaises(frappe.PermissionError):
            frappe.get_doc({
                "doctype": "Email Account", "email_account_name": f"QA Restaurante {self.suffix}",
                "email_id": f"qa-restaurant-{self.suffix}@example.com",
                "enable_incoming": 0, "enable_outgoing": 0,
            }).insert()
        frappe.set_user(waiter)
        self.assertFalse(frappe.has_permission("Bank", "create"))
        self.assertFalse(frappe.has_permission("Bank", "write"))
        self.assertFalse(frappe.has_permission("Email Account", "create"))
        self.assertFalse(frappe.has_permission("Restaurant Telegram Settings", "write"))

    def test_manager_can_pick_the_company_and_uom_in_the_reports(self):
        # Given a supervisor who opens the Restaurant reports, which filter by company,
        # When the supervisor picks the company,
        # Then the supervisor may select it but not open or change it, and a waiter may not even select it.
        manager = self._make_user("qa-manager-company", ["Restaurant Manager"])
        waiter = self._make_user("qa-waiter-company", ["Restaurant User"])
        from restaurant.restaurant.report.sales_period import get_sales_period

        company = frappe.db.get_value("Company", {}, "name")
        period = {"company": company, "from_date": frappe.utils.today(), "to_date": frappe.utils.today()}
        frappe.set_user(manager)
        self.assertTrue(frappe.has_permission("Company", "select"))
        self.assertFalse(frappe.has_permission("Company", "read"))
        self.assertFalse(frappe.has_permission("Company", "write"))
        self.assertEqual(get_sales_period(period)[0].company, company)
        # Frappe asks to select every Link column of a query report, such as the product sales' UOM.
        self.assertTrue(frappe.has_permission("UOM", "select"))
        self.assertFalse(frappe.has_permission("UOM", "write"))
        frappe.set_user(waiter)
        self.assertFalse(frappe.has_permission("Company", "select"))
        with self.assertRaises(frappe.PermissionError):
            get_sales_period(period)

    def test_inactive_table_rejected_on_order(self):
        _area, inactive_table = self._make_area_and_table("Inactiva")
        item_code = self._make_item(100.0)
        customer = frappe.db.get_value("Customer", {}, "name")
        if not customer:
            customer = frappe.get_doc({"doctype": "Customer", "customer_name": f"Cliente QA {self.suffix}"}).insert(ignore_permissions=True).name

        order = frappe.get_doc({
            "doctype": "Restaurant Order",
            "order_name": f"QA-INACT-{self.suffix}",
            "customer": customer,
            "restaurant_table": inactive_table,
            "items": [{"item_code": item_code, "qty": 1, "base_rate": 100.0}],
        })
        with self.assertRaises(frappe.ValidationError):
            order.insert(ignore_permissions=True)

    def test_underpayment_rejected_on_invoice(self):
        item_code = self._make_item(100.0)
        customer = frappe.db.get_value("Customer", {}, "name")
        if not customer:
            customer = frappe.get_doc({"doctype": "Customer", "customer_name": f"Cliente QA {self.suffix}"}).insert(ignore_permissions=True).name
        active_shift = pos._get_active_opening_shift(frappe.session.user)
        company = active_shift["company"] if active_shift else (
            frappe.defaults.get_global_default("company") or frappe.db.get_value("Company", {}, "name")
        )
        pos_profile = (
            active_shift["pos_profile"]
            if active_shift and active_shift.get("pos_profile")
            else frappe.db.get_value("POS Profile", {"company": company, "disabled": 0}, "name")
        )
        mode_of_payment = (
            frappe.db.get_value("POS Payment Method", {"parent": pos_profile, "parenttype": "POS Profile"}, "mode_of_payment")
            or frappe.db.get_value("Mode of Payment", {"name": "Efectivo"}, "name")
            or frappe.db.get_value("Mode of Payment", {}, "name")
            or "Cash"
        )

        order = frappe.get_doc({
            "doctype": "Restaurant Order",
            "order_name": f"QA-PAY-{self.suffix}",
            "customer": customer,
            "company": company,
            "pos_profile": pos_profile,
            "items": [{"item_code": item_code, "qty": 1, "base_rate": 100.0}],
        }).insert(ignore_permissions=True)

        with self.assertRaises(frappe.ValidationError):
            pos.pay_and_invoice_order(
                order.name,
                payments=[{"mode_of_payment": mode_of_payment, "amount": 10.0}],
            )

