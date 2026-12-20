"""Data of the printed cash count (Arqueo de Caja): ticket and letter formats.

Everything comes from the submitted Restaurant Cash Count and the shift it belongs to;
the comparison with the system respects the till's blind count setting.
"""

from collections import defaultdict

import frappe
from frappe.utils import cint, flt, format_datetime, get_fullname, now_datetime

from restaurant.cash.payment_methods import resolve_cash_mode_of_payment
from restaurant.checkout.sar_format import get_company_heading
from restaurant.pos_auth import is_supervisor


def _moment(value, pattern="dd/MM/yyyy hh:mm a"):
    return format_datetime(value, pattern) if value else ""


def _shift_refunds(doc):
    """Money handed back through credit notes of the shift up to this count."""
    if not doc.pos_opening_shift or not frappe.db.exists("POS Opening Shift", doc.pos_opening_shift):
        return 0.0
    rows = frappe.db.sql(
        """
        select sum(abs(payment.amount))
        from `tabSales Invoice Payment` payment
        join `tabSales Invoice` invoice on invoice.name = payment.parent
        where invoice.posa_pos_opening_shift = %s and invoice.is_return = 1 and invoice.docstatus = 1
            and invoice.creation <= %s
        """,
        (doc.pos_opening_shift, doc.posting_date or now_datetime()),
    )
    return flt(rows[0][0] if rows else 0, 2)


def get_cash_count_print(doc):
    """Context of the "Arqueo de Caja" print formats."""
    if isinstance(doc, str):
        doc = frappe.get_doc("Restaurant Cash Count", doc)

    profile = frappe.db.get_value(
        "POS Profile", doc.pos_profile, ["hide_expected_amount", "company_address"], as_dict=True
    ) if doc.pos_profile else None
    profile = profile or frappe._dict()
    show_system = not cint(profile.hide_expected_amount) or is_supervisor()
    period_start = (
        frappe.db.get_value("POS Opening Shift", doc.pos_opening_shift, "period_start_date")
        if doc.pos_opening_shift else None
    )

    cash_counted = flt(doc.cash_counted_total, 2)
    counted_fund = flt(doc.get("counted_opening_amount"), 2)
    system_fund = flt(sum(flt(row.opening_amount) for row in doc.payment_methods or []), 2)
    cash_mode = resolve_cash_mode_of_payment(doc.pos_profile, [row.mode_of_payment for row in doc.payment_methods or []])
    methods = []
    for row in doc.payment_methods or []:
        counted = flt(row.counted_amount, 2)
        methods.append({
            "mode_of_payment": row.mode_of_payment,
            "system": flt(flt(row.expected_amount) - flt(row.opening_amount), 2),
            # The cashier's cash line is the bills and coins; the declared fund has its own line.
            "cashier": flt(counted - counted_fund, 2) if row.mode_of_payment == cash_mode else counted,
            "difference": flt(row.difference, 2),
        })

    details = defaultdict(list)
    for row in doc.payment_details or []:
        details[row.mode_of_payment].append({
            "bank": row.bank_name or "",
            "reference": row.reference or "",
            "amount": flt(row.amount, 2),
        })

    refunds = _shift_refunds(doc)
    total_expected = flt(doc.total_expected, 2)
    total_income = flt(doc.total_income, 2)
    total_expense = flt(doc.total_expense, 2)
    system_income = flt(total_expected - total_income + total_expense + refunds, 2)

    return {
        **get_company_heading(doc.company, doc.pos_profile, profile.company_address),
        "show_system": show_system,
        "name": doc.name,
        "count_type": doc.count_type,
        "status": doc.status or "",
        "posting": _moment(doc.posting_date),
        "period_start": _moment(period_start),
        "cashier_name": doc.cashier_name or (get_fullname(doc.cashier) if doc.cashier else ""),
        "pos_profile": doc.pos_profile or "",
        "branch": doc.get("branch") or "",
        "currency": doc.currency or "HNL",
        "counted_fund": counted_fund,
        "system_fund": system_fund,
        "denominations": [
            {
                "label": row.denomination_label,
                "type": row.denomination_type,
                "unit": flt(row.unit_value, 2),
                "quantity": cint(row.quantity),
                "subtotal": flt(row.subtotal, 2),
            }
            for row in doc.denominations or [] if cint(row.quantity)
        ],
        "bills_total": flt(doc.cash_bills_total, 2),
        "coins_total": flt(doc.cash_coins_total, 2),
        "cash_counted": cash_counted,
        "methods": methods,
        "details": [
            {"mode_of_payment": mode, "rows": rows, "total": flt(sum(r["amount"] for r in rows), 2)}
            for mode, rows in details.items()
        ],
        "movements": [
            {
                "code": row.cash_movement_ref or "",
                "type": "Ingreso" if row.movement_type == "Ingreso" else "Egreso",
                "note": row.note or "",
                "amount": flt(row.amount, 2),
                "moment": _moment(row.posting_time),
            }
            for row in doc.cash_movements or []
        ],
        "system_income": system_income,
        "refunds": refunds,
        "total_received": flt(system_income - refunds, 2),
        "cash_income": total_income,
        "cash_expense": total_expense,
        "total_expected": total_expected,
        "total_counted": flt(doc.total_counted, 2),
        "difference": flt(abs(flt(doc.total_difference)), 2),
        "notes": doc.notes or "",
        "printed_by": get_fullname(frappe.session.user),
        "printed_at": _moment(now_datetime()),
    }
