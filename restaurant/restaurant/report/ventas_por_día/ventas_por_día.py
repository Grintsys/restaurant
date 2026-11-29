from datetime import timedelta
from decimal import Decimal

from frappe import _
from frappe.utils import getdate

from restaurant.restaurant.report.sales import get_submitted_sales


def execute(filters=None):
    invoices, currency = get_submitted_sales(filters, ["posting_date", "base_grand_total"])
    columns = [
        {"fieldname": "date", "label": _("Fecha"), "fieldtype": "Date", "width": 145},
        {"fieldname": "amount", "label": _("Total vendido"), "fieldtype": "Currency", "options": "currency", "width": 155},
        {"fieldname": "invoice_count", "label": _("Cuentas cobradas"), "fieldtype": "Int", "width": 150},
        {"fieldname": "average_ticket", "label": _("Promedio por cuenta"), "fieldtype": "Currency", "options": "currency", "width": 170},
        {"fieldname": "currency", "label": _("Moneda"), "fieldtype": "Link", "options": "Currency", "width": 100},
    ]
    rows = _get_sales_by_day(invoices, currency, filters)
    return columns, rows, _("Incluye facturas confirmadas de venta agrupadas por fecha de facturación.")


def _get_sales_by_day(invoices, currency, filters):
    if not invoices:
        return []

    by_day = {}
    for invoice in invoices:
        day = getdate(invoice.posting_date)
        total = by_day.setdefault(day, {"amount": Decimal(0), "invoice_count": 0})
        total["amount"] += Decimal(str(invoice.base_grand_total or 0))
        total["invoice_count"] += 1

    from_date, to_date = getdate(filters["from_date"]), getdate(filters["to_date"])
    rows = []
    for offset in range((to_date - from_date).days + 1):
        day = from_date + timedelta(days=offset)
        total = by_day.get(day, {})
        amount = total.get("amount", Decimal(0))
        count = total.get("invoice_count", 0)
        rows.append({
            "date": day, "amount": float(amount), "invoice_count": count,
            "average_ticket": float(amount / count) if count else None,
            "currency": currency,
        })
    return rows
