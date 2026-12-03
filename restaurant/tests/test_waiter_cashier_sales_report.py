from datetime import date
from unittest import TestCase
from unittest.mock import patch

import frappe

from restaurant.restaurant.report.ventas_por_mesero_y_cajero import ventas_por_mesero_y_cajero as report

FILTERS = frappe._dict(company="Restaurante", branch=None, role=None, pos_opening_shift=None)


def sale(name, amount, owner="caja@leaf", waiter=None, order=None, tip=0, shift="TURNO-1"):
    return frappe._dict(
        name=name, owner=owner, base_grand_total=amount, restaurant_order=order or name,
        waiter=waiter, waiter_name={"EMP-1": "Ana", "EMP-2": "Luis"}.get(waiter), tip_amount=tip, shift=shift,
    )


class TestWaiterCashierSalesReport(TestCase):
    def totals(self, sales, **filters):
        with (
            patch.object(report, "restaurant_sales", return_value=sales),
            patch.object(report, "get_fullname", side_effect=lambda user: {"caja@leaf": "María"}.get(user, user)),
        ):
            rows = report._staff_totals(frappe._dict({**FILTERS, **filters}), date(2026, 11, 1), date(2026, 11, 30))
        return {(row["role"], row["employee_name"]): row for row in rows}

    def test_waiter_gets_the_sale_and_fast_checkout_goes_to_the_cashier(self):
        rows = self.totals([
            sale("F1", 100, waiter="EMP-1"), sale("F2", 50, waiter="EMP-1"),
            sale("F3", 80), sale("F4", 20, owner="caja@leaf", waiter="EMP-2"),
        ])

        self.assertEqual(rows[("Mesero", "Ana")]["amount"], 150)
        self.assertEqual(rows[("Mesero", "Luis")]["amount"], 20)
        self.assertEqual(rows[("Cajero", "María")]["amount"], 80)
        self.assertEqual(sum(row["amount"] for row in rows.values()), 250)

    def test_split_bill_tip_counts_once(self):
        rows = self.totals([
            sale("F1", 60, waiter="EMP-1", order="ORD-1", tip=10),
            sale("F2", 40, waiter="EMP-1", order="ORD-1", tip=10),
        ])
        self.assertEqual(rows[("Mesero", "Ana")]["tip_amount"], 10)
        self.assertEqual(rows[("Mesero", "Ana")]["order_count"], 2)

    def test_role_and_shift_filters(self):
        sales = [sale("F1", 100, waiter="EMP-1"), sale("F2", 80), sale("F3", 30, waiter="EMP-1", shift="TURNO-2")]
        self.assertEqual(list(self.totals(sales, role="Cajero")), [("Cajero", "María")])
        self.assertEqual(self.totals(sales, pos_opening_shift="TURNO-2")[("Mesero", "Ana")]["amount"], 30)

    def test_summary_counts_roles_and_best_seller(self):
        rows = [
            {"employee_name": "Ana", "role": "Mesero", "amount": 300, "order_count": 3},
            {"employee_name": "María", "role": "Cajero", "amount": 100, "order_count": 2},
        ]
        summary = {entry["key"]: entry for entry in report._summary(rows, [])}

        self.assertEqual(summary["amount"]["value"], 400)
        self.assertEqual(summary["ticket"]["value"], 80)
        self.assertEqual(summary["staff"]["detail"], {"Mesero": 1, "Cajero": 1})
        self.assertEqual(summary["best"]["value"], "Ana")
