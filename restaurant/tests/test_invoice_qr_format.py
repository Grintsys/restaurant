"""Restaurante Formato 4 QR and the public invoice link its QR code opens."""

from urllib.parse import parse_qs, urlparse

import frappe
from erpnext.accounts.doctype.sales_invoice.share_invoice import get_document_share_key
from frappe.tests.utils import FrappeTestCase

from restaurant.checkout.invoice_share import get_invoice_qr, get_public_invoice_url
from restaurant.tests import test_cash_tickets as tickets
from restaurant.tests import test_checkout_acceptance as acceptance

QR_FORMAT = "Restaurante Formato 4 QR"


class TestInvoiceQrFormat(FrappeTestCase):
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
        self.sales_invoice = self.invoice(self.make_order(), [{"mode_of_payment": self.cash, "amount": 115.00}])

    def test_the_link_opens_the_till_format_with_the_grintsys_share_key(self):
        query = parse_qs(urlparse(get_public_invoice_url(self.sales_invoice)).query)
        self.assertEqual(query["name"], [self.sales_invoice.name])
        self.assertEqual(query["key"], [get_document_share_key(self.sales_invoice)])
        till_format = frappe.db.get_value("POS Profile", self.sales_invoice.pos_profile, "print_format")
        self.assertEqual(query["format"], [till_format or "Restaurante Formato 1"])

    def test_the_qr_is_an_image_inside_the_ticket(self):
        self.assertTrue(get_invoice_qr(self.sales_invoice).startswith("data:image/png;base64,"))
        html = frappe.get_print("Sales Invoice", self.sales_invoice.name, print_format=QR_FORMAT)
        self.assertIn('src="data:image/png;base64,', html)

    def test_the_ticket_shows_the_invoice_customer_service_and_total_without_payments(self):
        text = self.print_text("Sales Invoice", self.sales_invoice.name, QR_FORMAT)
        total = f"{self.sales_invoice.grand_total:,.2f}"
        for expected in (
            "FACTURA ORIGINAL", f"No. {self.sales_invoice.name}", "NOMBRE:", "RTN:", "TIPO DE PEDIDO:",
            f"TOTAL L. {total}", "SON:", "ESCANEE PARA VER SU FACTURA", "G=GRAVADO",
        ):
            self.assertIn(expected, text)
        for payment_line in ("TOTAL PAGADO", "CAMBIO", self.cash.upper()):
            self.assertNotIn(payment_line, text)
