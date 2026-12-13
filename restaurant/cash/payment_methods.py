"""Which Mode of Payment is physical cash: one rule for the shift closing, the cash count and reports.

The source of truth is native: the cash mode configured on the POS Profile (POS Awesome
posa_cash_mode_of_payment) and the Mode of Payment type "Cash". Names are never guessed.
"""

import frappe
from frappe.utils import cstr


def get_cash_modes_of_payment(mode_names):
    """Names among mode_names whose native Mode of Payment type is Cash."""
    names = sorted({cstr(name).strip() for name in (mode_names or []) if cstr(name).strip()})
    if not names:
        return set()
    return set(frappe.get_all("Mode of Payment", filters={"name": ["in", names], "type": "Cash"}, pluck="name"))


def get_profile_cash_mode(pos_profile):
    """Cash Mode of Payment configured on the POS Profile, or an empty string."""
    if not pos_profile or not frappe.get_meta("POS Profile").has_field("posa_cash_mode_of_payment"):
        return ""
    return cstr(frappe.db.get_value("POS Profile", pos_profile, "posa_cash_mode_of_payment")).strip()


def resolve_cash_mode_of_payment(pos_profile, mode_names):
    """The profile's cash mode when it is in use, else the first mode of native type Cash; None if there is none."""
    available = [cstr(name).strip() for name in (mode_names or []) if cstr(name).strip()]
    configured = get_profile_cash_mode(pos_profile)
    if configured and configured in available:
        return configured
    cash_modes = get_cash_modes_of_payment(available)
    return next((name for name in available if name in cash_modes), configured or None)


def fill_profile_cash_mode(doc, method=None):
    """POS Profile validate hook: fill an empty cash mode with the profile's first payment of native type Cash.

    The POS Awesome shift closing only deducts the change given from this mode; when it is empty it assumes
    a mode named "Cash", so a profile paying with "Efectivo" counted the change as cash in the drawer.
    """
    if not doc.meta.has_field("posa_cash_mode_of_payment") or cstr(doc.get("posa_cash_mode_of_payment")).strip():
        return
    modes = [row.mode_of_payment for row in (doc.get("payments") or []) if row.mode_of_payment]
    cash_modes = get_cash_modes_of_payment(modes)
    doc.posa_cash_mode_of_payment = next((mode for mode in modes if mode in cash_modes), None)
