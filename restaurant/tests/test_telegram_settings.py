"""The Telegram token is written by the administrator, stored encrypted and never shown again."""

from unittest.mock import MagicMock, patch

import frappe
from frappe.tests.utils import FrappeTestCase

from restaurant.integrations import notifications

DOCTYPE = "Restaurant Telegram Settings"
TOKEN = "123456789:" + "A" * 35
POST = "restaurant.integrations.notifications.requests.post"


def answer(result, status=200):
    return MagicMock(status_code=status, json=MagicMock(return_value={"ok": status == 200, "result": result}))


class TestTelegramSettings(FrappeTestCase):
    def setUp(self):
        super().setUp()
        frappe.set_user("Administrator")
        self.addCleanup(frappe.clear_document_cache, DOCTYPE, DOCTYPE)
        self.save(enabled=0, bot_token="", chat_id="", chat_name="")

    def save(self, **values):
        settings = frappe.get_doc(DOCTYPE)
        settings.update(values)
        settings.save()
        return settings

    def test_token_is_encrypted_and_never_returned(self):
        self.save(enabled=1, bot_token=TOKEN, chat_id="99")
        self.assertNotIn(TOKEN, frappe.as_json(frappe.get_doc(DOCTYPE).as_dict()))
        self.assertFalse(frappe.db.sql("SELECT 1 FROM tabSingles WHERE doctype = %s AND value = %s", (DOCTYPE, TOKEN)))
        self.assertFalse(frappe.db.sql("SELECT 1 FROM `__Auth` WHERE doctype = %s AND password = %s", (DOCTYPE, TOKEN)))
        self.assertFalse(frappe.get_all("Version", {"ref_doctype": DOCTYPE, "data": ["like", f"%{TOKEN}%"]}))
        self.assertEqual(notifications._get_telegram_config(), (TOKEN, "99"))

    def test_saving_again_keeps_the_token(self):
        self.save(enabled=1, bot_token=TOKEN, chat_id="99")
        self.save(chat_id="100")
        self.assertEqual(notifications._get_telegram_config(), (TOKEN, "100"))

    def test_requires_a_valid_token_and_a_chat(self):
        with self.assertRaises(frappe.ValidationError):
            self.save(bot_token="no es un token")
        with self.assertRaises(frappe.ValidationError):
            self.save(enabled=1, bot_token=TOKEN, chat_id="")

    def test_supervisor_can_configure_telegram_but_waiter_cannot(self):
        from restaurant.setup import ensure_supervisor_permissions

        ensure_supervisor_permissions()
        self.save(enabled=1, bot_token=TOKEN, chat_id="99")
        manager = frappe.get_doc({
            "doctype": "User", "email": f"qa-telegram-{frappe.generate_hash(length=8)}@example.com",
            "first_name": "QA Telegram", "send_welcome_email": 0, "roles": [{"role": "Restaurant Manager"}],
        }).insert(ignore_permissions=True).name
        waiter = frappe.get_doc({
            "doctype": "User", "email": f"qa-telegram-waiter-{frappe.generate_hash(length=8)}@example.com",
            "first_name": "QA Telegram", "send_welcome_email": 0, "roles": [{"role": "Restaurant User"}],
        }).insert(ignore_permissions=True).name
        self.addCleanup(frappe.set_user, "Administrator")
        frappe.set_user(manager)
        settings = frappe.get_doc(DOCTYPE)
        self.assertTrue(settings.has_permission("read"))
        self.assertTrue(settings.has_permission("write"))
        settings.chat_id = "100"
        settings.save()
        with patch(POST, return_value=answer({"message_id": 1})) as post:
            settings.send_test()
            post.assert_called_once()
        frappe.set_user(waiter)
        settings = frappe.get_doc(DOCTYPE)
        self.assertFalse(settings.has_permission("write"))
        for method in (settings.detect_chats, settings.send_test):
            with patch.dict(frappe.local.flags, in_test=False), patch(POST) as post, self.assertRaises(
                frappe.PermissionError
            ):
                method()
            post.assert_not_called()

    def test_detects_each_chat_once(self):
        self.save(bot_token=TOKEN)
        updates = [
            {"update_id": 1, "message": {"chat": {"id": 99, "first_name": "Ana", "last_name": "Paz"}}},
            {"update_id": 2, "message": {"chat": {"id": 99, "first_name": "Ana", "last_name": "Paz"}}},
            {"update_id": 3, "message": {"chat": {"id": -5, "title": "Gerencia"}}},
            {"update_id": 4},
        ]
        with patch(POST, side_effect=[answer({"username": "leaf_bot"}), answer(updates)]):
            result = frappe.get_doc(DOCTYPE).detect_chats()
        self.assertEqual(result, {
            "bot": "leaf_bot", "chats": [{"id": "99", "name": "Ana Paz"}, {"id": "-5", "name": "Gerencia"}],
        })

    def test_errors_never_show_the_token(self):
        self.save(enabled=1, bot_token=TOKEN, chat_id="99")
        with patch(POST, side_effect=ConnectionError(f"https://api.telegram.org/bot{TOKEN}/getMe")), patch(
            "restaurant.integrations.notifications.frappe.log_error"
        ) as log, self.assertRaises(frappe.ValidationError) as caught:
            frappe.get_doc(DOCTYPE).send_test()
        self.assertNotIn(TOKEN, str(caught.exception))
        self.assertNotIn(TOKEN, log.call_args.kwargs["message"])

    def test_alerts_are_not_sent_or_queued_while_they_are_off(self):
        self.save(enabled=0, bot_token=TOKEN, chat_id="99")
        count = frappe._dict(doctype="Restaurant Cash Count", name="CC-OFF", total_difference=-50)
        with patch("restaurant.integrations.notifications.send_telegram_alert") as send:
            self.assertIsNone(notifications.on_cash_count_submit(count))
            self.assertIsNone(notifications.on_closing_shift_submit(self.closing(50)))
        send.assert_not_called()

    def closing(self, *differences):
        profile = frappe.get_all("POS Profile", filters={"disabled": 0}, fields=["name", "company"], limit=1)[0]
        return frappe._dict(
            doctype="POS Closing Shift", name="CS-1", pos_profile=profile.name, company=profile.company,
            payment_reconciliation=[frappe._dict(difference=value) for value in differences],
        )

    def test_closing_the_shift_with_a_difference_alerts_once(self):
        self.save(enabled=1, bot_token=TOKEN, chat_id="99")
        self.assertIn(
            "restaurant.integrations.notifications.on_closing_shift_submit",
            frappe.get_hooks("doc_events")["POS Closing Shift"]["on_submit"],
        )
        # The closing count closes the shift too, so only the closing sends the alert.
        count = frappe._dict(doctype="Restaurant Cash Count", name="CC-1", count_type="Arqueo de Cierre", total_difference=50)
        with patch("restaurant.integrations.notifications.send_telegram_alert") as send:
            notifications.on_cash_count_submit(count)
            notifications.on_closing_shift_submit(self.closing(0, 0))
            send.assert_not_called()
            notifications.on_closing_shift_submit(self.closing(60, -10))
        send.assert_called_once()
        self.assertEqual(send.call_args.args[:2], ("POS Closing Shift", "CS-1"))
        self.assertIn("50.00", send.call_args.args[2])
        self.assertIn("cierre CS-1", send.call_args.args[2])


class TestErrorSummary(FrappeTestCase):
    def send(self, has_account=True, errors=None):
        with patch("restaurant.integrations.notifications.frappe.db.exists", return_value=has_account), patch(
            "restaurant.integrations.notifications.frappe.get_all", return_value=errors or []
        ), patch(
            "restaurant.integrations.notifications.get_system_managers", return_value=["admin@example.com"]
        ), patch("restaurant.integrations.notifications.frappe.sendmail") as sendmail:
            notifications.email_error_summary()
        return sendmail

    def test_groups_the_errors_in_one_safe_email(self):
        sendmail = self.send(errors=[frappe._dict(method="<b>Falla</b>", total=7)])
        sendmail.assert_called_once()
        self.assertIn("&lt;b&gt;Falla&lt;/b&gt;: 7", sendmail.call_args.kwargs["message"])

    def test_stays_quiet_without_errors_or_without_an_account(self):
        self.send().assert_not_called()
        self.send(has_account=False, errors=[frappe._dict(method="Falla", total=1)]).assert_not_called()
