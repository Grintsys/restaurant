import json
from collections import defaultdict
from datetime import timedelta
from decimal import Decimal

import frappe
from frappe import _
from frappe.utils import getdate

from restaurant.restaurant.report.sales_period import get_sales_period

INVOICE = "Sales Invoice"
BATCH_SIZE = 500
BRANCH_FIELD = "restaurant_order.branch as branch"


def execute(filters=None):
    filters, from_date, to_date = get_sales_period(filters)
    if filters.operation not in (None, "", "discount", "cancellation", "return"):
        frappe.throw(_("Selecciona una operación válida."))

    currency = frappe.get_cached_value("Company", filters.company, "default_currency")
    period = {"company": filters.company, "posting_date": ["between", [from_date, to_date]]}
    rows = []
    if not filters.operation or filters.operation == "discount":
        rows.extend(_discounts(period, filters.branch))
    if not filters.operation or filters.operation == "cancellation":
        rows.extend(_cancellations(filters.company, from_date, to_date, filters.branch))
    if not filters.operation or filters.operation == "return":
        rows.extend(_returns(period, filters.branch))
    for row in rows:
        row["currency"] = currency
    rows.sort(key=lambda row: (row["date"], row["invoice"]), reverse=True)

    columns = [
        {"fieldname": "date", "label": _("Fecha"), "fieldtype": "Date", "width": 110},
        {"fieldname": "operation_label", "label": _("Operación"), "fieldtype": "Data", "width": 115},
        {"fieldname": "invoice", "label": _("Documento"), "fieldtype": "Link", "options": INVOICE, "width": 190},
        {"fieldname": "original_invoice", "label": _("Factura original"), "fieldtype": "Link", "options": INVOICE, "width": 190},
        {"fieldname": "branch", "label": _("Sucursal"), "fieldtype": "Link", "options": "Branch", "width": 150},
        {"fieldname": "amount", "label": _("Monto"), "fieldtype": "Currency", "options": "currency", "width": 130},
        {"fieldname": "currency", "label": _("Moneda"), "fieldtype": "Link", "options": "Currency", "width": 90},
    ]
    return columns, rows, _(
        "Las devoluciones son notas de crédito confirmadas. Para las facturas anuladas sin historial se usa la última modificación."
    )


def _in_batches(names):
    names = list(names)
    for offset in range(0, len(names), BATCH_SIZE):
        yield names[offset:offset + BATCH_SIZE]


def _sale_invoices(criteria, fields, branch):
    invoices = frappe.get_list(
        INVOICE, filters={**criteria, "is_return": 0, "restaurant_order": ["is", "set"]},
        fields=["name", BRANCH_FIELD, *fields], limit_page_length=0,
    )
    return [invoice for invoice in invoices if not branch or invoice.branch == branch]


def _discounts(period, branch):
    invoices = _sale_invoices(
        {**period, "docstatus": 1}, ["posting_date", "conversion_rate", "base_discount_amount"], branch,
    )
    by_name = {invoice.name: invoice for invoice in invoices}
    line_totals = defaultdict(Decimal)
    for names in _in_batches(by_name):
        # Invoice names were permission-filtered by get_list before reading child rows.
        lines = frappe.get_all(
            "Sales Invoice Item",
            filters={"parenttype": INVOICE, "parent": ["in", names], "discount_amount": [">", 0], "qty": [">", 0]},
            fields=["parent", "discount_amount", "qty"],
        )
        for line in lines:
            line_totals[line.parent] += _money(line.discount_amount) * _money(line.qty)

    for invoice in invoices:
        line_amount = line_totals[invoice.name] * _money(invoice.conversion_rate or 1)
        total = line_amount + max(Decimal(0), _money(invoice.base_discount_amount))
        if total > 0:
            yield _entry(invoice, invoice.posting_date, "discount", _("Descuento"), total, invoice.branch)


def _cancellations(company, from_date, to_date, branch):
    invoices = _sale_invoices(
        {"company": company, "docstatus": 2, "modified": [">=", from_date - timedelta(days=1)]},
        ["modified", "base_grand_total"], branch,
    )
    dates = {}
    for names in _in_batches(invoice.name for invoice in invoices):
        versions = frappe.get_all(
            "Version", filters={"ref_doctype": INVOICE, "docname": ["in", names]},
            fields=["docname", "creation", "data"], order_by="creation desc",
        )
        for version in versions:
            if version.docname not in dates and _records_cancellation(version.data):
                dates[version.docname] = getdate(version.creation)
    for invoice in invoices:
        date = dates.get(invoice.name) or getdate(invoice.modified)
        if from_date <= date <= to_date:
            yield _entry(invoice, date, "cancellation", _("Anulación"), abs(_money(invoice.base_grand_total)), invoice.branch)


def _records_cancellation(data):
    try:
        changes = json.loads(data or "{}").get("changed", [])
    except (AttributeError, ValueError):
        return False
    return any(field == "docstatus" and str(before) == "1" and str(after) == "2" for field, before, after in changes)


def _returns(period, branch):
    notes = frappe.get_list(
        INVOICE,
        filters={**period, "docstatus": 1, "is_return": 1, "return_against": ["is", "set"]},
        fields=["name", "posting_date", "return_against", "base_grand_total"], limit_page_length=0,
    )
    originals = {}
    original_names = {note.return_against for note in notes}
    for names in _in_batches(sorted(original_names)):
        originals.update({
            invoice.name: invoice.branch for invoice in _sale_invoices(
                {"company": period["company"], "docstatus": 1, "name": ["in", names]}, [], branch,
            )
        })
    for note in notes:
        if note.return_against in originals:
            yield _entry(
                note, note.posting_date, "return", _("Devolución"), abs(_money(note.base_grand_total)),
                originals[note.return_against], note.return_against,
            )


def _money(value):
    return Decimal(str(value or 0))


def _entry(invoice, date, operation, label, amount, branch, original_invoice=None):
    return {
        "date": getdate(date), "operation": operation, "operation_label": label,
        "invoice": invoice.name, "original_invoice": original_invoice, "branch": branch,
        "amount": float(amount),
    }
