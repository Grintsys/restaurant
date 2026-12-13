"""The default preparation stages are Spanish, and old English seeds are renamed once."""

import frappe
from frappe.tests.utils import FrappeTestCase

from restaurant.kitchen.kds_setup import DEFAULT_STAGES
from restaurant.patches.v14_0 import translate_default_kds_stages as patch

STAGE = "Restaurant Preparation Stage"


class TestKdsSetup(FrappeTestCase):
    def setUp(self):
        super().setUp()
        frappe.set_user("Administrator")
        frappe.db.savepoint("kds_setup_test")

    def tearDown(self):
        frappe.db.rollback(save_point="kds_setup_test")
        super().tearDown()

    def stage(self, stage_name):
        return frappe.get_doc({"doctype": STAGE, "stage_name": stage_name, "color": "#9CA3AF"}).insert().name

    def test_english_seed_is_renamed_only_when_the_spanish_name_is_free(self):
        spanish = [name for name, _color, _minutes in DEFAULT_STAGES]
        frappe.db.delete(STAGE, {"stage_name": ["in", spanish[:2]]})
        to_cook, ready = self.stage("To cook"), self.stage("Ready")
        completed = self.stage("Completed")
        if not frappe.db.exists(STAGE, {"stage_name": spanish[2]}):
            self.stage(spanish[2])

        patch.execute()
        patch.execute()

        self.assertEqual(frappe.db.get_value(STAGE, to_cook, "stage_name"), spanish[0])
        self.assertEqual(frappe.db.get_value(STAGE, ready, "stage_name"), spanish[1])
        self.assertEqual(frappe.db.get_value(STAGE, completed, "stage_name"), "Completed")
