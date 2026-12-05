"""Ventas por producto detallado: units, revenue, cost, margin and trend of each product.

Sales come from the same native invoices as Ventas por producto. Cost comes from native data only:
- products with inventory: the real stock value of each sale in the Stock Ledger (the average
  inventory cost when the invoice did not move stock);
- dishes with a recipe (Product Bundle): quantity of each ingredient x its inventory cost;
- anything else, or an ingredient without cost: no cost ("Sin costo"), left out of the margin.
"""

from collections import defaultdict
from datetime import timedelta

import frappe
from frappe import _
from frappe.utils import flt, getdate

from restaurant.restaurant.report.sales import BATCH_SIZE, INVOICE, get_invoice_returns
from restaurant.restaurant.report.sales_period import get_sales_period
from restaurant.restaurant.report.ventas_por_producto.ventas_por_producto import sale_lines

TREND_POINTS = 6


def execute(filters=None):
    filters, from_date, to_date = get_sales_period(filters)
    currency = frappe.get_cached_value("Company", filters.company, "default_currency")
    current = _product_totals(filters, from_date, to_date, with_trend=True)
    previous_to = from_date - timedelta(days=1)
    previous_from = previous_to - (to_date - from_date)
    previous = _product_totals(filters, previous_from, previous_to)

    rows = []
    for code, total in current.items():
        previous_quantity = previous.get(code, {}).get("quantity", 0.0)
        rows.append({
            **total,
            "currency": currency,
            "margin": _margin(total["amount"], total["cost"]),
            "previous_quantity": previous_quantity,
            "trend": _change(total["quantity"], previous_quantity),
        })
    rows.sort(key=lambda row: (-row["quantity"], -row["amount"], row["item_name"]))

    columns = [
        {"fieldname": "item_code", "label": _("Código"), "fieldtype": "Link", "options": "Item", "width": 140},
        {"fieldname": "item_name", "label": _("Producto"), "fieldtype": "Data", "width": 230},
        {"fieldname": "item_group", "label": _("Categoría"), "fieldtype": "Link", "options": "Item Group", "width": 160},
        {"fieldname": "stock_uom", "label": _("Unidad"), "fieldtype": "Link", "options": "UOM", "width": 120},
        {"fieldname": "quantity", "label": _("Unidades"), "fieldtype": "Float", "width": 110, "total": "sum", "total_by": "stock_uom"},
        {"fieldname": "amount", "label": _("Ingresos sin ISV"), "fieldtype": "Currency", "options": "currency", "width": 150, "total": "sum"},
        {"fieldname": "cost", "label": _("Costo"), "fieldtype": "Currency", "options": "currency", "width": 130, "total": "sum"},
        {"fieldname": "margin", "label": _("Margen %"), "fieldtype": "Percent", "width": 110},
        {"fieldname": "trend", "label": _("Tendencia %"), "fieldtype": "Percent", "width": 120},
        {"fieldname": "currency", "label": _("Moneda"), "fieldtype": "Link", "options": "Currency", "width": 90, "hidden": 1},
    ]
    summary = _summary(rows, previous)
    message = _("Ingresos sin ISV. Costo: inventario real de cada venta o receta (Product Bundle) al costo de inventario; "
                "sin costo cuando no hay receta o un ingrediente no tiene costo. La tendencia compara las unidades con el período anterior.")
    return columns, rows, message, None, summary


def _product_totals(filters, from_date, to_date, with_trend=False):
    invoice_returns = get_invoice_returns(filters.company, from_date, to_date, filters.branch)
    lines = list(sale_lines(invoice_returns, filters.item_group, extra_fields=("name", "item_group")))
    items = _item_details({line.item_code for line in lines})
    stock_codes = {code for code, item in items.items() if item.is_stock_item}
    stock_costs = _stock_costs([line.name for line in lines if line.item_code in stock_codes])
    # Invoices that did not move stock have no ledger cost: those lines use the average inventory cost.
    stock_unit_costs = _inventory_unit_costs(stock_codes, filters.company)
    recipe_costs = _recipe_unit_costs(set(items) - stock_codes, filters.company)
    dates = _invoice_dates(list(invoice_returns)) if with_trend else {}
    span = (to_date - from_date).days + 1

    totals = {}
    for line in lines:
        item = items[line.item_code]
        total = totals.setdefault(line.item_code, {
            "item_code": line.item_code, "item_name": line.item_name or line.item_code,
            "item_group": line.item_group or item.item_group, "stock_uom": line.stock_uom, "image": item.image,
            "quantity": 0.0, "amount": 0.0, "cost": 0.0, "trend_points": [0.0] * TREND_POINTS,
        })
        quantity = flt(line.stock_qty)
        total["quantity"] += quantity
        total["amount"] += flt(line.base_net_amount)
        if not item.is_stock_item:
            line_cost = _times(recipe_costs.get(line.item_code), quantity)
        elif line.name in stock_costs:
            line_cost = stock_costs[line.name]
        else:
            line_cost = _times(stock_unit_costs.get(line.item_code), quantity)
        # One line without cost makes the product's cost unknown instead of understating it.
        total["cost"] = None if line_cost is None or total["cost"] is None else total["cost"] + line_cost
        if with_trend and line.parent in dates:
            point = min((getdate(dates[line.parent]) - from_date).days * TREND_POINTS // span, TREND_POINTS - 1)
            total["trend_points"][point] += quantity
    return totals


def _item_details(codes):
    return {
        item.name: item for item in frappe.get_all(
            "Item", filters={"name": ["in", list(codes) or [""]]},
            fields=["name", "item_group", "image", "is_stock_item"],
        )
    }


def _stock_costs(line_names):
    """Real cost of each stock line: the stock value it took out (or brought back) in the ledger."""
    costs = {}
    for offset in range(0, len(line_names), BATCH_SIZE):
        for entry in frappe.get_all(
            "Stock Ledger Entry",
            filters={
                "voucher_type": INVOICE, "voucher_detail_no": ["in", line_names[offset:offset + BATCH_SIZE]],
                "is_cancelled": 0,
            },
            fields=["voucher_detail_no", "stock_value_difference"],
        ):
            costs[entry.voucher_detail_no] = costs.get(entry.voucher_detail_no, 0.0) - flt(entry.stock_value_difference)
    return costs


def _recipe_unit_costs(item_codes, company):
    """Cost of one unit of each dish from its recipe (Product Bundle), or None when it cannot be known."""
    if not item_codes:
        return {}
    recipes = defaultdict(list)
    for row in frappe.get_all(
        "Product Bundle Item",
        filters={"parenttype": "Product Bundle", "parent": ["in", list(item_codes)]},
        fields=["parent", "item_code", "qty"],
    ):
        recipes[row.parent].append(row)
    ingredient_costs = _inventory_unit_costs({row.item_code for rows in recipes.values() for row in rows}, company)
    costs = {}
    for dish, ingredients in recipes.items():
        unit_costs = [ingredient_costs.get(row.item_code) for row in ingredients]
        costs[dish] = None if any(not cost for cost in unit_costs) else sum(
            flt(row.qty) * cost for row, cost in zip(ingredients, unit_costs)
        )
    return costs


def _inventory_unit_costs(item_codes, company):
    """Average inventory cost per unit of each ingredient in the company's warehouses."""
    if not item_codes:
        return {}
    warehouses = frappe.get_all("Warehouse", filters={"company": company, "is_group": 0}, pluck="name")
    stock = defaultdict(lambda: [0.0, 0.0])
    for bin_row in frappe.get_all(
        "Bin", filters={"item_code": ["in", list(item_codes)], "warehouse": ["in", warehouses or [""]]},
        fields=["item_code", "actual_qty", "stock_value", "valuation_rate"],
    ):
        stock[bin_row.item_code][0] += flt(bin_row.actual_qty)
        stock[bin_row.item_code][1] += flt(bin_row.stock_value)
    fallback = dict(frappe.get_all("Item", filters={"name": ["in", list(item_codes)]}, fields=["name", "valuation_rate"], as_list=True))
    return {
        code: (stock[code][1] / stock[code][0]) if stock[code][0] > 0 and stock[code][1] > 0 else flt(fallback.get(code)) or None
        for code in item_codes
    }


def _invoice_dates(names):
    dates = {}
    for offset in range(0, len(names), BATCH_SIZE):
        dates.update(frappe.get_all(
            INVOICE, filters={"name": ["in", names[offset:offset + BATCH_SIZE]]}, fields=["name", "posting_date"], as_list=True,
        ))
    return dates


def _times(unit_cost, quantity):
    return None if unit_cost is None else unit_cost * quantity


def _margin(amount, cost):
    return None if cost is None or not amount else (amount - cost) * 100 / amount


def _change(current, previous):
    return None if not previous else (current - previous) * 100 / abs(previous)


def _summary(rows, previous):
    """Native report summary (also shown in the full report view) with the previous period."""
    def totals(products):
        with_cost = [product for product in products if product["cost"] is not None]
        revenue = sum(product["amount"] for product in with_cost)
        return {
            "quantity": sum(product["quantity"] for product in products),
            "amount": sum(product["amount"] for product in products),
            "margin": _margin(revenue, sum(product["cost"] for product in with_cost)) if with_cost else None,
        }

    now, before = totals(rows), totals(list(previous.values()))
    leader = rows[0] if rows else None
    return [
        {"key": "quantity", "label": _("Unidades vendidas"), "value": now["quantity"], "previous": before["quantity"], "datatype": "Float"},
        {"key": "amount", "label": _("Ingresos (ventas)"), "value": now["amount"], "previous": before["amount"], "datatype": "Currency"},
        {"key": "leader", "label": _("Producto líder"), "value": leader["item_name"] if leader else "—", "datatype": "Data",
         "detail": {"quantity": leader["quantity"], "amount": leader["amount"]} if leader else None},
        {"key": "margin", "label": _("Margen promedio"), "value": now["margin"], "previous": before["margin"], "datatype": "Percent"},
    ]
