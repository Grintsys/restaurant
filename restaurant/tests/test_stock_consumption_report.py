from datetime import date
from unittest import TestCase
from unittest.mock import patch

import frappe

from restaurant.restaurant.report.consumo_de_insumos import consumo_de_insumos as report


class TestStockConsumptionReport(TestCase):
    def test_uses_inventory_units_and_offsets_only_stock_returned(self):
        def movement(voucher, quantity, value, warehouse="Cocina", unit="Kg", **fields):
            return frappe._dict({
                "voucher_no": voucher, "item_code": "ARROZ", "item_name": "Arroz", "warehouse": warehouse,
                "stock_uom": unit, "item_uom": "Kg", "actual_qty": quantity, "stock_value_difference": value,
                **fields,
            })

        rows = report._summarize([
            movement("SALE", -1.25, -75),
            movement("SALE", -0.25, -10, unit=None),
            movement("RETURN", 0.25, 12.5),
            movement("RETURN", -0.5, -50),
            movement("SALE", 0.25, 7),
            movement("SALE", -2, -30, warehouse="Bodega"),
            movement("RETURN", 1, 19, item_code="CAFE", item_name="Café"),
        ], {"SALE": False, "RETURN": True}, "HNL")

        self.assertEqual([(row["item_code"], row["warehouse"], row["stock_uom"], row["issued_qty"],
                           row["returned_qty"], row["net_qty"], row["amount"]) for row in rows], [
            ("ARROZ", "Cocina", "Kg", 1.5, 0.25, 1.25, 72.5),
            ("ARROZ", "Bodega", "Kg", 2, 0, 2, 30),
            ("CAFE", "Cocina", "Kg", 0, 1, -1, -19),
        ])

    def test_ledger_query_limits_movements_to_permitted_sales_and_selected_filters(self):
        filters = frappe._dict(company="Restaurant", warehouse="Cocina", item_code="ARROZ")
        start, end = date(2026, 11, 1), date(2026, 11, 29)
        with patch("frappe.get_list", return_value=[]) as get_list:
            list(report._get_inventory_movements(filters, start, end, {"RETURN": True, "SALE": False}))
            self.assertFalse(list(report._get_inventory_movements(filters, start, end, {})))
        get_list.assert_called_once()
        self.assertEqual(get_list.call_args.args, ("Stock Ledger Entry",))
        self.assertEqual(get_list.call_args.kwargs["filters"], {
            "company": "Restaurant", "warehouse": "Cocina", "item_code": "ARROZ",
            "posting_date": ["between", [start, end]], "voucher_type": "Sales Invoice",
            "is_cancelled": 0, "actual_qty": ["!=", 0], "voucher_no": ["in", ["RETURN", "SALE"]],
        })
