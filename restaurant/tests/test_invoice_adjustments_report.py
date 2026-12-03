from datetime import date
from importlib import import_module
from unittest import TestCase
from unittest.mock import patch

import frappe

report = import_module(
    "restaurant.restaurant.report.descuentos,_anulaciones_y_devoluciones.descuentos,_anulaciones_y_devoluciones"
)


class TestInvoiceAdjustmentsReport(TestCase):
    def setUp(self):
        self.enterContext(patch.object(report, "_", lambda message: message))

    def test_discounts_combine_saved_line_and_invoice_amounts_in_company_currency(self):
        invoices = [
            frappe._dict(name="SALE-1", posting_date="2026-11-01", branch="Centro", conversion_rate=2, base_discount_amount=15),
            frappe._dict(name="SALE-2", posting_date="2026-11-02", branch="Centro", conversion_rate=1, base_discount_amount=0),
        ]
        lines = [frappe._dict(parent="SALE-1", discount_amount=2.5, qty=3)]
        with patch.object(report, "_sale_invoices", return_value=invoices), patch("frappe.get_all", return_value=lines):
            rows = list(report._discounts({}, "Centro"))

        self.assertEqual([(row["invoice"], row["amount"]) for row in rows], [("SALE-1", 30)])

    def test_cancellation_uses_audited_transition_before_modified_fallback(self):
        invoices = [
            frappe._dict(name="AUDITED", branch="Centro", modified="2026-11-28 10:00:00", base_grand_total=100),
            frappe._dict(name="LEGACY", branch="Centro", modified="2026-11-25 10:00:00", base_grand_total=50),
            frappe._dict(name="OLD", branch="Centro", modified="2026-11-25 11:00:00", base_grand_total=30),
        ]
        versions = [
            frappe._dict(docname="AUDITED", creation="2026-11-28 10:00:00", data='{"changed":[["remarks","A","B"]]}'),
            frappe._dict(docname="AUDITED", creation="2026-11-23 10:00:00", data='{"changed":[["docstatus",1,2]]}'),
            frappe._dict(docname="OLD", creation="2026-11-01 10:00:00", data='{"changed":[["docstatus",1,2]]}'),
        ]
        with patch.object(report, "_sale_invoices", return_value=invoices), patch("frappe.get_all", return_value=versions):
            rows = list(report._cancellations("Company", date(2026, 11, 23), date(2026, 11, 25), "Centro"))

        self.assertEqual([(row["invoice"], row["date"]) for row in rows], [
            ("AUDITED", date(2026, 11, 23)), ("LEGACY", date(2026, 11, 25)),
        ])

    def test_return_uses_original_branch_and_credit_note_date(self):
        notes = [
            frappe._dict(name="NOTE-1", posting_date="2026-11-23", return_against="OLDER-SALE", base_grand_total=-120),
            frappe._dict(name="NOTE-2", posting_date="2026-11-24", return_against="UNAVAILABLE", base_grand_total=-80),
        ]
        with (
            patch.object(report, "_sale_invoices", return_value=[frappe._dict(name="OLDER-SALE", branch="Centro")]) as originals,
            patch("frappe.get_list", return_value=notes),
        ):
            rows = list(report._returns({"company": "Company", "posting_date": ["between", ["2026-11-23", "2026-11-24"]]}, "Centro"))

        self.assertNotIn("posting_date", originals.call_args.args[0])
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["date"], date(2026, 11, 23))
        self.assertEqual(rows[0]["original_invoice"], "OLDER-SALE")
        self.assertEqual(rows[0]["branch"], "Centro")
        self.assertEqual(rows[0]["amount"], 120)
