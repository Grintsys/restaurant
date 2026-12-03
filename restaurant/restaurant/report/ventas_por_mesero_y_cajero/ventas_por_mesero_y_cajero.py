"""Ventas por mesero y cajero: sales, orders, average ticket, tips and performance of each employee.

A sale belongs to the waiter of its Restaurant Order; a sale without waiter (fast checkout) belongs
to the cashier who created the invoice. Each sale is counted once, so waiters + cashiers = total.
"""

from datetime import timedelta

import frappe
from frappe import _
from frappe.utils import flt, get_fullname

from restaurant.restaurant.report.sales import restaurant_sales
from restaurant.restaurant.report.sales_period import get_sales_period

ROLES = ("Mesero", "Cajero")
SALE_FIELDS = [
    "name", "owner", "base_grand_total", "restaurant_order",
    "restaurant_order.waiter as waiter", "restaurant_order.waiter_name as waiter_name",
    "restaurant_order.tip_amount as tip_amount", "restaurant_order.pos_opening_shift as shift",
]


def execute(filters=None):
    filters, from_date, to_date = get_sales_period(filters)
    if filters.role and filters.role not in ROLES:
        frappe.throw(_("Selecciona un rol válido."))
    if filters.pos_opening_shift and not frappe.has_permission("POS Opening Shift", "read", doc=filters.pos_opening_shift):
        frappe.throw(_("No tienes permiso para consultar este turno."), frappe.PermissionError)
    currency = frappe.get_cached_value("Company", filters.company, "default_currency")
    rows = _staff_totals(filters, from_date, to_date)
    previous_to = from_date - timedelta(days=1)
    previous_from = previous_to - (to_date - from_date)
    previous = _staff_totals(filters, previous_from, previous_to)

    rows.sort(key=lambda row: (-row["amount"], row["employee_name"]))
    top = rows[0]["amount"] if rows else 0
    for position, row in enumerate(rows, start=1):
        row.update({
            "rank": position, "currency": currency,
            "average_ticket": row["amount"] / row["order_count"] if row["order_count"] else None,
            "performance": row["amount"] * 100 / top if top else 0,
        })

    columns = [
        {"fieldname": "rank", "label": _("#"), "fieldtype": "Int", "width": 60},
        {"fieldname": "employee_name", "label": _("Empleado"), "fieldtype": "Data", "width": 200},
        {"fieldname": "role", "label": _("Rol"), "fieldtype": "Data", "width": 100},
        {"fieldname": "amount", "label": _("Ventas con ISV"), "fieldtype": "Currency", "options": "currency", "width": 150, "total": "sum"},
        {"fieldname": "order_count", "label": _("Órdenes"), "fieldtype": "Int", "width": 100, "total": "sum"},
        {"fieldname": "average_ticket", "label": _("Ticket promedio"), "fieldtype": "Currency", "options": "currency", "width": 150,
         "total": "ratio", "total_of": ["amount", "order_count"]},
        {"fieldname": "tip_amount", "label": _("Propinas"), "fieldtype": "Currency", "options": "currency", "width": 120, "total": "sum"},
        {"fieldname": "performance", "label": _("% Desempeño"), "fieldtype": "Percent", "width": 120},
        {"fieldname": "currency", "label": _("Moneda"), "fieldtype": "Link", "options": "Currency", "width": 90, "hidden": 1},
    ]
    message = _("Ventas con ISV de facturas del restaurante. La venta es del mesero de la orden; sin mesero, del cajero que facturó. "
                "El desempeño se compara con el primer lugar.")
    return columns, rows, message, None, _summary(rows, previous)


def _staff_totals(filters, from_date, to_date):
    invoices = restaurant_sales(
        {"company": filters.company, "docstatus": 1, "posting_date": ["between", [from_date, to_date]]},
        SALE_FIELDS, filters.branch,
    )
    staff = {}
    tipped_orders = set()
    for invoice in invoices:
        if filters.pos_opening_shift and invoice.shift != filters.pos_opening_shift:
            continue
        role, key, name = _seller(invoice)
        if filters.role and role != filters.role:
            continue
        row = staff.setdefault((role, key), {
            "employee": key, "employee_name": name, "role": role, "amount": 0.0, "order_count": 0, "tip_amount": 0.0,
        })
        row["amount"] += flt(invoice.base_grand_total)
        row["order_count"] += 1
        # A split bill has several invoices for one order: its tip counts once.
        if invoice.restaurant_order not in tipped_orders:
            tipped_orders.add(invoice.restaurant_order)
            row["tip_amount"] += flt(invoice.tip_amount)
    return list(staff.values())


def _seller(invoice):
    """Who gets the sale: the order's waiter, or the cashier who invoiced it."""
    if invoice.waiter:
        return "Mesero", invoice.waiter, invoice.waiter_name or invoice.waiter
    return "Cajero", invoice.owner, get_fullname(invoice.owner)


def _summary(rows, previous):
    def totals(staff):
        amount = sum(row["amount"] for row in staff)
        orders = sum(row["order_count"] for row in staff)
        return amount, (amount / orders if orders else None)

    amount, ticket = totals(rows)
    previous_amount, previous_ticket = totals(previous)
    best = rows[0] if rows else None
    return [
        {"key": "amount", "label": _("Ventas totales"), "value": amount, "previous": previous_amount, "datatype": "Currency"},
        {"key": "staff", "label": _("Empleados activos"), "value": len(rows), "datatype": "Int",
         "detail": {role: sum(1 for row in rows if row["role"] == role) for role in ROLES}},
        {"key": "best", "label": _("Mejor desempeño"), "value": best["employee_name"] if best else "—", "datatype": "Data",
         "detail": {"amount": best["amount"], "role": best["role"]} if best else None},
        {"key": "ticket", "label": _("Ticket promedio"), "value": ticket, "previous": previous_ticket, "datatype": "Currency"},
    ]
