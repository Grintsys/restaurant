from datetime import timedelta

import frappe
from frappe import _
from frappe.utils import getdate

from restaurant.restaurant.report.sales import (
    MODALITIES, MODALITY_FIELDS, get_submitted_sales, invoice_modality, sales_columns, sales_row, total_sales_by,
)


def execute(filters=None):
    service_type = (filters or {}).get("service_type")
    if service_type and service_type not in MODALITIES:
        frappe.throw(_("Selecciona una modalidad válida."))
    fields = ["posting_date", "base_grand_total", *(MODALITY_FIELDS if service_type else [])]
    invoices, currency = get_submitted_sales(filters, fields)
    if service_type:
        invoices = [invoice for invoice in invoices if invoice_modality(invoice) == service_type]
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
