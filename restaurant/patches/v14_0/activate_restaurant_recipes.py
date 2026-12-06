"""Activate native recipe bundles managed by Restaurant (idempotent).

A managed Product Bundle is active only when its parent Item has restaurant_recipe_enabled = 1
and does not track stock. Direct database writes keep the document history untouched and avoid
re-running validation on bundles of dishes that were already sold.
"""

import frappe
from frappe.utils import cint


def execute():
    if not frappe.db.exists("DocType", "Product Bundle") or not frappe.get_meta("Product Bundle").has_field("restaurant_managed"):
        return
    bundles = frappe.get_all(
        "Product Bundle", filters={"restaurant_managed": 1}, fields=["name", "new_item_code", "disabled"],
    )
    activated = deactivated = 0
    for bundle in bundles:
        item = frappe.db.get_value(
            "Item", bundle.new_item_code, ["restaurant_recipe_enabled", "is_stock_item"], as_dict=True,
        )
        should_be_active = bool(item and cint(item.restaurant_recipe_enabled) and not cint(item.is_stock_item))
        if bool(cint(bundle.disabled)) != should_be_active:
            continue
        frappe.db.set_value("Product Bundle", bundle.name, "disabled", 0 if should_be_active else 1)
        if should_be_active:
            activated += 1
        else:
            deactivated += 1
    frappe.logger("restaurant").info(
        f"activate_restaurant_recipes: processed={len(bundles)} activated={activated} deactivated={deactivated}"
    )
