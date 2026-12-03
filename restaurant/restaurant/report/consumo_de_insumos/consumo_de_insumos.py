from decimal import Decimal

import frappe
from frappe import _

from restaurant.restaurant.report.sales import BATCH_SIZE, INVOICE, get_invoice_returns
from restaurant.restaurant.report.sales_period import get_sales_period

LEDGER = "Stock Ledger Entry"


def execute(filters=None):
    filters, from_date, to_date = get_sales_period(filters)
    if filters.warehouse:
        if not frappe.has_permission("Warehouse", "read", doc=filters.warehouse):
            frappe.throw(_("No tienes permiso para consultar este almacén."), frappe.PermissionError)
        if frappe.get_cached_value("Warehouse", filters.warehouse, "company") != filters.company:
            frappe.throw(_("Selecciona un almacén de la empresa consultada."))
    if filters.item_code and not frappe.has_permission("Item", "read", doc=filters.item_code):
        frappe.throw(_("No tienes permiso para consultar este insumo."), frappe.PermissionError)

    invoice_returns = get_invoice_returns(filters.company, from_date, to_date, filters.branch)
    currency = frappe.get_cached_value("Company", filters.company, "default_currency")
    movements = _get_inventory_movements(filters, from_date, to_date, invoice_returns)
    rows = _summarize(movements, invoice_returns, currency)
    columns = [
        {"fieldname": "item_code", "label": _("Código"), "fieldtype": "Link", "options": "Item", "width": 150},
        {"fieldname": "item_name", "label": _("Insumo"), "fieldtype": "Data", "width": 210},
        {"fieldname": "warehouse", "label": _("Almacén"), "fieldtype": "Link", "options": "Warehouse", "width": 160},
        {"fieldname": "stock_uom", "label": _("Unidad"), "fieldtype": "Link", "options": "UOM", "width": 105},
        {"fieldname": "issued_qty", "label": _("Salidas"), "fieldtype": "Float", "width": 110, "total": "sum", "total_by": "stock_uom"},
        {"fieldname": "returned_qty", "label": _("Devuelto al almacén"), "fieldtype": "Float", "width": 160, "total": "sum", "total_by": "stock_uom"},
        {"fieldname": "net_qty", "label": _("Consumo neto"), "fieldtype": "Float", "width": 135, "total": "sum", "total_by": "stock_uom"},
        {"fieldname": "amount", "label": _("Costo neto"), "fieldtype": "Currency", "options": "currency", "width": 135, "total": "sum"},
        {"fieldname": "currency", "label": _("Moneda"), "fieldtype": "Link", "options": "Currency", "width": 95, "hidden": 1},
    ]
    return columns, rows, _(
        "Incluye salidas por ventas confirmadas y reingresos por devoluciones del restaurante al costo de inventario."
    )


def _get_inventory_movements(filters, from_date, to_date, invoice_returns):
    criteria = {
        "company": filters.company,
        "posting_date": ["between", [from_date, to_date]],
        "voucher_type": INVOICE,
        "is_cancelled": 0,
        "actual_qty": ["!=", 0],
    }
    if filters.warehouse:
        criteria["warehouse"] = filters.warehouse
    if filters.item_code:
        criteria["item_code"] = filters.item_code
    names = sorted(invoice_returns)
    for offset in range(0, len(names), BATCH_SIZE):
        yield from frappe.get_list(
            LEDGER, filters={**criteria, "voucher_no": ["in", names[offset:offset + BATCH_SIZE]]},
            fields=[
                "voucher_no", "item_code", "item_code.item_name as item_name", "warehouse",
                "stock_uom", "item_code.stock_uom as item_uom", "actual_qty", "stock_value_difference",
            ],
            limit_page_length=0,
        )


def _summarize(movements, invoice_returns, currency):
    totals = {}
    for movement in movements:
        is_return = invoice_returns[movement.voucher_no]
        qty = Decimal(str(movement.actual_qty))
        if (not is_return and qty >= 0) or (is_return and qty <= 0):
            continue
        key = (movement.item_code, movement.warehouse, movement.stock_uom or movement.item_uom)
        total = totals.setdefault(key, {
            "item_code": key[0], "item_name": movement.item_name or key[0], "warehouse": key[1],
            "stock_uom": key[2], "issued_qty": Decimal(0), "returned_qty": Decimal(0),
            "amount": Decimal(0), "currency": currency,
        })
        if is_return:
            total["returned_qty"] += qty
        else:
            total["issued_qty"] -= qty
        total["amount"] -= Decimal(str(movement.stock_value_difference or 0))

    rows = []
    for total in totals.values():
        rows.append({
            **total,
            "issued_qty": float(total["issued_qty"]),
            "returned_qty": float(total["returned_qty"]),
            "net_qty": float(total["issued_qty"] - total["returned_qty"]),
            "amount": float(total["amount"]),
        })
    rows.sort(key=lambda row: (-abs(row["amount"]), row["item_code"], row["warehouse"], row["stock_uom"] or ""))
    return rows
