from datetime import date
from decimal import Decimal
from unittest import TestCase
from unittest.mock import patch

import frappe

from restaurant.restaurant.report import sales, sales_period
from restaurant.restaurant.report.ventas_por_día import ventas_por_día as report


class TestDailySalesReport(TestCase):
    def test_inclusive_daily_range_and_averages_by_branch(self):
        def invoice(day, amount, branch="Centro"):
            return frappe._dict(posting_date=day, base_grand_total=amount, order_branch=branch)

        invoices = [
            invoice(date(2026, 11, 28), Decimal("10.25")),
            invoice(date(2026, 11, 28), Decimal("17.15")),
            invoice(date(2026, 11, 29), Decimal("11.00"), "Norte"),
            invoice(date(2026, 11, 30), Decimal("20.00")),
        ]
        filters = {"company": "Restaurant", "from_date": "2026-11-27", "to_date": "2026-11-30", "branch": "Centro"}
        with (
            patch.object(report, "_", side_effect=lambda message: message),
            patch.object(sales, "_", side_effect=lambda message: message),
            patch.object(frappe, "has_permission", return_value=True),
            patch.object(sales_period, "check_readable_link"),
            patch.object(frappe, "get_cached_value", return_value="HNL"),
            patch.object(frappe, "get_list", return_value=invoices) as get_list,
        ):
            _, rows, _ = report.execute(filters)
            _, empty, _ = report.execute({**filters, "branch": "Sur"})

        self.assertEqual(
            [(row["date"].isoformat(), row["amount"], row["invoice_count"], row["average_ticket"]) for row in rows],
            [("2026-11-27", 0, 0, None), ("2026-11-28", 27.4, 2, 13.7),
             ("2026-11-29", 0, 0, None), ("2026-11-30", 20, 1, 20)],
        )
        self.assertEqual(empty, [])
        self.assertEqual(get_list.call_args.kwargs["filters"]["docstatus"], 1)
        self.assertEqual(get_list.call_args.kwargs["filters"]["is_return"], 0)

    def test_modality_filter_uses_the_pos_name_with_order_fallback(self):
        def invoice(day, amount, modality=None, order_modality=None):
            return frappe._dict(
                posting_date=day, base_grand_total=amount,
                restaurant_service_type=modality, order_service_type=order_modality,
            )

        invoices = [
            invoice(date(2026, 11, 28), Decimal("50"), "Para llevar"),
            invoice(date(2026, 11, 28), Decimal("30"), None, "Para llevar"),
            invoice(date(2026, 11, 28), Decimal("99"), "Comer en el local"),
        ]
        filters = {"company": "Restaurant", "from_date": "2026-11-28", "to_date": "2026-11-28", "service_type": "Para llevar"}
        with (
            patch.object(report, "_", side_effect=lambda message: message),
            patch.object(sales, "_", side_effect=lambda message: message),
            patch.object(frappe, "has_permission", return_value=True),
            patch.object(sales_period, "check_readable_link"),
            patch.object(frappe, "get_cached_value", return_value="HNL"),
            patch.object(frappe, "get_list", return_value=invoices) as get_list,
        ):
            _, rows, _ = report.execute(filters)
            with self.assertRaises(frappe.ValidationError):
                report.execute({**filters, "service_type": "Salón"})

        self.assertEqual([(row["amount"], row["invoice_count"]) for row in rows], [(80, 2)])
        sales_query = get_list.call_args_list[0].kwargs
        self.assertIn("restaurant_order.service_type as order_service_type", sales_query["fields"])
