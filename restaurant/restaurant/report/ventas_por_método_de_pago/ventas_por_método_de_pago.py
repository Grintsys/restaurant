"""Ventas por método de pago: what each invoice collected with every configured payment method.

Payments are the native Sales Invoice Payment rows of restaurant invoices. The change given back
is taken out of the cash payment, so the methods of an invoice add up to its total.
"""

from collections import defaultdict
from datetime import timedelta

import frappe
from frappe import _
from frappe.utils import flt, get_time

from restaurant.restaurant.report.sales import BATCH_SIZE, INVOICE, restaurant_sales
from restaurant.restaurant.report.sales_period import get_sales_period

MIXED = "Mixto"
SALE_FIELDS = [
    "name", "posting_date", "posting_time", "customer_name", "base_grand_total", "base_change_amount",
    "restaurant_table_label", "restaurant_service_type",
    "restaurant_order.branch as branch", "restaurant_order.pos_opening_shift as shift",
]


def execute(filters=None):
    filters, from_date, to_date = get_sales_period(filters)
    if filters.pos_opening_shift and not frappe.has_permission("POS Opening Shift", "read", doc=filters.pos_opening_shift):
        frappe.throw(_("No tienes permiso para consultar este turno."), frappe.PermissionError)
    currency = frappe.get_cached_value("Company", filters.company, "default_currency")
    methods = _payment_methods()
    rows = _invoice_payments(filters, from_date, to_date, methods)
    previous_to = from_date - timedelta(days=1)
    previous_from = previous_to - (to_date - from_date)
    previous_total = sum(row["total"] for row in _invoice_payments(filters, previous_from, previous_to, methods))
    for row in rows:
        row["currency"] = currency

    columns = [
        {"fieldname": "posting_date", "label": _("Fecha"), "fieldtype": "Date", "width": 110},
        {"fieldname": "posting_time", "label": _("Hora"), "fieldtype": "Data", "width": 80},
        {"fieldname": "branch", "label": _("Sucursal"), "fieldtype": "Link", "options": "Branch", "width": 150},
        {"fieldname": "shift", "label": _("Turno"), "fieldtype": "Link", "options": "POS Opening Shift", "width": 160},
        {"fieldname": "invoice", "label": _("Factura"), "fieldtype": "Link", "options": INVOICE, "width": 170},
        {"fieldname": "account", "label": _("Mesa / cuenta"), "fieldtype": "Data", "width": 120},
        {"fieldname": "customer_name", "label": _("Cliente"), "fieldtype": "Data", "width": 160},
        *[
            {"fieldname": method["fieldname"], "label": method["name"], "fieldtype": "Currency", "options": "currency",
             "width": 130, "total": "sum"}
            for method in methods
        ],
        {"fieldname": "total", "label": _("Total"), "fieldtype": "Currency", "options": "currency", "width": 130, "total": "sum"},
        {"fieldname": "method", "label": _("Método de pago"), "fieldtype": "Data", "width": 140},
        {"fieldname": "currency", "label": _("Moneda"), "fieldtype": "Link", "options": "Currency", "width": 90, "hidden": 1},
    ]
    message = _("Cobros de facturas confirmadas del restaurante. El vuelto se descuenta del efectivo; "
                "Mixto = factura pagada con dos o más métodos.")
    return columns, rows, message, None, _summary(rows, methods, previous_total)


def _payment_methods():
    """Payment methods configured (enabled) in the system, each with its report column."""
    return [
        {"name": method.name, "type": method.type, "fieldname": f"method_{frappe.scrub(method.name)}"}
        for method in frappe.get_all("Mode of Payment", filters={"enabled": 1}, fields=["name", "type"], order_by="name asc")
    ]


def _invoice_payments(filters, from_date, to_date, methods):
    invoices = [
        invoice for invoice in restaurant_sales(
            {"company": filters.company, "docstatus": 1, "posting_date": ["between", [from_date, to_date]]},
            SALE_FIELDS, filters.branch,
        )
        if not filters.pos_opening_shift or invoice.shift == filters.pos_opening_shift
    ]
    paid = _payments([invoice.name for invoice in invoices])
    fieldnames = {method["name"]: method["fieldname"] for method in methods}
    cash = {method["name"] for method in methods if method["type"] == "Cash"}
    rows = []
    for invoice in invoices:
        amounts = _net_of_change(paid.get(invoice.name, {}), flt(invoice.base_change_amount), cash)
        used = [name for name, value in amounts.items() if value]
        rows.append({
            "invoice": invoice.name, "posting_date": invoice.posting_date,
            "posting_time": get_time(invoice.posting_time).strftime("%H:%M") if invoice.posting_time else "",
            "branch": invoice.branch, "shift": invoice.shift,
            "account": invoice.restaurant_table_label or invoice.restaurant_service_type,
            "customer_name": invoice.customer_name,
            **{fieldnames[name]: value for name, value in amounts.items() if name in fieldnames},
            "total": sum(amounts.values()),
            "method": MIXED if len(used) > 1 else (used[0] if used else "—"),
            "methods_used": used,
        })
    rows.sort(key=lambda row: (str(row["posting_date"]), row["posting_time"], row["invoice"]), reverse=True)
    return rows


def _payments(invoice_names):
    paid = defaultdict(lambda: defaultdict(float))
    for offset in range(0, len(invoice_names), BATCH_SIZE):
        # Payment rows are read only for invoices already permission-checked by get_list.
        for payment in frappe.get_all(
            "Sales Invoice Payment",
            filters={"parenttype": INVOICE, "parent": ["in", invoice_names[offset:offset + BATCH_SIZE]], "base_amount": ["!=", 0]},
            fields=["parent", "mode_of_payment", "base_amount"],
        ):
            paid[payment.parent][payment.mode_of_payment] += flt(payment.base_amount)
    return paid


def _net_of_change(amounts, change, cash_methods):
    """The change given back comes out of the cash payment (or the largest one if there is no cash)."""
    amounts = dict(amounts)
    if change and amounts:
        method = next((name for name in amounts if name in cash_methods), max(amounts, key=amounts.get))
        amounts[method] = flt(amounts[method] - change, 2)
    return amounts


def _summary(rows, methods, previous_total):
    total = sum(row["total"] for row in rows)
    mixed = [row for row in rows if row["method"] == MIXED]
    return [
        {"key": "total", "label": _("Total recaudado"), "value": total, "previous": previous_total, "datatype": "Currency"},
        *[
            {"key": method["fieldname"], "label": method["name"], "value": sum(row.get(method["fieldname"], 0) for row in rows),
             "datatype": "Currency", "method_type": method["type"]}
            for method in methods
        ],
        {"key": "mixed", "label": _("Pagos combinados"), "value": len(mixed), "datatype": "Int",
         "detail": {"amount": sum(row["total"] for row in mixed)}},
    ]
