"""Sales closing report ("Cierre de ventas") printed from a submitted POS Closing Shift.

Every figure is read from what ERPNext already stored: the invoices of the shift with their
fiscal breakdown, their payments, the payment entries of the shift and the cash count.
Nothing is recalculated: taxes come from the invoice fields filled by the Grintsys fiscal layer.
"""

from collections import defaultdict

import frappe
from babel.dates import format_date
from frappe.utils import cint, flt, format_datetime, get_fullname, getdate, now_datetime

from restaurant.cash.payment_methods import resolve_cash_mode_of_payment
from restaurant.checkout.sar_format import get_company_heading, get_tip_amount
from restaurant.pos_auth import is_supervisor

FISCAL_FIELDS = (
    "exempt_amount", "exonerated_amount", "taxed_amount_15", "taxed_amount_18", "isv_15", "isv_18",
)
# Below this an invoice counts as fully paid at the till.
UNPAID_TOLERANCE = 0.005


def _empty_billing():
    return {field: 0.0 for field in (*FISCAL_FIELDS, "tip", "total", "count")}


def _add_invoice(billing, invoice, tip):
    for field in FISCAL_FIELDS:
        billing[field] += flt(invoice.get(field))
    billing["tip"] += tip
    billing["total"] += flt(invoice.grand_total)
    billing["count"] += 1


def _finish_billing(billing):
    """Round and add the subtotals printed on the report."""
    data = {key: flt(value, 2) for key, value in billing.items()}
    data["count"] = cint(billing["count"])
    data["taxable"] = flt(data["taxed_amount_15"] + data["taxed_amount_18"], 2)
    data["subtotal"] = flt(data["taxable"] + data["exempt_amount"] + data["exonerated_amount"], 2)
    data["taxes"] = flt(data["isv_15"] + data["isv_18"], 2)
    return data


def _is_credit(invoice):
    """A sale is on credit when the till did not collect all of it; a return, when nothing was refunded."""
    if invoice.is_return:
        return not flt(invoice.paid_amount)
    collected = flt(invoice.paid_amount) - flt(invoice.change_amount) + flt(invoice.write_off_amount)
    return not invoice.is_pos or flt(invoice.grand_total) - collected > UNPAID_TOLERANCE


def _child_rows(doctype, parents, fields):
    if not parents:
        return []
    return frappe.get_all(
        doctype,
        filters={"parenttype": "Sales Invoice", "parent": ["in", parents]},
        fields=["parent", *fields],
        order_by="idx asc",
    )


def _mode_rows(modes, amounts):
    return [{"mode_of_payment": mode, "amount": flt(amounts.get(mode), 2)} for mode in modes]


def _format_moment(value, pattern="dd/MM/yyyy hh:mm:ss a"):
    return format_datetime(value, pattern) if value else ""


def get_closing_report(doc):
    """Context of the "Cierre de Caja" print formats (80 mm ticket and letter)."""
    if isinstance(doc, str):
        doc = frappe.get_doc("POS Closing Shift", doc)

    profile = frappe.db.get_value(
        "POS Profile", doc.pos_profile, ["branch", "hide_expected_amount", "company_address"], as_dict=True
    ) or frappe._dict()
    # A blind closing keeps the expected amounts away from the cashier, on screen and on paper.
    show_sales = not cint(profile.hide_expected_amount) or is_supervisor()

    names = [row.sales_invoice for row in (doc.pos_transactions or []) if row.sales_invoice]
    invoices = frappe.get_all(
        "Sales Invoice",
        filters={"name": ["in", names], "docstatus": 1} if names else {"name": ["in", [""]]},
        fields=[
            "name", "is_return", "is_pos", "grand_total", "paid_amount", "change_amount",
            "write_off_amount", "net_total", *FISCAL_FIELDS,
        ],
        order_by="name asc",
    )
    tips = defaultdict(float)
    for row in _child_rows("Sales Taxes and Charges", names, ["description", "tax_amount"]):
        tips[row.parent] += get_tip_amount([row])
    payments_by_invoice = defaultdict(list)
    for row in _child_rows("Sales Invoice Payment", names, ["mode_of_payment", "amount"]):
        payments_by_invoice[row.parent].append(row)

    modes = [row.mode_of_payment for row in (doc.payment_reconciliation or []) if row.mode_of_payment]
    cash_mode = resolve_cash_mode_of_payment(doc.pos_profile, modes)

    billing = {"cash": _empty_billing(), "credit": _empty_billing()}
    returns = {"cash": _empty_billing(), "credit": _empty_billing()}
    sales_paid = defaultdict(float)
    refunds = defaultdict(float)
    sale_numbers = []
    for invoice in invoices:
        group = "credit" if _is_credit(invoice) else "cash"
        _add_invoice((returns if invoice.is_return else billing)[group], invoice, tips[invoice.name])
        if not invoice.is_return:
            sale_numbers.append(invoice.name)
        for payment in payments_by_invoice[invoice.name]:
            amount = flt(payment.amount)
            if payment.mode_of_payment == cash_mode and not invoice.is_return:
                # Change handed back leaves the drawer, as in the POS Awesome expected cash.
                amount -= flt(invoice.change_amount)
            if invoice.is_return:
                refunds[payment.mode_of_payment] += abs(amount)
            else:
                sales_paid[payment.mode_of_payment] += amount

    collections = defaultdict(float)
    advances = 0.0
    entries = [row.payment_entry for row in (doc.pos_payments or []) if row.payment_entry]
    unallocated = dict(frappe.get_all(
        "Payment Entry", filters={"name": ["in", entries]}, fields=["name", "unallocated_amount"], as_list=True,
    )) if entries else {}
    for row in doc.pos_payments or []:
        advance = flt(unallocated.get(row.payment_entry))
        advances += advance
        collections[row.mode_of_payment] += flt(row.paid_amount) - advance

    for mode in [*sales_paid, *collections, *refunds]:
        if mode and mode not in modes:
            modes.append(mode)

    fund = flt(sum(flt(row.opening_amount) for row in doc.payment_reconciliation or []), 2)
    total_sales_paid = flt(sum(sales_paid.values()), 2)
    total_collections = flt(sum(collections.values()), 2)
    total_refunds = flt(sum(refunds.values()), 2)
    total_income = flt(total_sales_paid + total_collections, 2)

    sales = {key: _finish_billing(value) for key, value in billing.items()}
    sales["total"] = _finish_billing({
        key: billing["cash"][key] + billing["credit"][key] for key in billing["cash"]
    })
    returned = {key: _finish_billing(value) for key, value in returns.items()}
    returned["total"] = _finish_billing({
        key: returns["cash"][key] + returns["credit"][key] for key in returns["cash"]
    })

    cancelled = frappe.get_all(
        "Sales Invoice",
        filters={"posa_pos_opening_shift": doc.pos_opening_shift, "docstatus": 2},
        fields=["count(name) as count", "sum(grand_total) as total"],
    )[0] if doc.pos_opening_shift else frappe._dict()

    counted = flt(sum(flt(row.closing_amount) for row in doc.payment_reconciliation or []), 2)
    expected = flt(sum(flt(row.expected_amount) for row in doc.payment_reconciliation or []), 2)
    closing_date = getdate(doc.period_end_date or doc.posting_date)

    return {
        **get_company_heading(doc.company, doc.pos_profile, profile.company_address),
        "branch": profile.branch or "",
        "show_sales": show_sales,
        "closing_name": doc.name,
        "pos_profile": doc.pos_profile,
        "cashier_name": get_fullname(doc.user) if doc.user else "",
        "date_long": format_date(closing_date, "EEEE d 'de' MMMM 'de' yyyy", locale="es").capitalize(),
        "period_start": _format_moment(doc.period_start_date),
        "period_end": _format_moment(doc.period_end_date),
        "printed_by": get_fullname(frappe.session.user),
        "printed_at": _format_moment(now_datetime(), "dd/MM/yyyy hh:mm a"),
        "sales": sales,
        "first_invoice": sale_numbers[0] if sale_numbers else "",
        "last_invoice": sale_numbers[-1] if sale_numbers else "",
        "fund": fund,
        "sales_by_mode": _mode_rows(modes, sales_paid),
        "total_sales_paid": total_sales_paid,
        "advances": flt(advances, 2),
        "total_with_fund": flt(fund + total_sales_paid, 2),
        "total_direct": flt(fund + total_sales_paid + advances, 2),
        "collections_by_mode": _mode_rows(modes, collections),
        "total_collections": total_collections,
        "returns": returned,
        "cancelled_count": cint(cancelled.get("count")),
        "cancelled_total": flt(cancelled.get("total"), 2),
        "received_by_mode": _mode_rows(modes, {
            mode: sales_paid.get(mode, 0) + collections.get(mode, 0) for mode in modes
        }),
        "total_income": total_income,
        "total_refunds": total_refunds,
        "total_received": flt(total_income + advances - total_refunds, 2),
        "reconciliation": [
            {
                "mode_of_payment": row.mode_of_payment,
                "opening_amount": flt(row.opening_amount, 2),
                "expected_amount": flt(row.expected_amount, 2),
                "closing_amount": flt(row.closing_amount, 2),
                "difference": flt(row.difference, 2),
            }
            for row in doc.payment_reconciliation or []
        ],
        "total_counted": counted,
        "total_expected": expected,
        "total_difference": flt(counted - expected, 2),
        "cash_income": [{"note": row.note or "", "amount": flt(row.amount, 2)} for row in doc.cash_income or []],
        "cash_withdrawals": [
            {"note": row.note or "", "amount": flt(row.amount, 2)} for row in doc.cash_witdrawel or []
        ],
    }
