"""Sales closing report: every figure printed comes from the invoices and payments already stored."""

from unittest.mock import patch

import frappe
from frappe.tests.utils import FrappeTestCase
from frappe.utils import flt

from restaurant.cash.closing_report import _is_credit, get_closing_report
from restaurant.cash.shift import close_pos_shift
from restaurant.tests import test_cash_tickets as tickets
from restaurant.tests import test_checkout_acceptance as acceptance

LETTER_FORMAT = "Cierre de Caja Carta"


class TestClosingReport(FrappeTestCase):
    prepare_checkout = acceptance.TestCheckoutAcceptance.prepare_checkout
    make_item = acceptance.TestCheckoutAcceptance.make_item
    make_order = acceptance.TestCheckoutAcceptance.make_order
    invoice = acceptance.TestCheckoutAcceptance.invoice
    print_text = tickets.TestCashTickets.print_text

    def setUp(self):
        super().setUp()
        self.prepare_checkout()
        form_dict = frappe.local.form_dict
        self.addCleanup(lambda: setattr(frappe.local, "form_dict", form_dict))
        # Cash sale of the three tax bases (15 %, 18 % and exempt) with change handed back.
        mixed = self.sale.make_order(*({"item_code": self.make_item(rate)} for rate in (15, 18, 0)))
        self.mixed = self.invoice(mixed, [{"mode_of_payment": self.cash, "amount": 400}])
        # Bank sale with a voluntary tip.
        self.tipped = self.invoice(
            self.make_order(), [{"mode_of_payment": self.bank, "amount": 125}], tip_amount=10,
        )
        self.invoices = [self.mixed, self.tipped]

    def close(self):
        expected = frappe.get_all(
            "POS Opening Shift Detail", filters={"parent": self.shift}, fields=["mode_of_payment", "amount"],
        )
        fund = {row.mode_of_payment: flt(row.amount) for row in expected}
        counted = [
            {"mode_of_payment": self.cash, "closing_amount": fund.get(self.cash, 0) + 333},
            {"mode_of_payment": self.bank, "closing_amount": fund.get(self.bank, 0) + 125},
        ]
        return close_pos_shift(self.shift, counted)["pos_closing_shift"]

    def stored(self, field):
        """The same figure added up straight from the submitted invoices."""
        return flt(sum(flt(invoice.get(field)) for invoice in self.invoices), 2)

    def test_billing_totals_are_the_sum_of_the_stored_invoices(self):
        report = get_closing_report(self.close())
        sales = report["sales"]["total"]
        for field in ("exempt_amount", "taxed_amount_15", "taxed_amount_18", "isv_15", "isv_18"):
            self.assertEqual(sales[field], self.stored(field), field)
        self.assertEqual(sales["total"], self.stored("grand_total"))
        self.assertEqual((sales["exempt_amount"], sales["taxed_amount_15"], sales["isv_15"]), (100, 200, 30))
        self.assertEqual((sales["taxed_amount_18"], sales["isv_18"], sales["tip"]), (100, 18, 10))
        self.assertEqual(sales["total"], 458)
        self.assertEqual((report["sales"]["cash"]["count"], report["sales"]["credit"]["count"]), (2, 0))
        names = sorted(invoice.name for invoice in self.invoices)
        self.assertEqual((report["first_invoice"], report["last_invoice"]), (names[0], names[-1]))

    def test_money_received_by_mode_discounts_the_change(self):
        report = get_closing_report(self.close())
        received = {row["mode_of_payment"]: row["amount"] for row in report["sales_by_mode"]}
        self.assertEqual(received[self.cash], 333)
        self.assertEqual(received[self.bank], 125)
        self.assertEqual(report["total_income"], 458)
        self.assertEqual(report["total_received"], 458)
        self.assertEqual(report["total_direct"], flt(report["fund"] + 458, 2))
        self.assertEqual(report["total_difference"], 0)

    def test_blind_closing_prints_only_the_count_to_a_cashier(self):
        frappe.db.set_value("POS Profile", self.sale.profile, "hide_expected_amount", 1)
        closing = self.close()
        with patch("restaurant.cash.closing_report.is_supervisor", return_value=False):
            self.assertFalse(get_closing_report(closing)["show_sales"])
        with patch("restaurant.cash.closing_report.is_supervisor", return_value=True):
            self.assertTrue(get_closing_report(closing)["show_sales"])

    def test_letter_format_prints_the_same_figures(self):
        text = self.print_text("POS Closing Shift", self.close(), LETTER_FORMAT)
        for expected in (
            "Operaciones de caja resumidas",
            "Base imponible 300.00 0.00 300.00",
            "Total 458.00 0.00 458.00",
            "Cantidad 2 0 2",
            f"FAC INICIAL #: {min(invoice.name for invoice in self.invoices)}",
            "TOTAL RECIBIDO: 458.00",
        ):
            self.assertIn(expected, text)

    def test_credit_sale_and_refund_rules(self):
        sale = frappe._dict(is_return=0, is_pos=1, grand_total=115, change_amount=0, write_off_amount=0)
        for paid, change, credit in ((115, 0, False), (200, 85, False), (50, 0, True), (0, 0, True)):
            with self.subTest(paid=paid, change=change):
                self.assertEqual(_is_credit(sale.update(paid_amount=paid, change_amount=change)), credit)
        self.assertTrue(_is_credit(frappe._dict(is_return=0, is_pos=0, grand_total=115, paid_amount=0)))
        refund = frappe._dict(is_return=1, grand_total=-115)
        self.assertFalse(_is_credit(refund.update(paid_amount=-115)))
        self.assertTrue(_is_credit(refund.update(paid_amount=0)))
