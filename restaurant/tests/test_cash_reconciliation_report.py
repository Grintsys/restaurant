from unittest import TestCase
from unittest.mock import patch

import frappe

from restaurant.restaurant.report import sales_period
from restaurant.restaurant.report.cuadre_de_caja_por_turno import cuadre_de_caja_por_turno as report


class TestCashReconciliationReport(TestCase):
    def test_only_latest_confirmed_close_per_shift_and_only_cash(self):
        def close(name, shift, closing_status=1):
            return frappe._dict(
                name=name, posting_date="2026-11-28 23:00:00", branch="Centro", cashier="cashier",
                cashier_name="Cajero", currency="HNL", pos_opening_shift=shift, closing_docstatus=closing_status,
            )

        def method(parent, mode, kind, expected, counted):
            return frappe._dict(
                parent=parent, mode_of_payment=mode, method_type=kind,
                expected_amount=expected, counted_amount=counted,
            )

        closes = [close("CANCELLED", "TURN-1", 2), close("LATEST", "TURN-1"), close("OLDER", "TURN-1"), close("CASHLESS", "TURN-2")]
        methods = [
            method("LATEST", "Efectivo", "Cash", "80.50", "50.50"),
            method("LATEST", "Tarjeta", "Bank", 150, 180),
            method("CASHLESS", "Tarjeta", "Bank", 100, 100),
        ]
        filters = {"company": "Restaurant", "from_date": "2026-11-01", "to_date": "2026-11-30"}
        with (
            patch.object(frappe, "session", frappe._dict(user="supervisor")),
            patch.object(frappe, "get_roles", return_value=["Restaurant Manager"]),
            patch.object(sales_period, "_get_active_user_branch", return_value="Centro"),
            patch.object(report, "_", side_effect=lambda message: message),
            patch.object(frappe, "only_for"),
            patch.object(frappe, "has_permission", return_value=True),
            patch.object(frappe, "get_list", return_value=closes) as get_list,
            patch.object(frappe, "get_all", return_value=methods) as get_all,
        ):
            _, rows, _ = report.execute(filters)
            _, differences, _ = report.execute({**filters, "status": "Con diferencia"})

        self.assertEqual(
            [(row["cash_count"], row["expected"], row["counted"], row["difference"], row["status"]) for row in rows],
            [("LATEST", 80.5, 50.5, -30, "Faltante"), ("CASHLESS", None, None, None, "Sin detalle")],
        )
        self.assertEqual(differences, rows[:1])
        criteria = get_list.call_args.kwargs["filters"]
        self.assertEqual(criteria["branch"], "Centro")
        self.assertEqual(criteria["count_type"], "Arqueo de Cierre")
        self.assertEqual(criteria["docstatus"], 1)
        self.assertEqual(get_all.call_args.kwargs["filters"]["parent"], ["in", ["LATEST", "CASHLESS"]])
