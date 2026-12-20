"""Native ERPNext tax template and item tax rate resolution."""

import frappe
from frappe import _
from frappe.utils import cint, cstr, flt, nowdate


def _load_item_tax_template_rates(template_names):
    """Read configured rates for the order preview from enabled native Item Tax Templates."""
    if not template_names:
        return {}
    enabled_templates = frappe.get_all(
        "Item Tax Template",
        filters={"name": ["in", list(template_names)], "disabled": 0},
        pluck="name",
    )
    if not enabled_templates:
        return {}
    rates = {}
    for row in frappe.get_all(
        "Item Tax Template Detail",
        filters={"parent": ["in", enabled_templates], "parenttype": "Item Tax Template"},
        fields=["parent", "tax_rate"],
    ):
        rates[row.parent] = rates.get(row.parent, 0.0) + flt(row.tax_rate)
    return rates


def resolve_item_tax_template(item_code, company, tax_category=None, posting_date=None):
    """Resolve an item's native Item Tax Template via ERPNext's get_item_tax_template."""
    from erpnext.stock.get_item_details import get_item_tax_template

    item_doc = frappe.get_cached_doc("Item", item_code)
    for category in ((tax_category, None) if tax_category else (None,)):
        args = frappe._dict(
            company=company,
            doctype="Sales Invoice",
            tax_category=category,
            transaction_date=posting_date or nowdate(),
        )
        out = {}
        get_item_tax_template(args, item_doc, out)
        if out.get("item_tax_template"):
            return out.get("item_tax_template")
    return None


def _get_item_tax_rates(item_codes, company):
    """Resolve each item's rate with ERPNext's lookup: item templates first, then its item groups."""
    templates = {
        item_code: resolve_item_tax_template(item_code, company)
        for item_code in set(item_codes or [])
    }
    rates = _load_item_tax_template_rates({name for name in templates.values() if name})
    return {item_code: rates.get(template) for item_code, template in templates.items()}


def resolve_sales_tax_template(
    company,
    pos_profile=None,
    customer=None,
    tax_category=None,
    posting_date=None,
    raise_if_missing=True,
):
    """Resolve a native Sales Taxes and Charges Template using ERPNext's standard hierarchy:
    1. Exonerado category template (when tax_category is Exonerado)
    2. Tax Rule (via erpnext.accounts.party.set_taxes)
    3. POS Profile taxes_and_charges
    4. Company default Sales Taxes and Charges Template
    """
    if not company:
        return None

    normalized_category = cstr(tax_category or "").strip()
    if normalized_category.upper() == "EXONERADO":
        exo = frappe.db.get_value(
            "Sales Taxes and Charges Template",
            {"company": company, "tax_category": "Exonerado", "disabled": 0},
            "name",
        )
        if exo:
            return exo
        if raise_if_missing:
            frappe.throw(_("Configura una plantilla nativa Exonerado para {0}.").format(company))
        return None

    # 1. POS Profile native template (matches ERPNext SalesInvoice.set_pos_fields)
    if pos_profile:
        prof_template = frappe.db.get_value("POS Profile", pos_profile, "taxes_and_charges")
        if prof_template and frappe.db.get_value(
            "Sales Taxes and Charges Template",
            {"name": prof_template, "company": company, "disabled": 0},
            "name",
        ):
            return prof_template

    # 2. Native Tax Rule
    if customer:
        try:
            from erpnext.accounts.party import set_taxes

            rule_template = set_taxes(
                customer,
                "Customer",
                posting_date or nowdate(),
                company,
                tax_category=normalized_category or None,
            )
            if rule_template and frappe.db.get_value(
                "Sales Taxes and Charges Template",
                {"name": rule_template, "company": company, "disabled": 0},
                "name",
            ):
                return rule_template
        except Exception:
            frappe.log_error("Restaurant: tax rule lookup failed")

    # 3. Company default native template
    default_template = frappe.db.get_value(
        "Sales Taxes and Charges Template",
        {"company": company, "is_default": 1, "disabled": 0},
        "name",
    )
    if default_template:
        return default_template

    # 4. Any enabled non-exonerated company template
    fallback = frappe.db.get_value(
        "Sales Taxes and Charges Template",
        {"company": company, "disabled": 0, "tax_category": ["!=", "Exonerado"]},
        "name",
    )
    if fallback:
        return fallback

    if raise_if_missing:
        frappe.throw(
            _("Configura una plantilla nativa de impuestos de ventas en el Perfil de POS o para la empresa {0}.").format(
                company
            )
        )
    return None


def is_tax_template_inclusive(template_name):
    """Return True if any tax row in the native Sales Taxes and Charges Template is included in print rate."""
    if not template_name:
        return False
    rows = frappe.get_all(
        "Sales Taxes and Charges",
        filters={
            "parent": template_name,
            "parenttype": "Sales Taxes and Charges Template",
        },
        fields=["included_in_print_rate"],
    )
    return any(cint(row.included_in_print_rate) for row in rows)


def are_prices_tax_inclusive(pos_profile, template_name):
    """Whether menu prices already include tax: the till's native "Tax Inclusive" flag; without a till, its template."""
    if pos_profile and frappe.get_meta("POS Profile").has_field("posa_tax_inclusive"):
        flag = frappe.db.get_value("POS Profile", pos_profile, "posa_tax_inclusive")
        if flag is not None:
            return bool(cint(flag))
    return is_tax_template_inclusive(template_name)


def set_tax_inclusion(taxes, inclusive):
    """Apply the till's choice to percentage taxes; ERPNext calculates them and never includes fixed amounts."""
    for tax in taxes:
        if tax.get("charge_type") != "Actual":
            tax["included_in_print_rate"] = int(inclusive)
    return taxes
