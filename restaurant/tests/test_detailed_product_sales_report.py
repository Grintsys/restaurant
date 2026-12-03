from datetime import date
from unittest import TestCase
from unittest.mock import patch

import frappe

from restaurant.restaurant.report.ventas_por_producto_detallado import ventas_por_producto_detallado as report

FILTERS = frappe._dict(company="Restaurante", branch=None, item_group=None)


def line(name, item_code, quantity, amount, parent="SALE-1"):
    return frappe._dict(
        name=name, parent=parent, item_code=item_code, item_name=item_code, item_group="Menú",
        stock_uom="Unidad", stock_qty=quantity, base_net_amount=amount,
    )


def item(code, is_stock_item):
    return frappe._dict(name=code, item_group="Menú", image=None, is_stock_item=is_stock_item)


class TestDetailedProductSalesReport(TestCase):
    def totals(self, lines, items, stock_costs=None, stock_unit_costs=None, recipe_costs=None):
        with (
            patch.object(report, "get_invoice_returns", return_value={"SALE-1": False}),
            patch.object(report, "sale_lines", return_value=lines),
            patch.object(report, "_item_details", return_value={entry.name: entry for entry in items}),
            patch.object(report, "_stock_costs", return_value=stock_costs or {}),
            patch.object(report, "_inventory_unit_costs", return_value=stock_unit_costs or {}),
            patch.object(report, "_recipe_unit_costs", return_value=recipe_costs or {}),
        ):
            return report._product_totals(FILTERS, date(2026, 11, 1), date(2026, 11, 30))

    def test_stock_products_use_the_ledger_cost_and_dishes_their_recipe(self):
        totals = self.totals(
            [line("L1", "CERVEZA", 2, 100), line("L2", "CERVEZA", 1, 50), line("L3", "HAMBURGUESA", 3, 300)],
            [item("CERVEZA", 1), item("HAMBURGUESA", 0)],
            stock_costs={"L1": 44, "L2": 22},
            recipe_costs={"HAMBURGUESA": 40},
        )

        self.assertEqual(totals["CERVEZA"]["cost"], 66)
        self.assertEqual(totals["HAMBURGUESA"]["cost"], 120)
        self.assertEqual(report._margin(totals["CERVEZA"]["amount"], totals["CERVEZA"]["cost"]), 56)

    def test_stock_lines_without_ledger_use_the_average_inventory_cost(self):
        totals = self.totals([line("L1", "AGUA", 4, 20)], [item("AGUA", 1)], stock_unit_costs={"AGUA": 2.2})
        self.assertAlmostEqual(totals["AGUA"]["cost"], 8.8)

    def test_dishes_without_recipe_cost_have_no_cost_and_no_margin(self):
        totals = self.totals(
            [line("L1", "PIZZA", 1, 90), line("L2", "PIZZA", 1, 90)], [item("PIZZA", 0)], recipe_costs={"PIZZA": None},
        )
        self.assertIsNone(totals["PIZZA"]["cost"])
        self.assertIsNone(report._margin(180, None))

    def test_recipe_cost_needs_every_ingredient_with_cost(self):
        ingredients = [
            frappe._dict(parent="HAMBURGUESA", item_code="PAN", qty=1),
            frappe._dict(parent="HAMBURGUESA", item_code="CARNE", qty=2),
            frappe._dict(parent="PIZZA", item_code="MASA", qty=1),
            frappe._dict(parent="PIZZA", item_code="QUESO", qty=1),
        ]
        with (
            patch.object(frappe, "get_all", return_value=ingredients),
            patch.object(report, "_inventory_unit_costs", return_value={"PAN": 5, "CARNE": 20, "MASA": 10, "QUESO": 0}),
        ):
            costs = report._recipe_unit_costs({"HAMBURGUESA", "PIZZA", "REFRESCO"}, "Restaurante")

        self.assertEqual(costs, {"HAMBURGUESA": 45, "PIZZA": None})

    def test_average_margin_leaves_out_products_without_cost(self):
        rows = [
            {"item_name": "Cerveza", "quantity": 10, "amount": 500, "cost": 250},
            {"item_name": "Pizza", "quantity": 4, "amount": 400, "cost": None},
        ]
        summary = {entry["key"]: entry for entry in report._summary(rows, {})}

        self.assertEqual(summary["margin"]["value"], 50)
        self.assertEqual(summary["quantity"]["value"], 14)
        self.assertEqual(summary["leader"]["value"], "Cerveza")
        self.assertIsNone(report._change(10, 0))
        self.assertEqual(report._change(12, 10), 20)
