"""Move the restaurant configuration to each POS Profile and remove its two old copies (idempotent).

Restaurant Settings (one form for every till) and the rpos_cfg_<till> defaults stored the same options. Each
till keeps exactly the values it was using; then both copies are deleted.
"""

import json
import os

import frappe
from frappe.utils import cint, flt

from restaurant.catalog.taxes import is_tax_template_inclusive, resolve_sales_tax_template
from restaurant.patches.fixture_fields import ensure_fixture_field
from restaurant.pos_settings.config import DEFAULT_IDLE_MINUTES, PRICE_WITH_TAX, PROFILE_CHECKS

OLD_DOCTYPES = ("Restaurant Settings", "Restaurant Settings Payment", "Restaurant Settings Category")


def execute():
    if not frappe.db.exists("DocType", OLD_DOCTYPES[0]):
        return
    path = os.path.join(frappe.get_app_path("restaurant", "fixtures"), "custom_field.json")
    with open(path, encoding="utf-8") as fixture:
        for field in json.load(fixture):
            if field["dt"] == "POS Profile" and field["fieldname"].startswith("restaurant_"):
                _ensure_field(field)
    frappe.clear_cache(doctype="POS Profile")

    settings = dict(frappe.db.sql("SELECT field, value FROM tabSingles WHERE doctype = %s", OLD_DOCTYPES[0]))
    for name in frappe.get_all("POS Profile", pluck="name"):
        profile = frappe.get_doc("POS Profile", name)
        values, groups = get_profile_values(profile, settings, _read_preferences(name))
        frappe.db.set_value("POS Profile", name, values, update_modified=False)
        if groups:
            frappe.db.delete("POS Item Group", {"parent": name, "parenttype": "POS Profile"})
            for idx, group in enumerate(groups, start=1):
                frappe.get_doc({
                    "doctype": "POS Item Group", "parent": name, "parenttype": "POS Profile",
                    "parentfield": "item_groups", "idx": idx, "item_group": group,
                }).db_insert()
        _keep_current_tax_rule(profile)

    for doctype in OLD_DOCTYPES:
        frappe.delete_doc("DocType", doctype, force=True, ignore_missing=True)
        frappe.db.sql_ddl(f"DROP TABLE IF EXISTS `tab{doctype}`")
    frappe.db.delete("Singles", {"doctype": OLD_DOCTYPES[0]})
    for prefix in ("rpos_cfg_", "rpos_idle_wallpaper_"):
        frappe.db.delete("DefaultValue", {"parent": "__default", "defkey": ["like", f"{prefix}%"]})
    frappe.clear_cache()


def _ensure_field(field):
    """Layout fields have no column, so they are checked by their record."""
    if field["fieldtype"] in ("Section Break", "Column Break"):
        return  # The fixture sync that follows the patches creates them.
    ensure_fixture_field(field["name"])


def _read_preferences(profile):
    try:
        preferences = json.loads(frappe.db.get_default(f"rpos_cfg_{profile}") or "{}")
    except ValueError:
        return {}
    return preferences if isinstance(preferences, dict) else {}


def get_profile_values(profile, settings, preferences):
    """The values a till was using: its own preferences over Restaurant Settings over the defaults."""
    def current(key, default):
        for source in (preferences, settings):
            if source.get(key) is not None:
                return source[key]
        return default

    values = {f"restaurant_{key}": cint(current(key, default)) for key, default in PROFILE_CHECKS.items()}
    seconds = flt(preferences.get("idle_wallpaper_timeout"))
    minutes = flt(settings.get("idle_wallpaper_minutes")) or seconds / 60 or DEFAULT_IDLE_MINUTES
    values.update({
        "restaurant_self_order_channels": current("self_order_channels", None) or "Ambos canales",
        "restaurant_price_display_mode": current("price_display_mode", None) or PRICE_WITH_TAX,
        "restaurant_idle_wallpaper_minutes": minutes,
        # The POS read these from the shared form, not from the copy of each till.
        "restaurant_idle_wallpaper_background": settings.get("idle_wallpaper_background") or None,
        "restaurant_idle_wallpaper_logo": settings.get("idle_wallpaper_logo") or None,
        "hide_images": int(bool(cint(profile.hide_images)) or not cint(current("show_product_images", 1))),
        "disable_rounded_total": int(
            bool(cint(profile.disable_rounded_total)) or not cint(current("enable_rounded_total", 0))
        ),
    })
    for key in ("idle_wallpaper_enabled", "idle_wallpaper_show_clock"):
        if settings.get(key) is not None:
            values[f"restaurant_{key}"] = cint(settings[key])
    groups = (preferences.get("allowed_categories") or []) if cint(current("restrict_categories", 0)) else []
    return values, [group for group in groups if frappe.db.exists("Item Group", group)]


def _keep_current_tax_rule(profile):
    """The restaurant followed the tax template; write that rule on the till's native flag so no price changes."""
    if not frappe.db.has_column("POS Profile", "posa_tax_inclusive"):
        return
    if not frappe.db.exists("Restaurant Order", {"pos_profile": profile.name}):
        return
    template = resolve_sales_tax_template(profile.company, pos_profile=profile.name, raise_if_missing=False)
    if template:
        frappe.db.set_value(
            "POS Profile", profile.name, "posa_tax_inclusive", int(is_tax_template_inclusive(template)), update_modified=False,
        )
