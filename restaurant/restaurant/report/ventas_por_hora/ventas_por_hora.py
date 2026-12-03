from frappe import _
from frappe.utils import get_time

from restaurant.restaurant.report.sales import get_submitted_sales, sales_columns, sales_row, total_sales_by


def execute(filters=None):
    invoices, currency = get_submitted_sales(filters, ["posting_time", "base_grand_total"])
    rows = _get_sales_by_hour(invoices, currency)
    columns = sales_columns({"fieldname": "period", "label": _("Hora"), "fieldtype": "Data", "width": 145})
    return columns, rows, _("Incluye facturas confirmadas de venta por su hora de facturación.")


def _get_sales_by_hour(invoices, currency):
    by_hour = total_sales_by(
        invoices, lambda invoice: None if invoice.get("posting_time") in (None, "") else get_time(invoice.posting_time).hour,
    )
    if not by_hour:
        return []
    return [
        sales_row(by_hour.get(hour, {}), currency, period=f"{hour:02d}:00–{(hour + 1) % 24:02d}:00")
        for hour in range(min(by_hour), max(by_hour) + 1)
    ]
