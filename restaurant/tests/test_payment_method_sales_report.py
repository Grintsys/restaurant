from datetime import date
from unittest import TestCase
from unittest.mock import patch

import frappe

from restaurant.restaurant.report.ventas_por_método_de_pago import ventas_por_método_de_pago as report

METHODS = [
    {"name": "Efectivo", "type": "Cash", "fieldname": "method_efectivo"},
    {"name": "Tarjeta", "type": "Bank", "fieldname": "method_tarjeta"},
    {"name": "Cheque", "type": "Bank", "fieldname": "method_cheque"},
]


def invoice(name, total, change=0, shift="TURNO-1"):
    return frappe._dict(
        name=name, posting_date=date(2026, 11, 28), posting_time="12:30:00", customer_name="Consumidor Final",
        base_grand_total=total, base_change_amount=change, restaurant_table_label="Mesa 5",
        restaurant_service_type="Comer en el local", branch="Centro", shift=shift,
    )


class TestPaymentMethodSalesReport(TestCase):
    def rows(self, invoices, payments, **filters):
        with (
            patch.object(report, "restaurant_sales", return_value=invoices),
            patch.object(report, "_payments", return_value=payments),
        ):
            return {
                row["invoice"]: row for row in report._invoice_payments(
                    frappe._dict({"company": "Restaurante", "branch": None, "pos_opening_shift": None, **filters}),
                    date(2026, 11, 1), date(2026, 11, 30), METHODS,
                )
            }

    def test_change_comes_out_of_cash_and_methods_add_up_to_the_total(self):
        rows = self.rows([invoice("F1", 217.76, change=282.24)], {"F1": {"Efectivo": 500}})
        self.assertAlmostEqual(rows["F1"]["method_efectivo"], 217.76)
        self.assertAlmostEqual(rows["F1"]["total"], 217.76)
        self.assertEqual(rows["F1"]["method"], "Efectivo")

    def test_two_or_more_methods_are_mixed(self):
        rows = self.rows(
            [invoice("F2", 160.85, change=17.88)],
            {"F2": {"Transferencia": 78.73, "Efectivo": 50, "Tarjeta": 50}},
        )
        self.assertEqual(rows["F2"]["method"], "Mixto")
        self.assertAlmostEqual(rows["F2"]["total"], 160.85)
        self.assertAlmostEqual(rows["F2"]["method_efectivo"], 32.12)

    def test_shift_filter(self):
        rows = self.rows([invoice("F1", 10), invoice("F2", 20, shift="TURNO-2")],
                         {"F1": {"Tarjeta": 10}, "F2": {"Tarjeta": 20}}, pos_opening_shift="TURNO-2")
        self.assertEqual(list(rows), ["F2"])

    def test_summary_has_one_entry_per_configured_method(self):
        rows = [
            {"total": 100, "method": "Efectivo", "method_efectivo": 100},
            {"total": 60, "method": "Mixto", "method_efectivo": 20, "method_tarjeta": 40},
        ]
        summary = {entry["key"]: entry for entry in report._summary(rows, METHODS, 80)}
        self.assertEqual(summary["total"]["value"], 160)
        self.assertEqual(summary["method_efectivo"]["value"], 120)
        self.assertEqual(summary["method_cheque"]["value"], 0)
        self.assertEqual(summary["mixed"]["value"], 1)
        self.assertEqual(summary["mixed"]["detail"]["amount"], 60)

    def test_time_always_has_two_digit_hours(self):
        early = invoice("F1", 10)
        early.posting_time = "7:56:12.000"
        rows = self.rows([early], {"F1": {"Tarjeta": 10}})
        self.assertEqual(rows["F1"]["posting_time"], "07:56")
