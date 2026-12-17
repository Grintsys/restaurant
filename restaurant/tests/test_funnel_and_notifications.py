"""Unit tests for the order funnel report and resilient Telegram notifications."""

import unittest
from unittest.mock import MagicMock, patch

import frappe
from frappe.tests.utils import FrappeTestCase

from restaurant.integrations.notifications import (
    MAX_RETRIES,
    PENDING_PREFIX,
    SENT_PREFIX,
    _redact_token,
    on_cash_count_submit,
    retry_pending_notifications,
    send_telegram_alert,
)
from restaurant.reports.funnel import export_order_funnel_csv, get_order_funnel
from restaurant.tests.fixtures import make_test_item


def make_order(order_name, company, item):
    return frappe.get_doc({
        "doctype": "Restaurant Order", "order_name": order_name, "company": company,
        "service_type": "Para llevar", "items": [{"item_code": item, "qty": 1, "base_rate": 10}],
    }).insert()


class TestOrderFunnelAndNotifications(FrappeTestCase):
    def test_get_order_funnel_returns_four_stages_and_north_star(self):
        fake_row = [{
            "opened_count": 12,
            "invoiced_count": 6,
            "direct_count": 2,
            "sent_to_kds_count": 8,
            "completed_kds_count": 6,
            "completed_invoiced_count": 3,
        }]
        with patch("restaurant.reports.funnel._check_access"), patch(
            "restaurant.reports.funnel.resolve_company", return_value="QA"
        ), patch("restaurant.reports.funnel._limit_to_assigned_branch", return_value=None), patch(
            "restaurant.reports.funnel.build_match_conditions", return_value=""
        ), patch(
            "restaurant.reports.funnel.frappe.db.sql", return_value=fake_row
        ):
            result = get_order_funnel(from_date="2026-12-01", to_date="2026-12-12")

        self.assertEqual(len(result["stages"]), 4)
        self.assertEqual(result["north_star"]["value"], 6)
        self.assertEqual(result["north_star"]["conversion_rate"], 50.0)
        self.assertEqual([stage["count"] for stage in result["stages"]], [10, 8, 6, 3])
        self.assertEqual((result["direct_sales"], result["invoiced_without_completion"]), (2, 1))

    def test_funnel_steps_never_grow_and_add_up_with_real_orders(self):
        company = frappe.get_all("Company", limit=1, pluck="name")[0]
        make_order("QA Embudo", company, make_test_item())
        result = get_order_funnel(from_date="2020-01-01", company=company)
        counts = [stage["count"] for stage in result["stages"]]
        self.assertGreater(counts[0], 0)
        self.assertEqual(counts, sorted(counts, reverse=True))
        self.assertEqual(
            counts[3] + result["direct_sales"] + result["invoiced_without_completion"], result["north_star"]["value"]
        )
        self.assertEqual(counts[0] + result["direct_sales"], result["north_star"]["opened"])

    def test_get_order_funnel_filters_by_company(self):
        company = frappe.get_all("Company", limit=1, pluck="name")[0]
        # Without a company the funnel takes the user's default one; it never adds up all of them.
        with patch("restaurant.reports.funnel.frappe.db.sql", return_value=[{}]) as mock_sql, patch(
            "restaurant.reports.funnel.resolve_company", return_value=company
        ) as mock_resolve, patch("restaurant.reports.funnel._limit_to_assigned_branch", return_value=None), patch(
            "restaurant.reports.funnel.build_match_conditions", return_value=""
        ):
            result = get_order_funnel(from_date="2026-12-01", to_date="2026-12-12")

        mock_resolve.assert_called_once_with(None)
        query, params = mock_sql.call_args[0][:2]
        self.assertIn("o.company = %(company)s", query)
        self.assertEqual(params["company"], company)
        self.assertEqual(result["north_star"]["conversion_rate"], 0.0)

    def test_get_order_funnel_rejects_unreadable_company(self):
        company = frappe.get_all("Company", limit=1, pluck="name")[0]
        with patch("restaurant.reports.dashboard.check_readable_link", side_effect=frappe.PermissionError):
            with self.assertRaises(frappe.PermissionError):
                get_order_funnel(company=company)

    def test_get_order_funnel_respects_the_branch_user_permission(self):
        company = frappe.get_all("Company", limit=1, pluck="name")[0]
        branches = [
            frappe.get_doc({"doctype": "Branch", "branch": f"QA Embudo {frappe.generate_hash(length=8)}"}).insert().name
            for _index in range(2)
        ]
        item = make_test_item()
        for branch in branches:
            order = make_order(branch, company, item)
            order.db_set("branch", branch)
        manager = frappe.get_doc({
            "doctype": "User", "email": f"qa-embudo-{frappe.generate_hash(length=8)}@example.com",
            "first_name": "QA Embudo", "send_welcome_email": 0, "roles": [{"role": "Restaurant Manager"}],
        }).insert(ignore_permissions=True).name
        for doctype, value in (("Branch", branches[0]), ("Company", company)):
            frappe.get_doc({
                "doctype": "User Permission", "user": manager, "allow": doctype, "for_value": value,
            }).insert(ignore_permissions=True)
        self.addCleanup(frappe.set_user, "Administrator")
        frappe.set_user(manager)
        self.assertEqual(get_order_funnel(company=company, branch=branches[0])["stages"][0]["count"], 1)
        with self.assertRaises(frappe.PermissionError):
            get_order_funnel(company=company, branch=branches[1])

    def test_get_order_funnel_blocks_guest_users(self):
        original_user = frappe.session.user
        try:
            frappe.session.user = "Guest"
            with self.assertRaises(frappe.PermissionError):
                get_order_funnel()
        finally:
            frappe.session.user = original_user

    def test_export_order_funnel_csv_returns_utf8_csv_attachment(self):
        fake_data = {
            "from_date": "2026-12-01",
            "to_date": "2026-12-12",
            "direct_sales": 1,
            "invoiced_without_completion": 0,
            "stages": [
                {"step": 1, "label": "Cuentas abiertas", "count": 4, "conversion_pct": 100.0},
                {"step": 2, "label": "Enviadas a cocina (KDS)", "count": 3, "conversion_pct": 75.0},
                {"step": 3, "label": "Preparación completada", "count": 2, "conversion_pct": 50.0},
                {"step": 4, "label": "Cobradas y facturadas SAR", "count": 2, "conversion_pct": 50.0},
            ],
        }
        with patch("restaurant.reports.funnel.get_order_funnel", return_value=fake_data):
            response = export_order_funnel_csv(from_date="2026-12-01", to_date="2026-12-12")

        self.assertEqual(response.status_code, 200)
        self.assertIn("text/csv", response.mimetype)
        body = response.get_data(as_text=True)
        self.assertIn("Cobradas y facturadas SAR", body)
        self.assertIn("50.0", body)

    def test_telegram_alert_marks_pending_when_config_missing(self):
        with patch("restaurant.integrations.notifications._get_telegram_config", return_value=("", "")), patch(
            "restaurant.integrations.notifications._record_status_comment"
        ) as mock_comment:
            result = send_telegram_alert("Restaurant Cash Count", "CC-001", "Alerta de prueba")

        self.assertEqual(result["status"], "Pendiente")
        mock_comment.assert_called_once()
        self.assertEqual(mock_comment.call_args[0][2], PENDING_PREFIX)

    def test_telegram_alert_sends_successfully_on_http_200(self):
        fake_response = MagicMock()
        fake_response.status_code = 200
        fake_response.json.return_value = {"ok": True}

        with patch(
            "restaurant.integrations.notifications._get_telegram_config",
            return_value=("test-token-123", "987654"),
        ), patch("restaurant.integrations.notifications.requests.post", return_value=fake_response) as mock_post, patch(
            "restaurant.integrations.notifications._record_status_comment"
        ) as mock_comment:
            result = send_telegram_alert("Restaurant Cash Count", "CC-002", "Alerta de caja")

        self.assertEqual(result["status"], "Enviado")
        self.assertIn("https://api.telegram.org/bottest-token-123/sendMessage", mock_post.call_args[0][0])
        self.assertEqual(mock_post.call_args.kwargs["timeout"], 5)
        self.assertEqual(mock_comment.call_args[0][2], SENT_PREFIX)

    def test_telegram_alert_catches_timeout_without_raising_and_redacts_token(self):
        with patch(
            "restaurant.integrations.notifications._get_telegram_config",
            return_value=("super-secret-token", "987654"),
        ), patch(
            "restaurant.integrations.notifications.requests.post",
            side_effect=TimeoutError("Error calling super-secret-token"),
        ), patch("restaurant.integrations.notifications.frappe.log_error") as mock_log, patch(
            "restaurant.integrations.notifications._record_status_comment"
        ) as mock_comment:
            result = send_telegram_alert("Restaurant Cash Count", "CC-003", "Alerta timeout", attempt=1)

        self.assertEqual(result["status"], "Pendiente")
        self.assertNotIn("super-secret-token", mock_log.call_args.kwargs["message"])
        self.assertEqual(mock_comment.call_args[0][2], PENDING_PREFIX)

    def test_on_cash_count_submit_ignores_balanced_shifts(self):
        doc = frappe._dict({"doctype": "Restaurant Cash Count", "name": "CC-004", "total_difference": 0})
        with patch("restaurant.integrations.notifications.send_telegram_alert") as mock_send:
            result = on_cash_count_submit(doc)
        self.assertIsNone(result)
        mock_send.assert_not_called()

    def test_retry_pending_notifications_respects_max_retries(self):
        pending = [
            frappe._dict({
                "name": "CMT-1",
                "reference_doctype": "Restaurant Cash Count",
                "reference_name": "CC-010",
                "content": f"{PENDING_PREFIX} intento=1 | Alerta pendiente",
            }),
            frappe._dict({
                "name": "CMT-2",
                "reference_doctype": "Restaurant Cash Count",
                "reference_name": "CC-011",
                "content": f"{PENDING_PREFIX} intento={MAX_RETRIES} | Alerta agotada",
            }),
        ]
        with patch(
            "restaurant.integrations.notifications._get_telegram_config", return_value=("token", "1")
        ), patch("restaurant.integrations.notifications.frappe.get_all", return_value=pending), patch(
            "restaurant.integrations.notifications.send_telegram_alert",
            return_value={"status": "Enviado"},
        ) as mock_send, patch("restaurant.integrations.notifications.frappe.db.set_value") as mock_set:
            count = retry_pending_notifications()

        self.assertEqual(count, 1)
        mock_send.assert_called_once_with("Restaurant Cash Count", "CC-010", "Alerta pendiente", attempt=2)
        self.assertEqual(mock_set.call_count, 2)

    def test_retry_keeps_alerts_waiting_while_telegram_is_not_configured(self):
        with patch("restaurant.integrations.notifications._get_telegram_config", return_value=("", "")), patch(
            "restaurant.integrations.notifications.send_telegram_alert"
        ) as mock_send:
            self.assertEqual(retry_pending_notifications(), 0)
        mock_send.assert_not_called()

    def test_redact_token_replaces_secret(self):
        self.assertEqual(_redact_token("url /botABC/send", "ABC"), "url /bot[REDACTED]/send")


if __name__ == "__main__":
    unittest.main()
