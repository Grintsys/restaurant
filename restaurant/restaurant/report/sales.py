from decimal import Decimal

import frappe
from frappe import _

from restaurant.restaurant.report.sales_period import get_sales_period


INVOICE = "Sales Invoice"
BATCH_SIZE = 500
# The invoice keeps the POS modality; older invoices only have it on their Restaurant Order.
MODALITY_FIELDS = ["restaurant_service_type", "restaurant_order.service_type as order_service_type"]
MODALITIES = ("Comer en el local", "Para llevar", "Entrega")


def restaurant_sales(criteria, fields, branch=None):
    """Restaurant sale invoices (not returns) matching the criteria; with a branch, only those of its orders."""
    if branch:
        fields = [*fields, "restaurant_order.branch as order_branch"]
    invoices = frappe.get_list(
        INVOICE,
        filters={**criteria, "is_return": 0, "restaurant_order": ["is", "set"]},
        fields=fields,
        limit_page_length=0,
    )
    return [invoice for invoice in invoices if not branch or invoice.order_branch == branch]


def get_invoice_returns(company, from_date, to_date, branch=None):
    """Map the restaurant sales of the period, and the credit notes against restaurant sales, to whether they are returns."""
    submitted = {"company": company, "docstatus": 1}
    period = {**submitted, "posting_date": ["between", [from_date, to_date]]}
    sales = [invoice.name for invoice in restaurant_sales(period, ["name"], branch)]
    returns = frappe.get_list(
        INVOICE, filters={**period, "is_return": 1, "return_against": ["is", "set"]},
        fields=["name", "return_against"], limit_page_length=0,
    )

    # A credit note can refer to a sale from a prior period and does not copy restaurant_order.
    original_names = sorted({row.return_against for row in returns} - set(sales))
    eligible_originals = set(sales)
    for offset in range(0, len(original_names), BATCH_SIZE):
        batch = {**submitted, "name": ["in", original_names[offset:offset + BATCH_SIZE]]}
        eligible_originals.update(invoice.name for invoice in restaurant_sales(batch, ["name"], branch))
    invoice_returns = dict.fromkeys(sales, False)
    invoice_returns.update({row.name: True for row in returns if row.return_against in eligible_originals})
    return invoice_returns


def get_submitted_sales(filters, fields):
    filters, from_date, to_date = get_sales_period(filters)
    invoices = restaurant_sales(
        {"company": filters.company, "docstatus": 1, "posting_date": ["between", [from_date, to_date]]},
        fields, filters.branch,
    )
    return invoices, frappe.get_cached_value("Company", filters.company, "default_currency")


def invoice_modality(invoice):
    """POS modality of a sale: Comer en el local, Para llevar or Entrega (None when unknown)."""
    return invoice.restaurant_service_type or invoice.order_service_type or None


def sales_columns(group_column):
    """Columns shared by the reports that total invoices (amounts include ISV)."""
    return [
        group_column,
        {"fieldname": "amount", "label": _("Total cobrado con ISV"), "fieldtype": "Currency", "options": "currency", "width": 170, "total": "sum"},
        {"fieldname": "invoice_count", "label": _("Cuentas cobradas"), "fieldtype": "Int", "width": 150, "total": "sum"},
        {"fieldname": "average_ticket", "label": _("Promedio por cuenta"), "fieldtype": "Currency", "options": "currency", "width": 170,
         "total": "ratio", "total_of": ["amount", "invoice_count"]},
        {"fieldname": "currency", "label": _("Moneda"), "fieldtype": "Link", "options": "Currency", "width": 100, "hidden": 1},
    ]


def total_sales_by(invoices, key):
    """Invoiced amount and number of accounts per group; a key of None skips the invoice."""
    totals = {}
    for invoice in invoices:
        group = key(invoice)
        if group is None:
            continue
        total = totals.setdefault(group, {"amount": Decimal(0), "invoice_count": 0})
        total["amount"] += Decimal(str(invoice.base_grand_total or 0))
        total["invoice_count"] += 1
    return totals


def sales_row(total, currency, **group):
    """Report row for one group; groups without sales keep a zero amount and no average."""
    amount = total.get("amount", Decimal(0))
    count = total.get("invoice_count", 0)
    return {
        **group,
        "amount": float(amount),
        "invoice_count": count,
        "average_ticket": float(amount / count) if count else None,
        "currency": currency,
    }
