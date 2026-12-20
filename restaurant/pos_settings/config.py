"""Restaurant configuration of each till, stored only on its native POS Profile."""

import frappe
from frappe import _
from frappe.model import no_value_fields
from frappe.utils import cint, cstr, flt

from restaurant.pos_context import _get_assigned_user_branch, _require_pos_user
from restaurant.pos_settings.stations import get_default_preset
from restaurant.utils import validate_image_upload


# Checkboxes of the POS Profile (field "restaurant_<key>") and their value before a till is chosen.
PROFILE_CHECKS = {
    "enable_self_order": 0,
    "auto_validate_orders": 1,
    "tips_enabled": 1,
    "show_category_images": 1,
    "group_by_category": 0,
    "large_scrollbars": 0,
    "share_open_orders": 1,
    "allow_category_search": 1,
    "allow_line_discount": 1,
    "allow_global_discount": 1,
    "enable_promotions_coupons": 0,
    "enable_gift_cards": 0,
    "enable_loyalty_program": 0,
    "allow_whatsapp_invoice": 0,
    "allow_email_invoice": 1,
    "enable_self_invoicing": 0,
    "idle_wallpaper_enabled": 1,
    "idle_wallpaper_show_clock": 1,
    "display_show_menu": 1,
}

ALL_CHANNELS = "Ambos canales"
MOBILE_CHANNEL = "Autopedido por celular"
KIOSK_CHANNEL = "Autopedido por kiosco"
PRICE_WITH_TAX = "Precio con impuesto incluido"
DEFAULT_BACKGROUND = "/assets/restaurant/images/background-light.svg"
DEFAULT_IDLE_MINUTES = 2.0
DEFAULT_DISPLAY_SECONDS = 8
DISPLAY_IMAGES = ("display_image_1", "display_image_2", "display_image_3")

# Native fields a restaurant supervisor may change besides the "restaurant_" ones; the rest is accounting or fiscal.
SUPERVISOR_FIELDS = {"hide_images", "disable_rounded_total", "payments", "item_groups"}
PROFILE_ADMIN_ROLES = {"System Manager", "Accounts Manager"}


def _get_allowed_item_groups(profile):
    """Item Groups the till may sell; [] means all of them, like the root group."""
    groups = [row.item_group for row in (profile.item_groups or []) if row.item_group]
    if groups and frappe.db.exists("Item Group", {"name": ["in", groups], "parent_item_group": ["in", ["", None]]}):
        return []
    return groups


def _get_effective_rpos_config(pos_profile=None):
    """Configuration of one till, read from its POS Profile; safe defaults when there is no till."""
    profile = None
    if pos_profile and frappe.db.exists("POS Profile", pos_profile):
        profile = frappe.get_cached_doc("POS Profile", pos_profile)

    def saved(key):
        return profile.get(f"restaurant_{key}") if profile else None

    cfg = {"pos_profile": pos_profile or ""}
    for key, default in PROFILE_CHECKS.items():
        value = saved(key)
        cfg[key] = default if value is None else cint(value)

    channels = saved("self_order_channels") or ALL_CHANNELS
    groups = _get_allowed_item_groups(profile) if profile else []
    cfg.update({
        "self_order_channels": channels,
        "enable_mobile_self_order": int(bool(cfg["enable_self_order"]) and channels != KIOSK_CHANNEL),
        "enable_kiosk_self_order": int(bool(cfg["enable_self_order"]) and channels != MOBILE_CHANNEL),
        "default_preset": get_default_preset(saved("default_preset")),
        "price_display_mode": saved("price_display_mode") or PRICE_WITH_TAX,
        "enabled_payments": [row.mode_of_payment for row in profile.payments if row.mode_of_payment] if profile else [],
        "enable_rounded_total": int(not cint(profile.disable_rounded_total)) if profile else 0,
        "show_product_images": int(not cint(profile.hide_images)) if profile else 1,
        "restrict_categories": int(bool(groups)),
        "allowed_categories": groups,
        "idle_wallpaper_timeout": max(5, int(round(flt(saved("idle_wallpaper_minutes") or DEFAULT_IDLE_MINUTES) * 60))),
        "idle_wallpaper_background_url": saved("idle_wallpaper_background") or DEFAULT_BACKGROUND,
        "idle_wallpaper_logo_url": saved("idle_wallpaper_logo") or "",
        "display_images": [saved(key) for key in DISPLAY_IMAGES if saved(key)],
        "display_seconds": max(3, cint(saved("display_seconds")) or DEFAULT_DISPLAY_SECONDS),
    })
    return cfg


def get_idle_settings(cfg):
    """Screen saver of one till, in the shape the POS screen reads."""
    return {
        "enabled": cfg["idle_wallpaper_enabled"],
        "timeout_seconds": cfg["idle_wallpaper_timeout"],
        "background_url": cfg["idle_wallpaper_background_url"],
        "logo_url": cfg["idle_wallpaper_logo_url"],
        "show_clock": cfg["idle_wallpaper_show_clock"],
    }


def get_customer_display_settings(cfg):
    """Advertising of the customer display of one till, in the shape the POS screen reads."""
    return {
        "images": cfg["display_images"],
        "seconds": cfg["display_seconds"],
        "show_menu": cfg["display_show_menu"],
    }


def _comparable(doc, df):
    """Value of one field in a form that ignores how the browser sent it (text, number or empty)."""
    value = doc.get(df.fieldname)
    if df.fieldtype in frappe.model.table_fields:
        columns = [col for col in frappe.get_meta(df.options).fields if col.fieldtype not in no_value_fields]
        return [[_comparable(row, col) for col in columns] for row in (value or [])]
    if df.fieldtype in ("Check", "Int", "Float", "Currency", "Percent"):
        return flt(value)
    return cstr(value)


def validate_profile_editor(doc, method=None):
    """POS Profile hook: supervisors stay in their branch, and need Accounts Manager for fiscal and accounting data."""
    roles = set(frappe.get_roles())
    if doc.flags.ignore_permissions or "System Manager" in roles:
        return
    before = doc.get_doc_before_save()
    if "Restaurant Manager" in roles:
        branch = _get_assigned_user_branch()
        if branch and any(till.get("branch") and till.branch != branch for till in (before, doc) if till):
            frappe.throw(_("No puedes cambiar la configuración de una caja de otra sucursal."), frappe.PermissionError)
    if PROFILE_ADMIN_ROLES & roles:
        return
    if not before:
        frappe.throw(_("Solo Contabilidad o un administrador puede crear un Perfil de POS."), frappe.PermissionError)
    for df in doc.meta.fields:
        if df.fieldtype in no_value_fields and df.fieldtype not in frappe.model.table_fields:
            continue
        if df.fieldname in SUPERVISOR_FIELDS or (
            df.fieldname.startswith("restaurant_") and df.fieldname != "restaurant_tip_account"
        ):
            continue
        if df.fieldtype == "Password" and doc.is_dummy_password(doc.get(df.fieldname) or ""):
            continue
        if _comparable(doc, df) != _comparable(before, df):
            frappe.throw(
                _("Solo Contabilidad o un administrador puede cambiar «{0}» en el Perfil de POS.").format(_(df.label)),
                frappe.PermissionError,
            )


def prevent_supervisor_profile_deletion(doc, method=None):
    """POS Profile hook: supervisors disable a till instead of deleting it, so its history stays."""
    roles = set(frappe.get_roles())
    if doc.flags.ignore_permissions or "System Manager" in roles or "Restaurant Manager" not in roles:
        return
    frappe.throw(
        _("No se puede borrar una caja. Marca «Deshabilitado» en el Perfil de POS para dejar de usarla y conservar su historial."),
        frappe.PermissionError,
    )


def validate_profile_images(doc, method=None):
    """POS Profile hook: the screen saver needs a usable time, and every uploaded image must be a real one."""
    if not doc.meta.has_field("restaurant_idle_wallpaper_minutes"):
        return
    if flt(doc.restaurant_idle_wallpaper_minutes) < 0.1:
        doc.restaurant_idle_wallpaper_minutes = DEFAULT_IDLE_MINUTES
    for key in ("idle_wallpaper_background", "idle_wallpaper_logo", *DISPLAY_IMAGES):
        fieldname = f"restaurant_{key}"
        # Only a changed image is checked, so an old one never blocks saving the till.
        if doc.get(fieldname) and (doc.is_new() or doc.has_value_changed(fieldname)):
            validate_image_upload(doc.get(fieldname))


@frappe.whitelist()
def get_self_order_config(pos_profile=None):
    """Return active self-order channels and status for mobile/kiosk clients."""
    _require_pos_user()
    cfg = _get_effective_rpos_config(pos_profile)
    return {
        "enabled": bool(cfg["enable_self_order"]),
        "channels": cfg["self_order_channels"],
        "mobile_enabled": bool(cfg["enable_mobile_self_order"]),
        "kiosk_enabled": bool(cfg["enable_kiosk_self_order"]),
        "default_preset": cfg["default_preset"],
    }
