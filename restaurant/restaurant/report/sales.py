from decimal import Decimal

import frappe
from frappe import _

from restaurant.restaurant.report.sales_period import get_sales_period


INVOICE = "Sales Invoice"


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


def get_submitted_sales(filters, fields):
    filters, from_date, to_date = get_sales_period(filters)
    invoices = restaurant_sales(
        {"company": filters.company, "docstatus": 1, "posting_date": ["between", [from_date, to_date]]},
        fields, filters.branch,
    )
    return invoices, frappe.get_cached_value("Company", filters.company, "default_currency")


def sales_columns(group_column):
    """Columns shared by the reports that total invoices (amounts include ISV)."""
    return [
        group_column,
        {"fieldname": "amount", "label": _("Total cobrado con ISV"), "fieldtype": "Currency", "options": "currency", "width": 170},
        {"fieldname": "invoice_count", "label": _("Cuentas cobradas"), "fieldtype": "Int", "width": 150},
        {"fieldname": "average_ticket", "label": _("Promedio por cuenta"), "fieldtype": "Currency", "options": "currency", "width": 170},
        {"fieldname": "currency", "label": _("Moneda"), "fieldtype": "Link", "options": "Currency", "width": 100},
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
