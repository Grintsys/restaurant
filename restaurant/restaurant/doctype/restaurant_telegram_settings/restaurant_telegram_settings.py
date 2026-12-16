"""Telegram bot that receives the cash alerts of the site."""

import re

import frappe
from frappe import _
from frappe.model.document import Document

from restaurant.integrations.notifications import call_telegram

TOKEN_PATTERN = re.compile(r"\d+:[\w-]{30,}")


class RestaurantTelegramSettings(Document):
    def validate(self):
        self.bot_token = (self.bot_token or "").strip()
        self.chat_id = (self.chat_id or "").strip()
        if self.bot_token and not self.is_dummy_password(self.bot_token) and not TOKEN_PATTERN.fullmatch(self.bot_token):
            frappe.throw(_("El token del bot no es válido. Cópialo completo desde @BotFather."))
        if self.enabled and not (self.bot_token and self.chat_id):
            frappe.throw(_("Para activar las alertas guarda primero el token del bot y detecta tu chat."))

    def _get_token(self):
        frappe.only_for("System Manager")
        token = self.get_password("bot_token", raise_exception=False)
        if not token:
            frappe.throw(_("Escribe el token del bot y presiona Guardar."))
        return token

    @frappe.whitelist()
    def detect_chats(self):
        """Return the bot's user name and the chats that wrote to it in the last 24 hours."""
        token = self._get_token()
        bot = self._ask_telegram(token, "getMe")
        chats = {}
        for update in self._ask_telegram(token, "getUpdates"):
            chat = (update.get("message") or {}).get("chat")
            if chat:
                name = chat.get("title") or " ".join(filter(None, (chat.get("first_name"), chat.get("last_name"))))
                chats[str(chat["id"])] = name or str(chat["id"])
        return {"bot": bot["username"], "chats": [{"id": chat_id, "name": name} for chat_id, name in chats.items()]}

    @frappe.whitelist()
    def send_test(self):
        """Send a test message to the saved chat."""
        token = self._get_token()
        chat_id = frappe.db.get_single_value(self.doctype, "chat_id")
        if not chat_id:
            frappe.throw(_("Detecta tu chat y presiona Guardar antes de enviar la prueba."))
        self._ask_telegram(token, "sendMessage", chat_id=chat_id, text=_("LEAF Restaurante: las alertas de caja están conectadas."))

    def _ask_telegram(self, token, method, **params):
        result, reason = call_telegram(token, method, **params)
        if reason == "http_401" or reason == "http_404":
            frappe.throw(_("Telegram no reconoce el token. Cópialo de nuevo desde @BotFather."))
        if reason:
            frappe.throw(_("No se pudo completar la consulta a Telegram ({0}). Revisa el chat y la conexión a internet.").format(reason))
        return result
