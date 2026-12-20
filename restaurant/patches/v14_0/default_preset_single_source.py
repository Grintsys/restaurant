"""Keep the default order preset only on Restaurant Order Preset.is_default (idempotent).

Restaurant Settings and the POS settings screen also stored a "default_preset" copy that the POS never
read. If no preset is marked as default, the saved choice is kept by marking it; then the copies are
removed from the saved profile preferences.
"""

import json

import frappe

from restaurant.pos_settings.stations import set_default_preset


def execute():
    if not frappe.db.table_exists("Restaurant Order Preset"):
        return
    if not frappe.db.exists("Restaurant Order Preset", {"is_default": 1, "enabled": 1}):
        saved = frappe.db.get_value("Singles", {"doctype": "Restaurant Settings", "field": "default_preset"}, "value", order_by=None)
        set_default_preset(saved)
    for row in frappe.get_all(
        "DefaultValue", filters={"parent": "__default", "defkey": ["like", "rpos_cfg_%"]}, fields=["defkey", "defvalue"]
    ):
        try:
            preferences = json.loads(row.defvalue or "{}")
        except ValueError:
            continue
        if isinstance(preferences, dict) and "default_preset" in preferences:
            preferences.pop("default_preset")
            frappe.db.set_default(row.defkey, json.dumps(preferences))
