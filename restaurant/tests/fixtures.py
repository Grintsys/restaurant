"""Shared, idempotent baseline data so the Restaurant suite runs on a clean test site.

The suite was written against the `development` site and relied on records that only
exist there (a customer, a POS Profile with a SAR test series, a bank payment method and
preparation stages). This module creates ONLY what is missing and never edits existing
records, so on `development` it is a no-op.

It runs once per process and commits only when it created something, because test
classes roll back their own transactions.
"""

import frappe
from frappe.utils import add_days, flt, nowdate

from restaurant.kitchen.kds_setup import DEFAULT_STAGES

QA_CUSTOMER = "Consumidor Final"
QA_POS_PROFILE = "QA Restaurante"
QA_CASH_MOP = "Efectivo"
QA_BANK_MOP = "Transferencia bancaria"
QA_BANK_ACCOUNT_NAME = "Banco QA Restaurante"
QA_SAR_PREFIX = "000-099-01-.########"
QA_CAI = "QA-RESTAURANTE-BASELINE"
QA_STAGES = DEFAULT_STAGES

_ensured = False


QA_BRANCH = "Sucursal QA Restaurante"


def ensure_restaurant_test_baseline():
    """Create the minimum baseline required by the Restaurant tests, only if missing."""
    global _ensured
    if _ensured:
        return
    original_user = frappe.session.user
    frappe.set_user("Administrator")
    created = []
    try:
        company = _get_company()
        if company:
            created += _ensure_customer()
            created += _ensure_cash_mode(company)
            created += _ensure_bank_mode(company)
            created += _ensure_pos_profile(company)
            created += _ensure_cai()
        created += _ensure_stages()
        if created:
            frappe.db.commit()
    finally:
        frappe.set_user(original_user)
    _ensured = True


def _get_company():
    company = frappe.defaults.get_global_default("company")
    if company and frappe.db.exists("Company", company):
        return company
    return frappe.db.get_value("Company", {}, "name")


def _leaf(doctype, **filters):
    return frappe.db.get_value(doctype, {"is_group": 0, **filters}, "name")


def _ensure_customer():
    if frappe.db.get_value("Customer", {"disabled": 0}, "name"):
        return []
    frappe.get_doc({
        "doctype": "Customer",
        "customer_name": QA_CUSTOMER,
        "customer_type": "Individual",
        "customer_group": _leaf("Customer Group") or "Individual",
        "territory": _leaf("Territory") or "All Territories",
    }).insert(ignore_permissions=True)
    return ["Customer"]


def _ensure_mode_account(mode, company, account):
    doc = frappe.get_doc("Mode of Payment", mode)
    if any(row.company == company for row in doc.accounts):
        return []
    doc.append("accounts", {"company": company, "default_account": account})
    doc.save(ignore_permissions=True)
    return ["Mode of Payment Account"]


def _ensure_cash_mode(company):
    created = []
    if not frappe.db.exists("Mode of Payment", QA_CASH_MOP):
        frappe.get_doc({
            "doctype": "Mode of Payment", "mode_of_payment": QA_CASH_MOP, "type": "Cash", "enabled": 1,
        }).insert(ignore_permissions=True)
        created.append("Mode of Payment")
    cash_account = frappe.get_cached_value("Company", company, "default_cash_account") or _leaf(
        "Account", company=company, account_type="Cash"
    )
    if cash_account:
        created += _ensure_mode_account(QA_CASH_MOP, company, cash_account)
    return created


def _ensure_bank_mode(company):
    # Skip when any Bank-type payment method already has an account for this company.
    for row in frappe.get_all(
        "Mode of Payment Account",
        filters={"company": company, "default_account": ["is", "set"]},
        fields=["parent"],
    ):
        if frappe.db.get_value("Mode of Payment", row.parent, "type") == "Bank":
            return []
    created = []
    bank_account = _leaf("Account", company=company, account_type="Bank")
    if not bank_account:
        parent = frappe.db.get_value(
            "Account", {"company": company, "is_group": 1, "account_type": "Bank"}, "name"
        ) or frappe.db.get_value("Account", {"company": company, "is_group": 1, "root_type": "Asset"}, "name")
        bank_account = frappe.get_doc({
            "doctype": "Account",
            "account_name": QA_BANK_ACCOUNT_NAME,
            "company": company,
            "parent_account": parent,
            "account_type": "Bank",
            "is_group": 0,
        }).insert(ignore_permissions=True).name
        created.append("Account")
    if not frappe.db.exists("Mode of Payment", QA_BANK_MOP):
        frappe.get_doc({
            "doctype": "Mode of Payment", "mode_of_payment": QA_BANK_MOP, "type": "Bank", "enabled": 1,
        }).insert(ignore_permissions=True)
        created.append("Mode of Payment")
    created += _ensure_mode_account(QA_BANK_MOP, company, bank_account)
    return created


def _ensure_pos_profile(company):
    if frappe.db.get_value("POS Profile", {"disabled": 0, "company": company}, "name"):
        return []
    values = frappe.get_cached_value(
        "Company", company, ["default_currency", "write_off_account", "cost_center"], as_dict=True
    )
    profile = frappe.get_doc({
        "doctype": "POS Profile",
        "name": QA_POS_PROFILE,
        "company": company,
        "currency": values.default_currency,
        "warehouse": _leaf("Warehouse", company=company),
        "customer": frappe.db.get_value("Customer", {"disabled": 0}, "name"),
        "selling_price_list": frappe.db.get_value("Price List", {"selling": 1, "enabled": 1}, "name"),
        "select_doc_for_series": "Sales Invoice",
        "prefix": QA_SAR_PREFIX,
        "write_off_account": values.write_off_account,
        "write_off_cost_center": values.cost_center,
        "cost_center": values.cost_center,
        "write_off_limit": 1,
        "disable_rounded_total": 1,
        "payments": [{"mode_of_payment": QA_CASH_MOP, "default": 1}],
        "restaurant_tip_account": get_test_tip_account(company),
    })
    profile.insert(ignore_permissions=True, set_name=QA_POS_PROFILE)
    return ["POS Profile"]


def assign_test_branch(user):
    """Give a staff user the branch that the POS requires, without touching any till."""
    if not frappe.db.exists("Branch", QA_BRANCH):
        frappe.get_doc({"doctype": "Branch", "branch": QA_BRANCH}).insert(ignore_permissions=True)
    frappe.defaults.set_user_default("branch", QA_BRANCH, user)


def get_test_tip_account(company):
    """Income ledger account for test tips: the company default income account."""
    return frappe.get_cached_value("Company", company, "default_income_account")


def ensure_cai_for_prefix(
    prefix,
    label=QA_CAI,
    initial_number="00000001",
    final_number="09999999",
    days_valid=3650,
    company=None,
):
    """Create an active SAR CAI authorization for a Sales Invoice series if none exists."""
    if frappe.db.exists("DocType", "Fiscal Authorization") and frappe.db.table_exists("Fiscal Authorization"):
        company = company or frappe.defaults.get_global_default("company") or frappe.db.get_value("Company", {}, "name")
        if frappe.db.exists(
            "Fiscal Authorization",
            {"naming_series": prefix, "document_type": "Sales Invoice", "status": "Active", "docstatus": 1},
        ):
            return []
        auth_name = f"QA-{prefix.rstrip('.#')}-{label[-6:]}"
        doc = frappe.get_doc({
            "doctype": "Fiscal Authorization",
            "authorization_name": auth_name,
            "company": company,
            "regime_type": "CAI",
            "cai_code": label,
            "declaration_number": label,
            "document_type": "Sales Invoice",
            "naming_series": prefix,
            "initial_number": int(initial_number),
            "final_number": int(final_number),
            "reception_date": add_days(nowdate(), -1),
            "issue_deadline": add_days(nowdate(), days_valid),
        })
        doc.insert(ignore_permissions=True)
        doc.submit()
        if doc.status != "Active":
            doc.db_set("status", "Active")
        return ["Fiscal Authorization"]

    if not (frappe.db.exists("DocType", "CAI") and frappe.db.table_exists("CAI")):
        return []
    if frappe.db.exists("CAI", {"prefix": prefix, "status": "Active"}):
        return []
    doc = frappe.get_doc({
        "doctype": "CAI",
        "name_cai": label,
        "no_declaration": label,
        "cai": label,
        "initial_number": initial_number,
        "final_number": final_number,
        "reception_date": add_days(nowdate(), -1),
        "issue_deadline": add_days(nowdate(), days_valid),
        "select_doc_for_series": "Sales Invoice",
        "prefix": prefix,
        "expired_days": "1",
        "expired_amount": 1,
    }).insert(ignore_permissions=True)
    if getattr(doc, "status", None) and doc.status != "Active":
        doc.db_set("status", "Active")
    return ["CAI"]


def _ensure_cai():
    if not frappe.db.exists("POS Profile", QA_POS_PROFILE):
        return []
    if frappe.db.exists("DocType", "Fiscal Authorization") and frappe.db.table_exists("Fiscal Authorization"):
        if frappe.db.exists("Fiscal Authorization", {"naming_series": QA_SAR_PREFIX, "docstatus": 1}):
            return []
        return ensure_cai_for_prefix(QA_SAR_PREFIX, label=QA_CAI)
    if frappe.db.exists("DocType", "CAI") and frappe.db.table_exists("CAI"):
        if frappe.db.exists("CAI", {"prefix": QA_SAR_PREFIX}):
            return []
        return ensure_cai_for_prefix(QA_SAR_PREFIX, label=QA_CAI)
    return []


def _ensure_stages():
    if frappe.db.count("Restaurant Preparation Stage") >= len(QA_STAGES):
        return []
    existing = set(frappe.get_all("Restaurant Preparation Stage", pluck="stage_name"))
    created = []
    for stage_name, color, minutes in QA_STAGES:
        if stage_name in existing:
            continue
        frappe.get_doc({
            "doctype": "Restaurant Preparation Stage",
            "stage_name": stage_name,
            "color": color,
            "alert_minutes": minutes,
        }).insert(ignore_permissions=True)
        created.append("Restaurant Preparation Stage")
    return created


def make_preparation_stage(stage_name, color="#9CA3AF", alert_minutes=0):
    """Create a kitchen stage through its native document, as the Desk form does."""
    return frappe.get_doc({
        "doctype": "Restaurant Preparation Stage",
        "stage_name": stage_name,
        "color": color,
        "alert_minutes": alert_minutes,
    }).insert().name


def get_test_tax_account(company, rate=15):
    """Find an existing liability tax account for tests without mutating production masters."""
    rate = int(flt(rate))
    for account_name in (f"Débito Fiscal ISV {rate}%", f"ISV {rate}%", "Débito Fiscal ISV 15%"):
        name = frappe.db.get_value(
            "Account",
            {"company": company, "account_name": account_name, "root_type": "Liability", "is_group": 0, "disabled": 0},
            "name",
        )
        if name:
            return name
    name = frappe.db.get_value(
        "Account",
        {"company": company, "account_type": "Tax", "root_type": "Liability", "is_group": 0, "disabled": 0},
        "name",
    )
    if name:
        return name
    return frappe.db.get_value(
        "Account",
        {"company": company, "root_type": "Liability", "is_group": 0, "disabled": 0},
        "name",
    )


def get_test_item_tax_template(company, rate=15):
    """Resolve or create an isolated test Item Tax Template aligned with get_test_sales_tax_template."""
    rate = flt(rate)
    acc15 = get_test_tax_account(company, 15)
    acc18 = get_test_tax_account(company, 18)
    if not acc15:
        frappe.throw(f"No Liability tax account found for company {company}")
    accounts = {15: acc15}
    if acc18 and acc18 != acc15:
        accounts[18] = acc18
    expected = {acc: (rate if r == rate else 0.0) for r, acc in accounts.items()}
    if rate not in accounts and rate > 0:
        expected = {acc15: rate}

    existing = frappe.get_all(
        "Item Tax Template",
        filters={"company": company, "disabled": 0},
        pluck="name",
    )
    for tpl_name in existing:
        rows = frappe.get_all(
            "Item Tax Template Detail",
            filters={"parent": tpl_name, "parenttype": "Item Tax Template"},
            fields=["tax_type", "tax_rate"],
        )
        if rows and {r.tax_type: flt(r.tax_rate) for r in rows} == expected:
            return tpl_name

    title = "_Test QA EXENTO" if rate == 0 else f"_Test QA ISV {int(rate)}%"
    existing_qa = frappe.db.get_value("Item Tax Template", {"company": company, "title": title}, "name")
    if existing_qa:
        return existing_qa
    taxes = [{"tax_type": acc, "tax_rate": val} for acc, val in expected.items()]
    return frappe.get_doc({
        "doctype": "Item Tax Template",
        "title": title,
        "company": company,
        "taxes": taxes,
    }).insert(ignore_permissions=True).name


def get_test_sales_tax_template(company, included_in_print_rate=0, include_18=False):
    """Create or return an isolated test Sales Taxes and Charges Template for test assertions."""
    acc15 = get_test_tax_account(company, 15)
    acc18 = get_test_tax_account(company, 18) if include_18 else None
    suffix = ("Incl" if included_in_print_rate else "Neto") + (" Dual" if include_18 else "")
    title = f"_Test QA ISV {suffix}"
    existing = frappe.db.get_value("Sales Taxes and Charges Template", {"company": company, "title": title}, "name")
    if existing:
        return existing
    tax_rows = [
        {
            "charge_type": "On Net Total",
            "account_head": acc15,
            "description": "ISV 15%",
            "rate": 15,
            "included_in_print_rate": int(bool(included_in_print_rate)),
        },
    ]
    if acc18 and acc18 != acc15:
        tax_rows.append({
            "charge_type": "On Net Total",
            "account_head": acc18,
            "description": "ISV 18%",
            "rate": 18,
            "included_in_print_rate": int(bool(included_in_print_rate)),
        })
    return frappe.get_doc({
        "doctype": "Sales Taxes and Charges Template",
        "title": title,
        "company": company,
        "is_default": 0,
        "taxes": tax_rows,
    }).insert(ignore_permissions=True).name


def set_till_taxes(profile, template, inclusive):
    """Point a till to a tax template and to the matching native "Tax Inclusive" flag."""
    frappe.db.set_value("POS Profile", profile, {"taxes_and_charges": template, "posa_tax_inclusive": int(inclusive)})


def item_tax_rows(rate=15):
    """Item Tax rows that give a test item an explicit native template for every company."""
    rows = []
    for company in frappe.get_all("Company", pluck="name"):
        try:
            rows.append({"item_tax_template": get_test_item_tax_template(company, rate)})
        except frappe.ValidationError:
            frappe.clear_messages()
    return rows


def ensure_item_tax(item_code, rate=15):
    """Attach a template to a reused test item only when neither it nor its group provides one."""
    from restaurant.catalog.taxes import _get_item_tax_rates

    companies = frappe.get_all("Company", pluck="name")
    if all(_get_item_tax_rates([item_code], company).get(item_code) is not None for company in companies):
        return
    item = frappe.get_doc("Item", item_code)
    current = {row.item_tax_template for row in item.taxes}
    for row in item_tax_rows(rate):
        if row["item_tax_template"] not in current:
            item.append("taxes", row)
    item.save(ignore_permissions=True)


def make_test_item():
    """Create a sellable, non-stock Item with ISV, so a test never depends on the site's own catalog."""
    ensure_restaurant_test_baseline()
    return frappe.get_doc({
        "doctype": "Item",
        "item_code": f"QA-LINK-{frappe.generate_hash(length=8)}",
        "item_name": "Producto de enlace de prueba",
        "item_group": _leaf("Item Group"),
        "stock_uom": frappe.db.get_value("UOM", {}, "name"),
        "is_stock_item": 0,
        "is_sales_item": 1,
        "taxes": item_tax_rows(),
    }).insert(ignore_permissions=True).name


def existing_invoice_name():
    """Return a Sales Invoice to use as a link target, creating a draft on a clean test site."""
    name = frappe.db.get_value("Sales Invoice", {}, "name")
    if name:
        return name
    item = make_test_item()
    company = _get_company()
    return frappe.get_doc({
        "doctype": "Sales Invoice",
        "company": company,
        "customer": frappe.db.get_value("Customer", {"disabled": 0}, "name"),
        "naming_series": QA_SAR_PREFIX,
        "items": [{"item_code": item, "qty": 1, "rate": 1}],
    }).insert(ignore_permissions=True).name
