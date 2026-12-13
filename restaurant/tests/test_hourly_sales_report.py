from datetime import timedelta
from decimal import Decimal
from unittest import TestCase
from unittest.mock import patch

import frappe

from restaurant.restaurant.report import sales, sales_period
from restaurant.restaurant.report.ventas_por_hora import ventas_por_hora as report


class TestHourlySalesReport(TestCase):
    def test_counts_submitted_restaurant_sales_by_billing_hour_and_branch(self):
        invoices = [
            frappe._dict(posting_time=timedelta(), base_grand_total=Decimal("12.70"), order_branch="Centro"),
            frappe._dict(posting_time="00:59:59", base_grand_total=Decimal("8.35"), order_branch="Centro"),
            frappe._dict(posting_time="02:00:00", base_grand_total=20, order_branch="Centro"),
            frappe._dict(posting_time="09:00:00", base_grand_total=100, order_branch="Norte"),
            frappe._dict(posting_time=None, base_grand_total=50, order_branch="Centro"),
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
            [(row["period"], row["amount"], row["invoice_count"]) for row in rows],
            [("00:00–01:00", 21.05, 2), ("01:00–02:00", 0, 0), ("02:00–03:00", 20, 1)],
        )
        self.assertEqual([row["average_ticket"] for row in rows], [10.525, None, 20])
        query = get_list.call_args.kwargs
        self.assertEqual(query["filters"]["docstatus"], 1)
        self.assertEqual(query["filters"]["is_return"], 0)
        self.assertEqual(query["filters"]["restaurant_order"], ["is", "set"])
        self.assertIn("restaurant_order.branch as order_branch", query["fields"])
