import frappe

from restaurant.restaurant.report.sales_period import get_sales_period


def get_submitted_sales(filters, fields):
    filters, from_date, to_date = get_sales_period(filters)
    if filters.branch:
        fields = [*fields, "restaurant_order.branch as order_branch"]
    invoices = frappe.get_list(
        "Sales Invoice",
        filters={
            "company": filters.company, "docstatus": 1, "is_return": 0,
            "posting_date": ["between", [from_date, to_date]],
            "restaurant_order": ["is", "set"],
        },
        fields=fields,
        limit_page_length=0,
    )
    if filters.branch:
        invoices = [invoice for invoice in invoices if invoice.order_branch == filters.branch]
    return invoices, frappe.get_cached_value("Company", filters.company, "default_currency")
