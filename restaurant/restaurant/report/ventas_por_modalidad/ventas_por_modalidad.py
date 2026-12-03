from frappe import _

from restaurant.restaurant.report.sales import get_submitted_sales, sales_columns, sales_row, total_sales_by


def execute(filters=None):
    invoices, currency = get_submitted_sales(filters, [
        "restaurant_service_type", "restaurant_order.service_type as order_service_type", "base_grand_total",
    ])

    def modality(invoice):
        # Same names as the POS and the Restaurant Order (Comer en el local, Para llevar, Entrega).
        return invoice.restaurant_service_type or invoice.order_service_type or _("Sin modalidad")

    totals = total_sales_by(invoices, modality)
    rows = [
        sales_row(total, currency, modality=name)
        for name, total in sorted(totals.items(), key=lambda entry: (-entry[1]["amount"], entry[0]))
    ]
    columns = sales_columns({"fieldname": "modality", "label": _("Modalidad"), "fieldtype": "Data", "width": 160})
    return columns, rows, _("Incluye facturas de venta confirmadas del restaurante.")
