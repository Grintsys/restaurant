"""Create a Custom Field from its versioned fixture definition.

Patches run before fixtures are installed, so a patch that needs a new field creates it here
from the same definition the fixture will keep in sync afterwards.
"""

import json
import os

import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_field


def ensure_fixture_field(name):
    """Create the Custom Field `name` (e.g. "Item-restaurant_pos_visible") if its column is missing."""
    path = os.path.join(frappe.get_app_path("restaurant", "fixtures"), "custom_field.json")
    with open(path, encoding="utf-8") as fixture:
        field = next(row for row in json.load(fixture) if row["name"] == name)
    if not frappe.db.has_column(field["dt"], field["fieldname"]):
        create_custom_field(
            field["dt"],
            {key: value for key, value in field.items() if key not in ("doctype", "name", "dt", "module")},
        )
