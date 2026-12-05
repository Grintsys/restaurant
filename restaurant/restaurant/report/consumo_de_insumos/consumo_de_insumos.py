from datetime import timedelta
from collections import defaultdict
from decimal import Decimal

import frappe
from frappe import _
from frappe.utils import flt
from frappe.utils.nestedset import get_descendants_of

from restaurant.restaurant.report.sales import BATCH_SIZE, INVOICE, get_invoice_returns
from restaurant.restaurant.report.sales_period import get_sales_period

LEDGER = "Stock Ledger Entry"
REPORT = "Consumo de insumos"


def execute(filters=None):
    filters, from_date, to_date = _check_filters(filters)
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


def _check_filters(filters):
    filters, from_date, to_date = get_sales_period(filters)
    if filters.warehouse:
        if not frappe.has_permission("Warehouse", "read", doc=filters.warehouse):
            frappe.throw(_("No tienes permiso para consultar este almacén."), frappe.PermissionError)
        if frappe.get_cached_value("Warehouse", filters.warehouse, "company") != filters.company:
            frappe.throw(_("Selecciona un almacén de la empresa consultada."))
    if filters.item_code and not frappe.has_permission("Item", "read", doc=filters.item_code):
        frappe.throw(_("No tienes permiso para consultar este insumo."), frappe.PermissionError)
    if filters.item_group and not frappe.has_permission("Item Group", "read", doc=filters.item_group):
        frappe.throw(_("No tienes permiso para consultar esta categoría."), frappe.PermissionError)
    return filters, from_date, to_date


def _group_items(item_group):
    """Stock items of a category and its subcategories."""
    groups = [item_group, *get_descendants_of("Item Group", item_group)]
    return frappe.get_all("Item", filters={"item_group": ["in", groups], "is_stock_item": 1}, pluck="name")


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
    elif filters.item_group:
        criteria["item_code"] = ["in", _group_items(filters.item_group) or [""]]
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


@frappe.whitelist()
def get_inventory_overview(filters):
    """Stock items (insumos) with existence, minimum level, period consumption and value, plus the
    comparison against the previous period of the same length. Everything comes from native ERPNext
    data: Item, Bin, Item Reorder and the Stock Ledger."""
    if not frappe.get_doc("Report", REPORT).is_permitted():
        frappe.throw(_("No tienes permiso para consultar este reporte."), frappe.PermissionError)
    filters, from_date, to_date = _check_filters(frappe.parse_json(filters))
    warehouses = [filters.warehouse] if filters.warehouse else frappe.get_all(
        "Warehouse", filters={"company": filters.company, "is_group": 0}, pluck="name",
    )
    item_filters = {"is_stock_item": 1, "disabled": 0}
    if filters.item_code:
        item_filters["name"] = filters.item_code
    elif filters.item_group:
        item_filters["name"] = ["in", _group_items(filters.item_group) or [""]]
    items = frappe.get_list(
        "Item", filters=item_filters, fields=["name", "item_name", "item_group", "stock_uom", "image"],
        order_by="item_name asc", limit_page_length=0,
    )
    codes = [item.name for item in items]

    stock = defaultdict(lambda: {"qty": 0.0, "value": 0.0})
    minimum = defaultdict(float)
    if codes and warehouses:
        for bin_row in frappe.get_list(
            "Bin", filters={"item_code": ["in", codes], "warehouse": ["in", warehouses]},
            fields=["item_code", "actual_qty", "stock_value"], limit_page_length=0,
        ):
            stock[bin_row.item_code]["qty"] += flt(bin_row.actual_qty)
            stock[bin_row.item_code]["value"] += flt(bin_row.stock_value)
        # Native minimum level: Item > Inventario > Reabastecimiento automático (Item Reorder).
        for reorder in frappe.get_all(
            "Item Reorder",
            filters={"parenttype": "Item", "parent": ["in", codes], "warehouse": ["in", warehouses]},
            fields=["parent", "warehouse_reorder_level"],
        ):
            minimum[reorder.parent] += flt(reorder.warehouse_reorder_level)

    period_rows = execute(filters)[1]
    consumption = defaultdict(lambda: {"qty": 0.0, "amount": 0.0})
    for row in period_rows:
        consumption[row["item_code"]]["qty"] += row["net_qty"]
        consumption[row["item_code"]]["amount"] += row["amount"]
    previous_to = from_date - timedelta(days=1)
    previous_from = previous_to - (to_date - from_date)
    previous_rows = execute({**filters, "from_date": previous_from, "to_date": previous_to})[1]

    rows = []
    for item in items:
        qty, value = stock[item.name]["qty"], stock[item.name]["value"]
        has_minimum = item.name in minimum
        status = _stock_status(qty, minimum[item.name] if has_minimum else None)
        rows.append({
            "item_code": item.name, "item_name": item.item_name, "item_group": item.item_group,
            "stock_uom": item.stock_uom, "image": item.image,
            "actual_qty": qty, "minimum_qty": minimum[item.name] if has_minimum else None,
            "consumed_qty": consumption[item.name]["qty"], "consumed_amount": consumption[item.name]["amount"],
            "stock_value": value, "unit_cost": value / qty if qty else None, "status": status,
        })

    return {
        "items": rows,
        "currency": frappe.get_cached_value("Company", filters.company, "default_currency"),
        "inventory_value": _stock_value_on(codes, warehouses, to_date),
        "previous_inventory_value": _stock_value_on(codes, warehouses, previous_to),
        "consumed_amount": sum(row["amount"] for row in period_rows),
        "previous_consumed_amount": sum(row["amount"] for row in previous_rows),
        "previous_period": [previous_from, previous_to],
    }


def _stock_status(qty, minimum):
    """En stock, Bajo stock (at or under the minimum), Sin existencia or Sin nivel mínimo."""
    if minimum is not None and qty <= minimum:
        return "Bajo stock"
    if qty <= 0:
        return "Sin existencia"
    return "En stock" if minimum is not None else "Sin nivel mínimo"


def get_excel_details(filters):
    """Second sheet of the Excel download: the inventory shown on the Reportes page."""
    overview = get_inventory_overview(filters)
    columns = [
        {"fieldname": "item_code", "label": _("Código"), "fieldtype": "Link"},
        {"fieldname": "item_name", "label": _("Insumo"), "fieldtype": "Data"},
        {"fieldname": "item_group", "label": _("Categoría"), "fieldtype": "Data"},
        {"fieldname": "stock_uom", "label": _("Unidad"), "fieldtype": "Data"},
        {"fieldname": "actual_qty", "label": _("Existencia actual"), "fieldtype": "Float", "total": "sum", "total_by": "stock_uom"},
        {"fieldname": "minimum_qty", "label": _("Nivel mínimo"), "fieldtype": "Float"},
        {"fieldname": "consumed_qty", "label": _("Consumo del período"), "fieldtype": "Float", "total": "sum", "total_by": "stock_uom"},
        {"fieldname": "consumed_amount", "label": _("Costo consumido"), "fieldtype": "Currency", "total": "sum"},
        {"fieldname": "stock_value", "label": _("Valor del inventario (costo)"), "fieldtype": "Currency", "total": "sum"},
        {"fieldname": "status", "label": _("Estado"), "fieldtype": "Data"},
    ]
    return {
        "title": _("Inventario de insumos"),
        "columns": columns,
        "rows": overview["items"],
        "message": _("Existencia y valor actuales por almacén. El nivel mínimo es el de Reabastecimiento automático del artículo."),
    }


def _stock_value_on(codes, warehouses, posting_date):
    """Inventory value at the end of a date: the native ledger sum of stock value changes up to it."""
    if not codes or not warehouses:
        return 0.0
    totals = frappe.get_list(
        LEDGER,
        filters={
            "item_code": ["in", codes], "warehouse": ["in", warehouses],
            "posting_date": ["<=", posting_date], "is_cancelled": 0,
        },
        fields=["sum(stock_value_difference) as value"],
    )
    return flt(totals[0].value) if totals else 0.0
