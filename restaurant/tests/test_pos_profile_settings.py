"""The POS Profile is the only source of the restaurant configuration of each till."""

from uuid import uuid4

import frappe
from frappe.tests.utils import FrappeTestCase
from frappe.utils import flt

from restaurant import pos
from restaurant.cash.shift import open_pos_shift
from restaurant.catalog.taxes import are_prices_tax_inclusive, resolve_sales_tax_template
from restaurant.patches.v14_0 import move_settings_to_pos_profile as patch
from restaurant.pos_context import _get_reserved_profiles
from restaurant.pos_settings.config import _get_effective_rpos_config, get_customer_display_settings, get_idle_settings
from restaurant.tests import test_checkout_acceptance as acceptance
from restaurant.tests.fixtures import get_test_sales_tax_template, set_till_taxes


class TestPosProfileSettings(FrappeTestCase):
    prepare_checkout = acceptance.TestCheckoutAcceptance.prepare_checkout
    make_item = acceptance.TestCheckoutAcceptance.make_item
    make_order = acceptance.TestCheckoutAcceptance.make_order

    def setUp(self):
        super().setUp()
        self.prepare_checkout()
        self.profile = self.sale.profile

    def tearDown(self):
        frappe.set_user("Administrator")
        super().tearDown()

    def set_profile(self, **values):
        frappe.db.set_value("POS Profile", self.profile, values)

    def make_user(self, *roles):
        return frappe.get_doc({
            "doctype": "User", "email": f"till-{uuid4().hex[:8]}@leaf.local", "first_name": "Caja QA",
            "send_welcome_email": 0, "roles": [{"role": role} for role in roles],
        }).insert(ignore_permissions=True).name

    def copy_till(self):
        till = frappe.copy_doc(frappe.get_doc("POS Profile", self.profile))
        till.applicable_for_users = []
        till.insert(ignore_permissions=True, set_name=f"Caja QA {uuid4().hex[:6]}")
        return till.name

    # One source, one till at a time

    def test_each_till_keeps_its_own_options(self):
        other = self.copy_till()
        self.set_profile(restaurant_tips_enabled=0, hide_images=1, restaurant_idle_wallpaper_minutes=3.5)
        own, untouched = _get_effective_rpos_config(self.profile), _get_effective_rpos_config(other)
        self.assertEqual((own["tips_enabled"], own["show_product_images"]), (0, 0))
        self.assertEqual(get_idle_settings(own)["timeout_seconds"], 210)
        self.assertEqual(untouched["tips_enabled"], 1)

    def test_self_order_channel_decides_the_enabled_screens(self):
        self.set_profile(restaurant_enable_self_order=1, restaurant_self_order_channels="Autopedido por celular")
        cfg = _get_effective_rpos_config(self.profile)
        self.assertEqual((cfg["enable_mobile_self_order"], cfg["enable_kiosk_self_order"]), (1, 0))
        self.set_profile(restaurant_enable_self_order=0)
        cfg = _get_effective_rpos_config(self.profile)
        self.assertEqual((cfg["enable_mobile_self_order"], cfg["enable_kiosk_self_order"]), (0, 0))

    def test_native_item_groups_limit_the_menu_and_the_root_means_everything(self):
        group = frappe.db.get_value("Item Group", {"is_group": 0}, "name")
        root = frappe.db.get_value("Item Group", {"parent_item_group": ["in", ["", None]]}, "name")
        till = frappe.get_doc("POS Profile", self.profile)
        for groups, expected in (([group], [group]), ([group, root], []), ([], [])):
            till.set("item_groups", [{"item_group": name} for name in groups])
            till.save(ignore_permissions=True)
            self.assertEqual(_get_effective_rpos_config(self.profile)["allowed_categories"], expected)

    # Prices with and without tax

    def test_tax_flag_of_the_till_decides_if_tax_is_added(self):
        template = get_test_sales_tax_template(self.sale.company, included_in_print_rate=1, include_18=True)
        for inclusive, total in ((True, 100), (False, 115)):
            with self.subTest(inclusive=inclusive):
                set_till_taxes(self.profile, template, inclusive)
                self.assertIs(are_prices_tax_inclusive(self.profile, template), inclusive)
                order = self.make_order()
                self.assertEqual(flt(order["grand_total"], 2), total)
                result = pos.pay_and_invoice_order(
                    order["name"], payments=[{"mode_of_payment": self.cash, "amount": total}],
                )
                invoice = frappe.get_doc("Sales Invoice", result["invoice"]["name"])
                self.assertEqual(invoice.docstatus, 1)
                self.assertEqual(flt(invoice.grand_total, 2), total)
                self.assertEqual(
                    {bool(tax.included_in_print_rate) for tax in invoice.taxes if tax.charge_type != "Actual"}, {inclusive},
                )

    # Who may open and who may configure the till

    def test_only_listed_cashiers_open_the_till(self):
        cashier, other = self.make_user("Restaurant Cashier"), self.make_user("Restaurant Cashier")
        till = self.copy_till()
        branch = frappe.get_doc({"doctype": "Branch", "branch": f"Caja QA {uuid4().hex[:6]}"}).insert().name
        frappe.db.set_value("POS Profile", till, "branch", branch)
        frappe.get_doc({
            "doctype": "POS Profile User", "parent": till, "parenttype": "POS Profile",
            "parentfield": "applicable_for_users", "idx": 1, "user": cashier, "default": 1,
        }).db_insert()
        for user in (cashier, other):
            frappe.defaults.set_user_default("branch", branch, user)
        frappe.set_user(other)
        self.assertIn(till, _get_reserved_profiles())
        with self.assertRaisesRegex(frappe.PermissionError, "no está autorizado para abrir la caja"):
            open_pos_shift(pos_profile=till, company=self.sale.company)
        frappe.set_user(cashier)
        self.assertNotIn(till, _get_reserved_profiles())
        self.assertTrue(open_pos_shift(pos_profile=till, company=self.sale.company))

    def test_supervisor_changes_restaurant_options_but_not_accounting(self):
        frappe.set_user(self.make_user("Restaurant Manager"))
        till = frappe.get_doc("POS Profile", self.profile)
        till.restaurant_tips_enabled = 0
        till.save()
        self.assertEqual(_get_effective_rpos_config(self.profile)["tips_enabled"], 0)
        for field, value in (("posa_tax_inclusive", 1), ("write_off_limit", 99), ("prefix", "OTRO-.####")):
            with self.subTest(field=field):
                till = frappe.get_doc("POS Profile", self.profile)
                till.set(field, value)
                with self.assertRaisesRegex(frappe.PermissionError, "Solo Contabilidad"):
                    till.save()
        till = frappe.get_doc("POS Profile", self.profile)
        till.append("applicable_for_users", {"user": frappe.session.user})
        with self.assertRaises(frappe.PermissionError):
            till.save()

    def test_business_supervisor_creates_and_disables_tills_but_never_deletes_them(self):
        # Given the supervisor who runs the business, with the native accounting role,
        # When the supervisor creates a till, changes its fiscal data, disables it and tries to delete it,
        # Then everything works except the deletion, so the history of the till stays.
        frappe.set_user(self.make_user("Restaurant Manager", "Accounts User", "Accounts Manager"))
        till = frappe.copy_doc(frappe.get_doc("POS Profile", self.profile))
        till.applicable_for_users = []
        till.insert(set_name=f"Caja QA {uuid4().hex[:6]}")
        till.prefix = "OTRO-.####"
        till.disabled = 1
        till.save()
        self.assertEqual(frappe.db.get_value("POS Profile", till.name, ["prefix", "disabled"]), ("OTRO-.####", 1))
        with self.assertRaisesRegex(frappe.PermissionError, "Deshabilitado"):
            frappe.delete_doc("POS Profile", till.name)
        self.assertTrue(frappe.db.exists("POS Profile", till.name))
        frappe.set_user("Administrator")
        frappe.delete_doc("POS Profile", till.name)
        self.assertFalse(frappe.db.exists("POS Profile", till.name))

    def test_accounting_role_does_not_open_the_till_of_another_branch(self):
        own, other = (
            frappe.get_doc({"doctype": "Branch", "branch": f"{label} {uuid4().hex[:6]}"}).insert().name
            for label in ("Propia", "Otra")
        )
        manager = self.make_user("Restaurant Manager", "Accounts User", "Accounts Manager")
        frappe.defaults.set_user_default("branch", own, manager)
        self.set_profile(branch=other)
        frappe.set_user(manager)
        till = frappe.get_doc("POS Profile", self.profile)
        till.restaurant_tips_enabled = 0
        with self.assertRaisesRegex(frappe.PermissionError, "otra sucursal"):
            till.save()

    def test_supervisor_cannot_configure_the_till_of_another_branch(self):
        branch = frappe.get_doc({"doctype": "Branch", "branch": f"Otra {uuid4().hex[:6]}"}).insert().name
        manager = self.make_user("Restaurant Manager")
        frappe.defaults.set_user_default("branch", branch, manager)
        own_branch = frappe.get_doc({"doctype": "Branch", "branch": f"Propia {uuid4().hex[:6]}"}).insert().name
        self.set_profile(branch=own_branch)
        frappe.set_user(manager)
        till = frappe.get_doc("POS Profile", self.profile)
        till.restaurant_tips_enabled = 0
        with self.assertRaisesRegex(frappe.PermissionError, "otra sucursal"):
            till.save()

    def test_screen_saver_time_is_never_zero(self):
        till = frappe.get_doc("POS Profile", self.profile)
        till.restaurant_idle_wallpaper_minutes = 0
        till.save(ignore_permissions=True)
        self.assertEqual(till.restaurant_idle_wallpaper_minutes, 2)

    # Customer display

    def test_customer_display_shows_the_advertising_of_its_own_till(self):
        other = self.copy_till()
        self.set_profile(
            restaurant_display_image_1="/files/promo.png", restaurant_display_image_3="/files/menu.png",
            restaurant_display_seconds=12,
        )
        self.assertEqual(get_customer_display_settings(_get_effective_rpos_config(self.profile)), {
            "images": ["/files/promo.png", "/files/menu.png"], "seconds": 12, "show_menu": 1,
        })
        self.assertEqual(get_customer_display_settings(_get_effective_rpos_config(other))["images"], [])

    def test_customer_display_rejects_a_file_that_is_not_an_image_of_the_site(self):
        till = frappe.get_doc("POS Profile", self.profile)
        till.restaurant_display_image_1 = "https://example.com/promo.png"
        with self.assertRaisesRegex(frappe.ValidationError, "imagen cargada en este sitio"):
            till.save(ignore_permissions=True)

    # Moving the old copies

    def test_migration_keeps_what_each_till_was_using(self):
        settings = {
            "tips_enabled": "0", "allow_email_invoice": "0", "idle_wallpaper_minutes": "1",
            "idle_wallpaper_logo": "/files/logo.png", "restrict_categories": "0",
        }
        group = frappe.db.get_value("Item Group", {"is_group": 0}, "name")
        till = frappe._dict(hide_images=0, disable_rounded_total=0)
        values, groups = patch.get_profile_values(till, settings, {
            "tips_enabled": 1, "restrict_categories": 1, "allowed_categories": [group, "No existe"],
        })
        self.assertEqual(groups, [group])
        self.assertEqual(values["restaurant_tips_enabled"], 1)
        self.assertEqual(values["restaurant_allow_email_invoice"], 0)
        self.assertEqual(values["restaurant_idle_wallpaper_minutes"], 1)
        self.assertEqual(values["restaurant_idle_wallpaper_logo"], "/files/logo.png")
        self.assertEqual((values["hide_images"], values["disable_rounded_total"]), (0, 1))

        values, groups = patch.get_profile_values(till, {}, {})
        self.assertEqual((values["restaurant_tips_enabled"], values["restaurant_enable_gift_cards"], groups), (1, 0, []))

    def test_migration_writes_the_current_tax_rule_on_the_till(self):
        self.make_order()
        template = get_test_sales_tax_template(self.sale.company, included_in_print_rate=0, include_18=True)
        set_till_taxes(self.profile, template, True)
        patch._keep_current_tax_rule(frappe.get_doc("POS Profile", self.profile))
        self.assertFalse(are_prices_tax_inclusive(
            self.profile, resolve_sales_tax_template(self.sale.company, pos_profile=self.profile),
        ))
