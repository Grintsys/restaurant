from datetime import timedelta

from frappe import _
from frappe.utils import getdate

from restaurant.restaurant.report.sales import get_submitted_sales, sales_columns, sales_row, total_sales_by


def execute(filters=None):
    invoices, currency = get_submitted_sales(filters, ["posting_date", "base_grand_total"])
    columns = sales_columns({"fieldname": "date", "label": _("Fecha"), "fieldtype": "Date", "width": 145})
    rows = _get_sales_by_day(invoices, currency, filters)
    return columns, rows, _("Incluye facturas confirmadas de venta agrupadas por fecha de facturación.")


def _get_sales_by_day(invoices, currency, filters):
    if not invoices:
        return []
    by_day = total_sales_by(invoices, lambda invoice: getdate(invoice.posting_date))
    from_date, to_date = getdate(filters["from_date"]), getdate(filters["to_date"])
    return [
        sales_row(by_day.get(day, {}), currency, date=day)
        for day in (from_date + timedelta(days=offset) for offset in range((to_date - from_date).days + 1))
    ]
