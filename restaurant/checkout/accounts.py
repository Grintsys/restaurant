"""Accounts and SAR fiscal data resolved from native configuration."""

import frappe
from frappe import _
from frappe.utils import cint, cstr

from restaurant.pos_context import _get_default_company


def _get_active_sar_authorizations(prefix, company=None):
    """Query active Sales Invoice CAI authorizations from leaf_fiscal (primary) or legacy CAI."""
    if frappe.db.exists("DocType", "Fiscal Authorization") and frappe.db.table_exists("Fiscal Authorization"):
        filters = {
            "docstatus": 1,
            "status": "Active",
            "regime_type": "CAI",
            "document_type": "Sales Invoice",
            "naming_series": prefix,
        }
        if company:
            filters["company"] = company
        rows = frappe.get_all(
            "Fiscal Authorization",
            filters=filters,
            fields=["cai_code as cai", "issue_deadline", "initial_number", "final_number"],
            limit=2,
        )
        if rows:
            return rows

    if frappe.db.exists("DocType", "CAI") and frappe.db.table_exists("CAI"):
        return frappe.get_all(
            "CAI",
            filters={"status": "Active", "prefix": prefix, "select_doc_for_series": "Sales Invoice"},
            fields=["cai", "issue_deadline", "initial_number", "final_number"],
            limit=2,
        )
    return []


def _resolve_sar_fiscal_info(pos_profile=None, company=None):
    """Read the configured series and its active authorization for the POS bootstrap."""
    company = company or _get_default_company()
    profile = frappe.db.get_value("POS Profile", pos_profile, ["company", "prefix"], as_dict=True) if pos_profile else None
    prefix = cstr(profile.prefix).strip() if profile and profile.company == company else ""
    fiscal_info = {
        "cai": "",
        "due_date_cai": "",
        "authorized_range": "",
        "prefix": prefix,
        "company_tax_id": cstr(frappe.db.get_value("Company", company, "tax_id")) if company else "",
    }
    if not prefix:
        return fiscal_info

    authorizations = _get_active_sar_authorizations(prefix, company=company)
    if len(authorizations) == 1:
        authorization = authorizations[0]
        series_key = prefix.rsplit(".", 1)[0]
        fiscal_info.update({
            "cai": cstr(authorization.cai),
            "due_date_cai": cstr(authorization.issue_deadline),
            "authorized_range": f"{series_key}{cint(authorization.initial_number):08d} al {series_key}{cint(authorization.final_number):08d}",
        })
    return fiscal_info


def _resolve_payment_account(mode_of_payment, company):
    """Read the payment account configured for this company's Mode of Payment."""
    account = frappe.db.get_value(
        "Mode of Payment Account",
        {"parent": mode_of_payment, "company": company},
        "default_account",
    )
    if not account:
        frappe.throw(_("Configura la cuenta de pago de {0} para {1}.").format(mode_of_payment, company))
    return account


def _resolve_tip_account(prof_doc):
    """Income account configured on the POS Profile for the suggested service / tip; never guessed."""
    account = cstr(prof_doc.get("restaurant_tip_account")).strip()
    if not account:
        frappe.throw(_(
            "Configura la cuenta de servicio sugerido / propina en el Perfil de Punto de Venta {0} "
            "antes de cobrar una propina."
        ).format(prof_doc.name))
    return account


def validate_pos_profile_tip_account(doc, method=None):
    """POS Profile validate hook: the tip account must be a ledger Income account of the profile company."""
    account = cstr(doc.get("restaurant_tip_account")).strip()
    if not account:
        return
    details = frappe.db.get_value("Account", account, ["company", "root_type", "is_group"], as_dict=True)
    if not details or details.company != doc.company or details.root_type != "Income" or cint(details.is_group):
        frappe.throw(_(
            "La cuenta de servicio sugerido / propina debe ser una cuenta de ingreso de la empresa {0} "
            "y no puede ser una cuenta de grupo."
        ).format(doc.company))
