from unittest import TestCase
from unittest.mock import patch

import frappe

from restaurant.restaurant.report import sales, sales_period
from restaurant.restaurant.report.ventas_por_modalidad import ventas_por_modalidad as report


class TestModalitySalesReport(TestCase):
    def test_uses_the_pos_modality_names_with_order_fallback_and_averages_sales(self):
        def invoice(modality, amount, order_modality=None, branch="Centro"):
            return frappe._dict(
                restaurant_service_type=modality, order_service_type=order_modality,
                base_grand_total=amount, order_branch=branch,
            )

        invoices = [
            invoice("Comer en el local", 90, "Para llevar"),
            invoice("Comer en el local", 30),
            invoice(None, 75, "Entrega"),
            invoice("Para llevar", 20),
            invoice(None, 10),
            invoice("Entrega", 200, branch="Norte"),
        ]
        filters = {"company": "Restaurant", "from_date": "2026-11-01", "to_date": "2026-11-30", "branch": "Centro"}
        with (
            patch.object(report, "_", side_effect=lambda message: message),
            patch.object(sales, "_", side_effect=lambda message: message),
            patch.object(frappe, "has_permission", return_value=True),
            patch.object(sales_period, "check_readable_link"),
            patch.object(frappe, "get_cached_value", return_value="HNL"),
            patch.object(frappe, "get_list", return_value=invoices) as get_list,
        ):
            _, rows, _ = report.execute(filters)

        self.assertEqual(
            [(row["modality"], row["amount"], row["invoice_count"], row["average_ticket"]) for row in rows],
            [("Comer en el local", 120, 2, 60), ("Entrega", 75, 1, 75), ("Para llevar", 20, 1, 20), ("Sin modalidad", 10, 1, 10)],
        )
        query = get_list.call_args.kwargs
        self.assertEqual(query["filters"]["docstatus"], 1)
        self.assertEqual(query["filters"]["is_return"], 0)
        self.assertIn("restaurant_order.branch as order_branch", query["fields"])
