from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch

import frappe

from restaurant.checkout import discounts


def line(item_code, discount=0, cancelled=0, kds_status=None):
    return frappe._dict(
        item_code=item_code, item_name=item_code, discount_percentage=discount,
        is_cancelled=cancelled, kds_status=kds_status,
    )


class TestCheckoutDiscounts(TestCase):
    def approve(self, lines, invoice_discount=0, profile_limit=0, item_limits=None, supervisor=False, **kwargs):
        invoice = frappe._dict(grand_total=100 - invoice_discount, discount_amount=invoice_discount)
        order = SimpleNamespace(name="ORD-1", items=lines)
        profile = frappe._dict(posa_max_discount_allowed=profile_limit)
        limits = [frappe._dict(name=code, max_discount=limit) for code, limit in (item_limits or {}).items()]
        with (
            patch.object(frappe, "get_all", return_value=limits),
            patch.object(discounts, "is_supervisor", return_value=supervisor),
            patch.object(discounts, "_authorize_sensitive_operation",
                         return_value={"supervisor": "jefe@example.com", "reason": "Cliente frecuente"}) as authorize,
            patch.object(discounts, "log_restaurant_audit") as audit,
        ):
            discounts._approve_checkout_discounts(invoice, order, profile, **kwargs)
        return authorize, audit

    def test_discount_within_limits_needs_no_authorization(self):
        authorize, audit = self.approve([line("CAFE", 5)], invoice_discount=5, profile_limit=20, item_limits={"CAFE": 20})
        authorize.assert_not_called()
        audit.assert_not_called()

    def test_line_and_invoice_discounts_are_combined_against_the_item_limit(self):
        # 10% on the line plus 10% on the invoice is 19% of the original price, above the 15% item limit.
        with self.assertRaises(frappe.ValidationError):
            self.approve([line("CAFE", 10)], invoice_discount=10, item_limits={"CAFE": 15})

    def test_cancelled_lines_do_not_count(self):
        authorize, _audit = self.approve(
            [line("CAFE", 50, cancelled=1), line("PAN", 60, kds_status="Cancelado"), line("AGUA")],
            profile_limit=10, item_limits={"CAFE": 10, "PAN": 10},
        )
        authorize.assert_not_called()

    def test_over_the_profile_limit_needs_a_reason_and_a_supervisor(self):
        with self.assertRaises(discounts.DiscountApprovalRequired):
            self.approve([line("CAFE", 30)], profile_limit=10)
        with self.assertRaises(discounts.DiscountApprovalRequired):
            self.approve([line("CAFE", 30)], profile_limit=10, supervisor_pin="1234", reason="  ")
        with self.assertRaises(discounts.DiscountApprovalRequired):
            self.approve([line("CAFE", 30)], profile_limit=10, reason="Cliente frecuente")

    def test_authorized_discount_over_the_limit_is_audited(self):
        authorize, audit = self.approve(
            [line("CAFE", 30)], profile_limit=10, supervisor_user="jefe@example.com",
            supervisor_pin="1234", reason="Cliente frecuente",
        )
        authorize.assert_called_once_with(
            "Descuento sobre el límite", "ORD-1", "jefe@example.com", "1234", "Cliente frecuente",
        )
        audit.assert_called_once()
        self.assertEqual(audit.call_args.kwargs["supervisor_user"], "jefe@example.com")

    def test_a_supervisor_can_approve_without_a_pin(self):
        authorize, _audit = self.approve([line("CAFE", 30)], profile_limit=10, supervisor=True, reason="Cortesía")
        authorize.assert_called_once()

    def test_invoice_discount_alone_over_the_profile_limit_needs_approval(self):
        with self.assertRaises(discounts.DiscountApprovalRequired):
            self.approve([line("CAFE")], invoice_discount=25, profile_limit=20)
