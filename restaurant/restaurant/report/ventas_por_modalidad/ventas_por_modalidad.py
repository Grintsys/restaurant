from frappe import _

from restaurant.restaurant.report.sales import (
    MODALITY_FIELDS, get_submitted_sales, invoice_modality, sales_columns, sales_row, total_sales_by,
)


def execute(filters=None):
    invoices, currency = get_submitted_sales(filters, [*MODALITY_FIELDS, "base_grand_total"])

    def modality(invoice):
        # Same names as the POS and the Restaurant Order (Comer en el local, Para llevar, Entrega).
        return invoice_modality(invoice) or _("Sin modalidad")

    totals = total_sales_by(invoices, modality)
    rows = [
        sales_row(total, currency, modality=name)
        for name, total in sorted(totals.items(), key=lambda entry: (-entry[1]["amount"], entry[0]))
    ]
    columns = sales_columns({"fieldname": "modality", "label": _("Modalidad"), "fieldtype": "Data", "width": 160})
    return columns, rows, _("Incluye facturas de venta confirmadas del restaurante.")
