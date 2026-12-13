from collections import defaultdict
from decimal import Decimal

import frappe
from frappe import _

from restaurant.cash.cash_count import _classify_payment_method
from restaurant.restaurant.report.sales import BATCH_SIZE
from restaurant.restaurant.report.sales_period import get_management_period

CASH_COUNT = "Restaurant Cash Count"
OPENING_SHIFT = "POS Opening Shift"
DIFFERENCES = {"Sobrante", "Faltante"}
CASH_FIELDS = ("opening_amount", "sales_amount", "income_amount", "expense_amount", "expected_amount", "counted_amount")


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
    if filters.cashier:
        criteria["cashier"] = filters.cashier

    closes = frappe.get_list(
        CASH_COUNT, filters=criteria,
        fields=[
            "name", "posting_date", "branch", "cashier_name", "cashier", "currency",
            "pos_opening_shift", "pos_opening_shift.period_start_date as shift_start",
            "pos_closing_shift.docstatus as closing_docstatus",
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
            expected, counted = amounts["expected_amount"], amounts["counted_amount"]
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
            "shift": close.pos_opening_shift, "shift_start": close.shift_start,
            "cash_count": close.name, "currency": close.currency,
            # Cash drawer of the shift: expected = opening + sales + income - expenses.
            "opening": _money(amounts, "opening_amount"),
            "sales": _money(amounts, "sales_amount"),
            "income": _money(amounts, "income_amount"),
            "expense": _money(amounts, "expense_amount"),
            "expected": float(expected) if expected is not None else None,
            "counted": float(counted) if counted is not None else None,
            "difference": float(difference) if difference is not None else None,
            "status": status,
        })

    columns = [
        {"fieldname": "posting_date", "label": _("Fecha de cierre"), "fieldtype": "Datetime", "width": 170},
        {"fieldname": "branch", "label": _("Sucursal"), "fieldtype": "Link", "options": "Branch", "width": 180},
        {"fieldname": "shift", "label": _("Turno"), "fieldtype": "Data", "width": 155},
        {"fieldname": "shift_start", "label": _("Apertura del turno"), "fieldtype": "Datetime", "width": 170},
        {"fieldname": "cashier_name", "label": _("Cajero"), "fieldtype": "Data", "width": 160},
        {"fieldname": "opening", "label": _("Fondo inicial"), "fieldtype": "Currency", "options": "currency", "width": 130, "total": "sum"},
        {"fieldname": "sales", "label": _("Ventas en efectivo"), "fieldtype": "Currency", "options": "currency", "width": 150, "total": "sum"},
        {"fieldname": "income", "label": _("Ingresos"), "fieldtype": "Currency", "options": "currency", "width": 120, "total": "sum"},
        {"fieldname": "expense", "label": _("Egresos"), "fieldtype": "Currency", "options": "currency", "width": 120, "total": "sum"},
        {"fieldname": "expected", "label": _("Efectivo esperado"), "fieldtype": "Currency", "options": "currency", "width": 150, "total": "sum"},
        {"fieldname": "counted", "label": _("Efectivo contado"), "fieldtype": "Currency", "options": "currency", "width": 150, "total": "sum"},
        {"fieldname": "difference", "label": _("Diferencia"), "fieldtype": "Currency", "options": "currency", "width": 130, "total": "sum"},
        {"fieldname": "status", "label": _("Resultado"), "fieldtype": "Data", "width": 120},
        {"fieldname": "currency", "label": _("Moneda"), "fieldtype": "Link", "options": "Currency", "width": 95, "hidden": 1},
        {"fieldname": "cash_count", "label": _("Arqueo"), "fieldtype": "Link", "options": CASH_COUNT, "width": 155},
    ]
    return columns, rows, _("Solo se incluyen turnos con arqueo y cierre de caja confirmados. La diferencia corresponde al efectivo.")


@frappe.whitelist()
def get_open_shifts(filters):
    """POS shifts still open right now (cash drawers not closed yet), with the report's permissions."""
    filters, _from_date, _to_date = get_management_period(frappe.parse_json(filters))
    criteria = {"company": filters.company, "docstatus": 1, "status": "Open"}
    if filters.cashier:
        criteria["user"] = filters.cashier
    shifts = frappe.get_list(
        OPENING_SHIFT, filters=criteria,
        fields=["name", "user", "period_start_date", "pos_profile", "pos_profile.branch as branch"],
        order_by="period_start_date asc", limit_page_length=0,
    )
    return [
        {
            "shift": shift.name, "cashier_name": frappe.utils.get_fullname(shift.user),
            "shift_start": shift.period_start_date, "branch": shift.branch,
        }
        for shift in shifts if not filters.branch or shift.branch == filters.branch
    ]


def _money(amounts, field):
    return float(amounts[field]) if amounts is not None else None


def _get_cash_amounts(names):
    totals = defaultdict(lambda: dict.fromkeys(CASH_FIELDS, Decimal(0)))
    for offset in range(0, len(names), BATCH_SIZE):
        # Only read payment lines belonging to permission-checked closing counts.
        payments = frappe.get_all(
            "Restaurant Cash Count Method",
            filters={
                "parent": ["in", names[offset:offset + BATCH_SIZE]],
                "parenttype": CASH_COUNT, "parentfield": "payment_methods",
            },
            fields=["parent", "mode_of_payment", *CASH_FIELDS, "mode_of_payment.type as method_type"],
            limit_page_length=0,
        )
        for payment in payments:
            if _classify_payment_method(payment.mode_of_payment, payment.method_type) != "cash":
                continue
            for field in CASH_FIELDS:
                totals[payment.parent][field] += Decimal(str(payment.get(field) or 0))
    return totals
