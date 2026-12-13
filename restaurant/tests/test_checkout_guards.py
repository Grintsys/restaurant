"""Characterization tests for the rules that stop pay_and_invoice_order before any invoice exists.

They pin today's behavior so the checkout can be split into smaller pieces without changing it.
Every rejected checkout must leave the order without an invoice.
"""

import json
from uuid import uuid4

import frappe
from frappe.tests.utils import FrappeTestCase

from restaurant import pos
from restaurant.tests import test_checkout_acceptance as acceptance


class TestCheckoutGuards(FrappeTestCase):
    prepare_checkout = acceptance.TestCheckoutAcceptance.prepare_checkout
    make_item = acceptance.TestCheckoutAcceptance.make_item
    make_order = acceptance.TestCheckoutAcceptance.make_order

    def setUp(self):
        super().setUp()
        self.prepare_checkout()

    def set_config(self, **values):
        key = f"rpos_cfg_{self.sale.profile}"
        config = json.loads(frappe.db.get_default(key) or "{}")
        config.update(values)
        frappe.db.set_default(key, json.dumps(config))

    def assert_rejected(self, order, message, exception=frappe.ValidationError, **kwargs):
        kwargs.setdefault("payments", [{"mode_of_payment": self.cash, "amount": 500}])
        with self.assertRaisesRegex(exception, message):
            pos.pay_and_invoice_order(order["name"], **kwargs)
        self.assertFalse(frappe.db.get_value("Restaurant Order", order["name"], "sales_invoice"))

    # The order

    def test_cancelled_order_is_rejected(self):
        order = self.make_order()
        frappe.db.set_value("Restaurant Order", order["name"], "status", "Cancelada")
        self.assert_rejected(order, "orden cancelada")

    def test_order_without_lines_is_rejected(self):
        order = self.make_order()
        frappe.db.delete("Restaurant Order Item", {"parent": order["name"]})
        self.assert_rejected(order, "sin platillos ni productos")

    def test_profile_without_fiscal_series_is_rejected(self):
        order = self.make_order()
        frappe.db.set_value("POS Profile", self.sale.profile, "prefix", "")
        self.assert_rejected(order, "serie fiscal")

    # What the POS configuration turns off

    def test_tip_is_rejected_when_tips_are_off(self):
        self.set_config(tips_enabled=0)
        self.assert_rejected(self.make_order(), "propinas están deshabilitadas", tip_amount=5)

    def test_line_discount_is_rejected_when_line_discounts_are_off(self):
        order = self.make_order()
        line = frappe.db.get_value("Restaurant Order Item", {"parent": order["name"]}, "name")
        frappe.db.set_value("Restaurant Order Item", line, "discount_percentage", 10)
        self.set_config(allow_line_discount=0)
        self.assert_rejected(order, "descuentos por línea", frappe.PermissionError)

    def test_global_discount_is_rejected_when_global_discounts_are_off(self):
        self.set_config(allow_global_discount=0)
        self.assert_rejected(
            self.make_order(), "descuentos globales", frappe.PermissionError, global_discount_percentage=10,
        )

    def test_coupon_gift_card_and_loyalty_are_rejected_when_off(self):
        self.set_config(enable_promotions_coupons=0, enable_gift_cards=0, enable_loyalty_program=0)
        for kwargs, message in (
            ({"coupon_code": "CUPON"}, "cupones están deshabilitados"),
            ({"gift_card_code": "REGALO"}, "tarjetas de regalo están deshabilitadas"),
            ({"loyalty_points": 10}, "lealtad está deshabilitado"),
        ):
            with self.subTest(**kwargs):
                self.assert_rejected(self.make_order(), message, **kwargs)

    # Payments

    def test_payment_method_outside_the_till_is_rejected(self):
        other = frappe.get_doc({
            "doctype": "Mode of Payment", "mode_of_payment": "_Test Otro pago " + uuid4().hex[:8], "type": "Cash",
        }).insert().name
        self.assert_rejected(
            self.make_order(), "no está habilitado para este", frappe.PermissionError,
            payments=[{"mode_of_payment": other, "amount": 500}],
        )

    def test_gift_certificate_cannot_be_typed_as_a_payment(self):
        from restaurant.checkout.gift_certificates import GIFT_CERT_MOP_NAME

        self.assert_rejected(
            self.make_order(), "Escanea el código",
            payments=[{"mode_of_payment": GIFT_CERT_MOP_NAME, "amount": 500}],
        )

    def test_zero_total_does_not_accept_money(self):
        self.assert_rejected(
            self.make_order(), "total cero no admite",
            global_discount_percentage=100, payments=[{"mode_of_payment": self.cash, "amount": 10}],
        )
