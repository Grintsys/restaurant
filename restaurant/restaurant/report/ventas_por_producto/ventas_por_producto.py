import frappe
from frappe import _
from frappe.utils import flt

from restaurant.checkout.option_components import COMPONENT_DESCRIPTIONS
from restaurant.restaurant.report.sales import BATCH_SIZE, INVOICE, get_invoice_returns
from restaurant.restaurant.report.sales_period import get_sales_period


def execute(filters=None):
    filters, from_date, to_date = get_sales_period(filters)
    currency = frappe.get_cached_value("Company", filters.company, "default_currency")
    invoice_returns = get_invoice_returns(filters.company, from_date, to_date, filters.branch)
    rows = _rank_items(invoice_returns, filters.item_group, currency)
    order_field = "amount" if filters.order_by == "amount" else "quantity"
    rows.sort(key=lambda row: (-row[order_field], row["item_code"], row["stock_uom"]))

    columns = [
        {"fieldname": "item_code", "label": _("Código"), "fieldtype": "Link", "options": "Item", "width": 150},
        {"fieldname": "item_name", "label": _("Producto"), "fieldtype": "Data", "width": 260},
        {"fieldname": "stock_uom", "label": _("Unidad de inventario"), "fieldtype": "Link", "options": "UOM", "width": 150},
        {"fieldname": "quantity", "label": _("Cuántos se vendieron"), "fieldtype": "Float", "width": 160, "total": "sum", "total_by": "stock_uom"},
        {"fieldname": "amount", "label": _("Total vendido sin ISV"), "fieldtype": "Currency", "options": "currency", "width": 180, "total": "sum"},
        {"fieldname": "currency", "label": _("Moneda"), "fieldtype": "Link", "options": "Currency", "width": 90, "hidden": 1},
    ]
    message = _("Las devoluciones se descuentan en su fecha de registro. Los importes se muestran en moneda de la empresa.")
    return columns, rows, message


def sale_lines(invoice_returns, item_group=None, extra_fields=()):
    """Sales invoice lines of the given invoices, without the rate-0 item lines of combo choices and extras."""
    invoices = list(invoice_returns)
    combo_prefixes = tuple({
        prefix
        for text in COMPONENT_DESCRIPTIONS.values()
        for prefix in (text.partition("{0}")[0], _(text).partition("{0}")[0])
    } - {""})
    for offset in range(0, len(invoices), BATCH_SIZE):
        filters = {
            "parent": ["in", invoices[offset:offset + BATCH_SIZE]],
            "parenttype": INVOICE,
            "item_code": ["is", "set"],
        }
        if item_group:
            filters["item_group"] = item_group
        # Child rows are scoped to invoices already checked by get_list.
        lines = frappe.get_all(
            "Sales Invoice Item", filters=filters,
            fields=[
                "parent", "item_code", "item_name", "stock_uom", "stock_qty", "base_net_amount", "rate", "description",
                *extra_fields,
            ],
            order_by="name asc", limit_page_length=0,
        )
        for line in lines:
            if not flt(line.rate) and not flt(line.base_net_amount) and (line.description or "").startswith(combo_prefixes):
                continue
            yield line


def _rank_items(invoice_returns, item_group, currency):
    totals = {}
    for line in sale_lines(invoice_returns, item_group):
        key = (line.item_code, line.stock_uom or "")
        total = totals.setdefault(key, {
            "item_code": key[0], "item_name": line.item_name or key[0],
            "stock_uom": key[1], "currency": currency, "quantity": 0.0, "amount": 0.0,
            "sold_quantity": 0.0, "returned_quantity": 0.0,
        })
        quantity = flt(line.stock_qty)
        total["quantity"] += quantity
        if invoice_returns[line.parent]:
            total["returned_quantity"] -= quantity
        else:
            total["sold_quantity"] += quantity
        total["amount"] += flt(line.base_net_amount)
    return list(totals.values())
