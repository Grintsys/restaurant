"""Both settings screens store the POS inactivity wallpaper through one rule."""

import frappe
from frappe.tests.utils import FrappeTestCase

from restaurant.pos_settings.config import store_idle_settings


class TestIdleSettings(FrappeTestCase):
    def setUp(self):
        super().setUp()
        frappe.db.savepoint("idle_settings_test")

    def tearDown(self):
        frappe.db.rollback(save_point="idle_settings_test")
        frappe.clear_cache()
        super().tearDown()

    def test_timeout_is_clamped_and_missing_images_are_kept(self):
        frappe.db.set_default("rpos_idle_wallpaper_logo_url", "/files/logo-actual.png")
        result = store_idle_settings(enabled=1, timeout_seconds=999999, logo_url=None, show_clock=0)
        self.assertEqual(result["timeout_seconds"], 7200)
        self.assertEqual(frappe.db.get_default("rpos_idle_wallpaper_timeout_seconds"), "7200")
        self.assertEqual(frappe.db.get_default("rpos_idle_wallpaper_show_clock"), "0")
        self.assertEqual(frappe.db.get_default("rpos_idle_wallpaper_logo_url"), "/files/logo-actual.png")
