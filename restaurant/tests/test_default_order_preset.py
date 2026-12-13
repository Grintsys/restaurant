"""The default order preset has one source: Restaurant Order Preset.is_default."""

import json

import frappe
from frappe.tests.utils import FrappeTestCase

from restaurant.patches.v14_0 import default_preset_single_source as patch
from restaurant.pos_settings.stations import get_default_preset, get_order_presets, set_default_preset

PRESET = "Restaurant Order Preset"


class TestDefaultOrderPreset(FrappeTestCase):
    def setUp(self):
        super().setUp()
        frappe.set_user("Administrator")
        get_order_presets()  # seeds the three presets on a clean site
        frappe.db.savepoint("default_preset_test")

    def tearDown(self):
        frappe.db.rollback(save_point="default_preset_test")
        super().tearDown()

    def defaults(self):
        return frappe.get_all(PRESET, filters={"is_default": 1}, pluck="name")

    def test_marking_a_preset_leaves_it_as_the_only_default(self):
        set_default_preset("Para llevar")
        self.assertEqual(self.defaults(), ["Para llevar"])
        self.assertEqual(get_default_preset(), "Para llevar")

    def test_a_disabled_or_missing_default_falls_back_to_the_order_field_default(self):
        set_default_preset("Entrega")
        frappe.db.set_value(PRESET, "Entrega", "enabled", 0)
        self.assertEqual(get_default_preset(), "Comer en el local")
        set_default_preset("No existe")
        self.assertEqual(self.defaults(), ["Entrega"])

    def test_the_default_preset_cannot_be_disabled(self):
        set_default_preset("Entrega")
        preset = frappe.get_doc(PRESET, "Entrega")
        preset.enabled = 0
        with self.assertRaises(frappe.ValidationError):
            preset.save()

    def test_a_disabled_preset_cannot_become_the_default(self):
        preset = frappe.get_doc(PRESET, "Para llevar")
        preset.enabled = 0
        preset.save()
        with self.assertRaises(frappe.ValidationError):
            set_default_preset("Para llevar")
        self.assertEqual(self.defaults(), ["Comer en el local"])

    def test_without_a_valid_default_the_server_picks_the_first_enabled_preset(self):
        # Old data: the default and "Comer en el local" were disabled straight in the database.
        frappe.db.set_value(PRESET, "Comer en el local", {"is_default": 0, "enabled": 0})
        self.assertEqual(get_default_preset(), "Para llevar")
        presets = {p.preset_name: p.is_default for p in get_order_presets()}
        self.assertEqual(presets, {"Para llevar": 1, "Entrega": 0})

    def test_restaurant_settings_shows_and_saves_the_preset_flag(self):
        set_default_preset("Entrega")
        settings = frappe.get_single("Restaurant Settings")
        settings.run_method("onload")
        self.assertEqual(settings.default_preset, "Entrega")
        settings.default_preset = "Para llevar"
        settings.run_method("validate")
        self.assertEqual(self.defaults(), ["Para llevar"])

    def test_patch_keeps_the_saved_choice_and_removes_profile_copies(self):
        frappe.db.sql("UPDATE `tabRestaurant Order Preset` SET is_default = 0")
        frappe.db.set_single_value("Restaurant Settings", "default_preset", "Para llevar")
        frappe.db.set_default("rpos_cfg_QA preset", json.dumps({"default_preset": "Entrega", "tips_enabled": 1}))

        patch.execute()
        patch.execute()

        self.assertEqual(self.defaults(), ["Para llevar"])
        self.assertEqual(json.loads(frappe.db.get_default("rpos_cfg_QA preset")), {"tips_enabled": 1})
