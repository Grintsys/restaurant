import frappe
from frappe import _
from frappe.utils import flt, getdate

INVOICE = "Sales Invoice"
BATCH_SIZE = 500
COMBO_DESCRIPTION = "Incluido en el combo {0}"


def execute(filters=None):
    filters = frappe._dict(filters or {})
    if not all((filters.company, filters.from_date, filters.to_date)):
        frappe.throw(_("Selecciona una empresa y el rango de fechas."))
    from_date, to_date = getdate(filters.from_date), getdate(filters.to_date)
    if from_date > to_date:
        frappe.throw(_("La fecha inicial debe ser anterior o igual a la fecha final."))
    if not frappe.has_permission("Company", "read", doc=filters.company):
        frappe.throw(_("No tienes permiso para consultar esta empresa."), frappe.PermissionError)
    if filters.branch and not frappe.has_permission("Branch", "read", doc=filters.branch):
        frappe.throw(_("No tienes permiso para consultar esta sucursal."), frappe.PermissionError)

    currency = frappe.get_cached_value("Company", filters.company, "default_currency")
    invoice_returns = _get_invoice_returns(filters.company, from_date, to_date, filters.branch)
    rows = _rank_items(invoice_returns, filters.item_group, currency)
    order_field = "amount" if filters.order_by == "amount" else "quantity"
    rows.sort(key=lambda row: (-row[order_field], row["item_code"], row["stock_uom"]))

    columns = [
        {"fieldname": "item_code", "label": _("Código"), "fieldtype": "Link", "options": "Item", "width": 150},
        {"fieldname": "item_name", "label": _("Producto"), "fieldtype": "Data", "width": 260},
        {"fieldname": "stock_uom", "label": _("Unidad de inventario"), "fieldtype": "Link", "options": "UOM", "width": 150},
        {"fieldname": "quantity", "label": _("Cuántos se vendieron"), "fieldtype": "Float", "width": 160},
        {"fieldname": "amount", "label": _("Total vendido sin ISV"), "fieldtype": "Currency", "options": "currency", "width": 180},
        {"fieldname": "currency", "label": _("Moneda"), "fieldtype": "Link", "options": "Currency", "width": 90},
    ]
    message = _("Las devoluciones se descuentan en su fecha de registro. Los importes se muestran en moneda de la empresa.")
    return columns, rows, message


def _get_sale_names(filters, branch):
    if not branch:
        return frappe.get_list(INVOICE, filters=filters, pluck="name", limit_page_length=0)

    sales = frappe.get_list(
        INVOICE, filters=filters,
        fields=["name", "restaurant_order.branch as order_branch"], limit_page_length=0,
    )
    return [row.name for row in sales if row.order_branch == branch]


def _get_invoice_returns(company, from_date, to_date, branch=None):
    """Map eligible invoice names to whether they are returns."""
    submitted = {"company": company, "docstatus": 1}
    period = {**submitted, "posting_date": ["between", [from_date, to_date]]}
    restaurant_sale = {"is_return": 0, "restaurant_order": ["is", "set"]}
    sales = _get_sale_names({**period, **restaurant_sale}, branch)
    returns = frappe.get_list(
        INVOICE, filters={**period, "is_return": 1, "return_against": ["is", "set"]},
        fields=["name", "return_against"], limit_page_length=0,
    )

    # A credit note can refer to a sale from a prior period and does not copy restaurant_order.
    original_names = sorted({row.return_against for row in returns} - set(sales))
    eligible_originals = set(sales)
    for offset in range(0, len(original_names), BATCH_SIZE):
        eligible_originals.update(_get_sale_names({
            **submitted, **restaurant_sale,
            "name": ["in", original_names[offset:offset + BATCH_SIZE]],
        }, branch))
    invoice_returns = dict.fromkeys(sales, False)
    invoice_returns.update({row.name: True for row in returns if row.return_against in eligible_originals})
    return invoice_returns


def _rank_items(invoice_returns, item_group, currency):
    totals = {}
    invoices = list(invoice_returns)
    combo_prefixes = tuple({
        COMBO_DESCRIPTION.partition("{0}")[0],
        _(COMBO_DESCRIPTION).partition("{0}")[0],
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
            fields=["parent", "item_code", "item_name", "stock_uom", "stock_qty", "base_net_amount", "rate", "description"],
            order_by="name asc", limit_page_length=0,
        )
        for line in lines:
            if not flt(line.rate) and not flt(line.base_net_amount) and (line.description or "").startswith(combo_prefixes):
                continue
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
