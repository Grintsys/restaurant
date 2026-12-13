"""Rename the preparation stages and screen seeded in English to their Spanish names (idempotent).

kds_setup.ensure_default_display used to create "To cook", "Ready", "Completed" and "Kitchen Display".
Only those exact names change, and only when the Spanish name is not already taken; the stages keep
their identity, so screens and orders that use them are not affected.
"""

import frappe

from restaurant.kitchen.kds_setup import DEFAULT_DISPLAY_NAME, DEFAULT_STAGES

STAGE = "Restaurant Preparation Stage"
DISPLAY = "Restaurant Preparation Display"
OLD_STAGE_NAMES = ("To cook", "Ready", "Completed")


def execute():
    if frappe.db.table_exists(STAGE):
        for old, (new, _color, _minutes) in zip(OLD_STAGE_NAMES, DEFAULT_STAGES):
            if frappe.db.exists(STAGE, {"stage_name": new}):
                continue
            for name in frappe.get_all(STAGE, filters={"stage_name": old}, pluck="name"):
                frappe.db.set_value(STAGE, name, "stage_name", new, update_modified=False)
                break
    if frappe.db.table_exists(DISPLAY) and not frappe.db.exists(DISPLAY, {"display_name": DEFAULT_DISPLAY_NAME}):
        for name in frappe.get_all(DISPLAY, filters={"display_name": "Kitchen Display"}, pluck="name", limit=1):
            frappe.db.set_value(DISPLAY, name, "display_name", DEFAULT_DISPLAY_NAME, update_modified=False)
