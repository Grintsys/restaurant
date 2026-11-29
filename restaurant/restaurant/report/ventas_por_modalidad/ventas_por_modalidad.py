from decimal import Decimal

from frappe import _

from restaurant.restaurant.report.sales import get_submitted_sales


def execute(filters=None):
    invoices, currency = get_submitted_sales(filters, [
        "restaurant_service_type", "restaurant_order.service_type as order_service_type", "base_grand_total",
    ])
    labels = {
        "Comer en el local": _("Salón"),
        "Para llevar": _("Para llevar"),
        "Entrega": _("Domicilio"),
    }
    totals = {}
    for invoice in invoices:
        service_type = invoice.restaurant_service_type or invoice.order_service_type
        modality = labels.get(service_type, service_type) or _("Sin modalidad")
        total = totals.setdefault(modality, {"amount": Decimal(0), "invoice_count": 0})
        total["amount"] += Decimal(str(invoice.base_grand_total or 0))
        total["invoice_count"] += 1

    rows = [
        {
            "modality": modality,
            "amount": float(total["amount"]),
            "invoice_count": total["invoice_count"],
            "average_ticket": float(total["amount"] / total["invoice_count"]),
            "currency": currency,
        }
        for modality, total in sorted(totals.items(), key=lambda entry: (-entry[1]["amount"], entry[0]))
    ]
    columns = [
        {"fieldname": "modality", "label": _("Modalidad"), "fieldtype": "Data", "width": 160},
        {"fieldname": "amount", "label": _("Total vendido"), "fieldtype": "Currency", "options": "currency", "width": 155},
        {"fieldname": "invoice_count", "label": _("Cuentas cobradas"), "fieldtype": "Int", "width": 150},
        {"fieldname": "average_ticket", "label": _("Promedio por cuenta"), "fieldtype": "Currency", "options": "currency", "width": 170},
        {"fieldname": "currency", "label": _("Moneda"), "fieldtype": "Link", "options": "Currency", "width": 100},
    ]
    return columns, rows, _("Incluye facturas de venta confirmadas del restaurante.")
