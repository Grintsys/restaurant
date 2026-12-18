from contextlib import contextmanager
from unittest import TestCase
from unittest.mock import Mock, patch
from urllib.parse import unquote

import frappe

from restaurant.checkout import extras

INVOICE = frappe._dict(
    name="SINV-1", company="Restaurante", customer="CLI-1", customer_name="Ana López",
    currency="HNL", grand_total=1234.5, tax_id="08011999000001", cai="CAI-123",
    due_date_cai="2026-12-31",
)


SIMULATED = {"Coupon Code", "Pricing Rule", "Sales Invoice", "Customer"}


@contextmanager
def pos_session(config, documents=None, exists=True, customer_value=None):
    """Simulate only this test's documents; settings such as rounding still come from the real site."""
    documents = documents or {}
    real_get_doc, real_exists, real_get_value = frappe.get_doc, frappe.db.exists, frappe.db.get_value

    def get_doc(doctype, *args, **kwargs):
        return documents[doctype] if doctype in SIMULATED else real_get_doc(doctype, *args, **kwargs)

    def doc_exists(doctype, *args, **kwargs):
        return exists if doctype in SIMULATED else real_exists(doctype, *args, **kwargs)

    def get_value(doctype, *args, **kwargs):
        return customer_value if doctype in SIMULATED else real_get_value(doctype, *args, **kwargs)

    with (
        patch.object(extras, "_require_pos_user"),
        patch.object(extras, "_get_active_opening_shift", return_value={"pos_profile": "POS 01", "company": "Restaurante"}),
        patch.object(extras, "_get_effective_rpos_config", return_value=config),
        patch.object(frappe.db, "exists", side_effect=doc_exists),
        patch.object(frappe.db, "get_value", side_effect=get_value),
        patch.object(frappe, "get_doc", side_effect=get_doc),
    ):
        yield


def invoice_doc():
    document = frappe._dict(INVOICE)
    document.check_permission = Mock()
    return document


class TestCouponCodes(TestCase):
    def coupon(self, config=None, **coupon):
        documents = {
            "Coupon Code": frappe._dict({"name": "BIENVENIDA", "coupon_name": "Bienvenida", "valid_upto": None,
                                         "maximum_use": 0, "used": 0, "pricing_rule": "PRLE-1", **coupon}),
            "Pricing Rule": frappe._dict(rate_or_discount="Discount Percentage", discount_percentage=15, discount_amount=0),
        }
        with pos_session(config or {"enable_promotions_coupons": 1}, documents):
            return extras.validate_coupon_code(" BIENVENIDA ")

    def test_valid_coupon_returns_the_native_pricing_rule_discount(self):
        self.assertEqual(self.coupon(), {
            "coupon_code": "BIENVENIDA", "coupon_name": "Bienvenida",
            "discount_percentage": 15, "discount_amount": 0,
        })

    def test_coupons_can_be_disabled_in_the_pos(self):
        with self.assertRaises(frappe.ValidationError):
            self.coupon(config={"enable_promotions_coupons": 0})

    def test_expired_or_used_up_coupons_are_rejected(self):
        with self.assertRaises(frappe.ValidationError):
            self.coupon(valid_upto="2020-01-01")
        with self.assertRaises(frappe.ValidationError):
            self.coupon(maximum_use=3, used=3)

    def test_unknown_coupon_is_rejected(self):
        with pos_session({"enable_promotions_coupons": 1}, {}, exists=False), self.assertRaises(frappe.ValidationError):
            extras.validate_coupon_code("NOEXISTE")


class TestInvoiceSharing(TestCase):
    def whatsapp(self, phone):
        document = invoice_doc()
        with (
            pos_session({"allow_whatsapp_invoice": 1}, {"Sales Invoice": document}),
            patch.object(extras, "get_public_invoice_url", return_value="https://demo/factura?key=abc") as public_url,
        ):
            result = extras.get_whatsapp_invoice_share_link("SINV-1", phone=phone)
        document.check_permission.assert_called_once_with("read")
        public_url.assert_called_once_with(document)
        return result

    def test_whatsapp_link_uses_a_clean_phone_and_never_sends_by_itself(self):
        result = self.whatsapp("+504 9999-0000")
        self.assertTrue(result["url"].startswith("https://wa.me/50499990000?text="))
        text = unquote(result["url"].split("text=", 1)[1])
        self.assertIn("Total: HNL 1,234.50", text)

    def test_whatsapp_message_carries_the_same_link_as_the_qr(self):
        text = unquote(self.whatsapp("9999-0000")["url"].split("text=", 1)[1])
        self.assertIn("https://demo/factura?key=abc", text)

    def test_an_eight_digit_number_gets_the_honduras_code(self):
        self.assertTrue(self.whatsapp("9999-0000")["url"].startswith("https://wa.me/50499990000?text="))

    def test_whatsapp_can_be_disabled_in_the_pos(self):
        with pos_session({"allow_whatsapp_invoice": 0}, {}), self.assertRaises(frappe.ValidationError):
            extras.get_whatsapp_invoice_share_link("SINV-1")

    def test_email_goes_to_the_customer_with_the_ticket_attached(self):
        document = invoice_doc()
        with (
            pos_session({"allow_email_invoice": 1}, {"Sales Invoice": document}, customer_value="ana@example.com"),
            patch.object(frappe, "attach_print", return_value={"fname": "SINV-1.pdf"}) as attach_print,
            patch.object(frappe, "sendmail") as sendmail,
        ):
            result = extras.send_invoice_email("SINV-1")

        document.check_permission.assert_called_once_with("read")
        self.assertEqual(attach_print.call_args.kwargs["print_format"], "Restaurante Formato 1")
        self.assertEqual(sendmail.call_args.kwargs["recipients"], ["ana@example.com"])
        self.assertEqual(result, {"status": "sent", "recipient": "ana@example.com", "invoice": "SINV-1"})

    def test_email_uses_the_print_format_of_the_till(self):
        document = invoice_doc()
        document.pos_profile = "POS 01"
        with (
            pos_session({"allow_email_invoice": 1}, {"Sales Invoice": document}, customer_value="ana@example.com"),
            patch.object(extras.frappe.db, "get_value", side_effect=lambda doctype, *_args, **_kwargs: (
                "Restaurante Formato 2" if doctype == "POS Profile" else "ana@example.com"
            )),
            patch.object(frappe, "attach_print", return_value={"fname": "SINV-1.pdf"}) as attach_print,
            patch.object(frappe, "sendmail"),
        ):
            extras.send_invoice_email("SINV-1")

        self.assertEqual(attach_print.call_args.kwargs["print_format"], "Restaurante Formato 2")

    def test_email_without_an_address_is_not_sent(self):
        with (
            pos_session({"allow_email_invoice": 1}, {"Sales Invoice": invoice_doc()}, customer_value=None),
            patch.object(frappe, "sendmail") as sendmail,
            self.assertRaises(frappe.ValidationError),
        ):
            extras.send_invoice_email("SINV-1")
        sendmail.assert_not_called()

    def test_missing_invoice_is_rejected_before_reading_it(self):
        with pos_session({"allow_email_invoice": 1}, {}, exists=False), self.assertRaises(frappe.ValidationError):
            extras.send_invoice_email("SINV-404")

    def test_self_invoicing_returns_the_fiscal_data_of_the_invoice(self):
        document = invoice_doc()
        with pos_session({"enable_self_invoicing": 1}, {"Sales Invoice": document}):
            result = extras.get_self_invoicing_receipt_data("SINV-1")

        document.check_permission.assert_called_once_with("read")
        self.assertEqual((result["cai"], result["tax_id"], result["grand_total"]), ("CAI-123", "08011999000001", 1234.5))
        self.assertTrue(result["portal_url"].endswith("/app/sales-invoice/SINV-1"))
