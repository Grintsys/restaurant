from collections import defaultdict
from decimal import Decimal

import frappe
from frappe import _

from restaurant.cash_count import _classify_payment_method
from restaurant.restaurant.report.sales import BATCH_SIZE
from restaurant.restaurant.report.sales_period import get_management_period

CASH_COUNT = "Restaurant Cash Count"
DIFFERENCES = {"Sobrante", "Faltante"}


def execute(filters=None):
    filters, from_date, to_date = get_management_period(filters)
    branch = filters.branch

    result_filter = filters.status
    if result_filter and result_filter not in DIFFERENCES | {"Cuadrado", "Con diferencia", "Sin detalle"}:
        frappe.throw(_("Selecciona un resultado de caja válido."))

    criteria = {
        "company": filters.company,
        "posting_date": ["between", [from_date, to_date]],
        "count_type": "Arqueo de Cierre",
        "docstatus": 1,
        "pos_opening_shift": ["is", "set"],
        "pos_closing_shift": ["is", "set"],
    }
    if branch:
        criteria["branch"] = branch

    closes = frappe.get_list(
        CASH_COUNT, filters=criteria,
        fields=[
            "name", "posting_date", "branch", "cashier_name", "cashier", "currency",
            "pos_opening_shift", "pos_closing_shift.docstatus as closing_docstatus",
        ],
        order_by="`tabRestaurant Cash Count`.`posting_date` desc, `tabRestaurant Cash Count`.`creation` desc, `tabRestaurant Cash Count`.`name` desc",
        limit_page_length=0,
    )
    by_shift = {}
    for close in closes:
        if close.closing_docstatus == 1:
            by_shift.setdefault(close.pos_opening_shift, close)

    cash = _get_cash_amounts([close.name for close in by_shift.values()])
    rows = []
    for close in by_shift.values():
        amounts = cash.get(close.name)
        if amounts is None:
            expected = counted = difference = None
            status = "Sin detalle"
        else:
            expected, counted = amounts
            difference = counted - expected
            status = "Sobrante" if difference > 0 else "Faltante" if difference < 0 else "Cuadrado"
        if result_filter == "Con diferencia":
            if status not in DIFFERENCES:
                continue
        elif result_filter and result_filter != status:
            continue
        rows.append({
            "posting_date": close.posting_date, "branch": close.branch,
            "cashier_name": close.cashier_name or close.cashier,
            "shift": close.pos_opening_shift, "cash_count": close.name, "currency": close.currency,
            "expected": float(expected) if expected is not None else None,
            "counted": float(counted) if counted is not None else None,
            "difference": float(difference) if difference is not None else None,
            "status": status,
        })

    columns = [
        {"fieldname": "posting_date", "label": _("Fecha de cierre"), "fieldtype": "Datetime", "width": 170},
        {"fieldname": "shift", "label": _("Turno"), "fieldtype": "Data", "width": 155},
        {"fieldname": "branch", "label": _("Sucursal"), "fieldtype": "Link", "options": "Branch", "width": 180},
        {"fieldname": "cashier_name", "label": _("Cajero"), "fieldtype": "Data", "width": 160},
        {"fieldname": "expected", "label": _("Efectivo esperado"), "fieldtype": "Currency", "options": "currency", "width": 150, "total": "sum"},
        {"fieldname": "counted", "label": _("Efectivo contado"), "fieldtype": "Currency", "options": "currency", "width": 150, "total": "sum"},
        {"fieldname": "difference", "label": _("Diferencia"), "fieldtype": "Currency", "options": "currency", "width": 130, "total": "sum"},
        {"fieldname": "status", "label": _("Resultado"), "fieldtype": "Data", "width": 120},
        {"fieldname": "currency", "label": _("Moneda"), "fieldtype": "Link", "options": "Currency", "width": 95, "hidden": 1},
        {"fieldname": "cash_count", "label": _("Arqueo"), "fieldtype": "Link", "options": CASH_COUNT, "width": 155},
    ]
    return columns, rows, _("Solo se incluyen turnos con arqueo y cierre de caja confirmados. La diferencia corresponde al efectivo.")


def _get_cash_amounts(names):
    totals = defaultdict(lambda: (Decimal(0), Decimal(0)))
    for offset in range(0, len(names), BATCH_SIZE):
        # Only read payment lines belonging to permission-checked closing counts.
        payments = frappe.get_all(
            "Restaurant Cash Count Method",
            filters={
                "parent": ["in", names[offset:offset + BATCH_SIZE]],
                "parenttype": CASH_COUNT, "parentfield": "payment_methods",
            },
            fields=["parent", "mode_of_payment", "expected_amount", "counted_amount", "mode_of_payment.type as method_type"],
            limit_page_length=0,
        )
        for payment in payments:
            if _classify_payment_method(payment.mode_of_payment, payment.method_type) != "cash":
                continue
            expected, counted = totals[payment.parent]
            totals[payment.parent] = (
                expected + Decimal(str(payment.expected_amount or 0)),
                counted + Decimal(str(payment.counted_amount or 0)),
            )
    return totals
