from unittest import TestCase
from unittest.mock import patch

import frappe

from restaurant.restaurant.report import sales, sales_period
from restaurant.restaurant.report.ventas_por_producto import ventas_por_producto as report


class TestTopSellingItemsReport(TestCase):
    def test_only_returns_against_visible_restaurant_sales_are_included(self):
        returns = [
            frappe._dict(name="RETURN-CURRENT", return_against="SALE-CURRENT"),
            frappe._dict(name="RETURN-PRIOR", return_against="SALE-PRIOR"),
            frappe._dict(name="RETURN-OTHER", return_against="SALE-OTHER"),
        ]
        with patch.object(frappe, "get_list", side_effect=[[frappe._dict(name="SALE-CURRENT")], returns, [frappe._dict(name="SALE-PRIOR")]]) as get_list:
            invoices = sales.get_invoice_returns("Restaurant", "2026-11-01", "2026-11-30")

        self.assertEqual(invoices, {"SALE-CURRENT": False, "RETURN-CURRENT": True, "RETURN-PRIOR": True})
        sales_filters, return_filters, original_filters = [call.kwargs["filters"] for call in get_list.call_args_list]
        for filters in (sales_filters, return_filters, original_filters):
            self.assertEqual(filters["docstatus"], 1)
            self.assertEqual(filters["company"], "Restaurant")
        self.assertEqual(sales_filters["restaurant_order"], ["is", "set"])
        self.assertEqual(return_filters["is_return"], 1)
        self.assertEqual(original_filters["restaurant_order"], ["is", "set"])
        self.assertNotIn("posting_date", original_filters)

    def test_branch_uses_the_original_sale_for_returns(self):
        current = [
            frappe._dict(name="SALE-CENTRO", order_branch="Centro"),
            frappe._dict(name="SALE-NORTE", order_branch="Norte"),
        ]
        returns = [
            frappe._dict(name="RETURN-CENTRO", return_against="SALE-CENTRO"),
            frappe._dict(name="RETURN-NORTE", return_against="SALE-NORTE"),
            frappe._dict(name="RETURN-PRIOR", return_against="SALE-PRIOR"),
        ]
        originals = [
            frappe._dict(name="SALE-NORTE", order_branch="Norte"),
            frappe._dict(name="SALE-PRIOR", order_branch="Centro"),
        ]
        with patch.object(frappe, "get_list", side_effect=[current, returns, originals]) as get_list:
            invoices = sales.get_invoice_returns("Restaurant", "2026-11-01", "2026-11-30", "Centro")

        self.assertEqual(invoices, {"SALE-CENTRO": False, "RETURN-CENTRO": True, "RETURN-PRIOR": True})
        for call in (get_list.call_args_list[0], get_list.call_args_list[2]):
            self.assertIn("restaurant_order.branch as order_branch", call.kwargs["fields"])

    def test_rank_uses_net_quantity_and_amount_and_keeps_discounted_items(self):
        def line(item, qty, amount, rate, description="", parent="SALE"):
            return frappe._dict(
                item_code=item, item_name=item, stock_qty=qty, stock_uom="Unidad",
                base_net_amount=amount, rate=rate, description=description, parent=parent,
            )

        lines = [
            line("Bebida", 4, 40, 10),
            line("Bebida", -1, -10, 10, parent="RETURN"),
            line("Platillo", 2, 100, 50),
            line("Componente", 2, 0, 0, "Incluido en el combo Platillo"),
            line("Componente", 1, 0, 0, "Extra de Platillo"),
            line("Promoción", 1, 0, 0),
        ]
        filters = {
            "company": "Restaurant", "from_date": "2026-11-01", "to_date": "2026-11-30",
            "item_group": "Menú",
        }
        with (
            patch.object(report, "_", side_effect=lambda message: message),
            patch.object(frappe, "has_permission", return_value=True),
            patch.object(sales_period, "check_readable_link"),
            patch.object(frappe, "get_cached_value", return_value="HNL"),
            patch.object(report, "get_invoice_returns", return_value={"SALE": False, "RETURN": True}),
            patch.object(frappe, "get_all", return_value=lines) as get_all,
        ):
            _, by_quantity, _ = report.execute(filters)
            _, by_amount, _ = report.execute({**filters, "order_by": "amount"})

        self.assertEqual(
            [(row["item_code"], row["quantity"], row["amount"]) for row in by_quantity],
            [("Bebida", 3, 30), ("Platillo", 2, 100), ("Promoción", 1, 0)],
        )
        self.assertEqual([row["item_code"] for row in by_amount], ["Platillo", "Bebida", "Promoción"])
        self.assertEqual(
            [(row["sold_quantity"], row["returned_quantity"]) for row in by_quantity],
            [(4, 1), (2, 0), (1, 0)],
        )
        self.assertEqual(get_all.call_args.kwargs["filters"]["item_group"], "Menú")
        self.assertEqual(get_all.call_args.kwargs["filters"]["parent"], ["in", ["SALE", "RETURN"]])
