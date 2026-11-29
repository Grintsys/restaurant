from decimal import Decimal

from frappe import _
from frappe.utils import get_time

from restaurant.restaurant.report.sales import get_submitted_sales


def execute(filters=None):
    invoices, currency = get_submitted_sales(filters, ["posting_time", "base_grand_total"])
    rows = _get_sales_by_hour(invoices, currency)
    columns = [
        {"fieldname": "period", "label": _("Hora"), "fieldtype": "Data", "width": 145},
        {"fieldname": "amount", "label": _("Total vendido"), "fieldtype": "Currency", "options": "currency", "width": 155},
        {"fieldname": "invoice_count", "label": _("Cuentas cobradas"), "fieldtype": "Int", "width": 150},
        {"fieldname": "average_ticket", "label": _("Promedio por cuenta"), "fieldtype": "Currency", "options": "currency", "width": 170},
        {"fieldname": "currency", "label": _("Moneda"), "fieldtype": "Link", "options": "Currency", "width": 100},
    ]
    return columns, rows, _("Incluye facturas confirmadas de venta por su hora de facturación.")


def _get_sales_by_hour(invoices, currency):
    by_hour = {}
    for invoice in invoices:
        if invoice.get("posting_time") in (None, ""):
            continue
        hour = get_time(invoice.posting_time).hour
        total = by_hour.setdefault(hour, {"amount": Decimal(0), "invoice_count": 0})
        total["amount"] += Decimal(str(invoice.base_grand_total or 0))
        total["invoice_count"] += 1
    if not by_hour:
        return []

    rows = []
    for hour in range(min(by_hour), max(by_hour) + 1):
        total = by_hour.get(hour, {})
        amount = total.get("amount", Decimal(0))
        count = total.get("invoice_count", 0)
        rows.append({
            "period": f"{hour:02d}:00–{(hour + 1) % 24:02d}:00",
            "amount": float(amount),
            "invoice_count": count,
            "average_ticket": float(amount / count) if count else None,
            "currency": currency,
        })
    return rows
