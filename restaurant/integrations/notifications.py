"""Resilient server-side notifications: cash alerts by Telegram and system errors by email."""

import re

import frappe
import requests
from frappe import _
from frappe.utils import add_to_date, escape_html, flt, get_url, now_datetime
from frappe.utils.user import get_system_managers

TELEGRAM_API_BASE = "https://api.telegram.org"
REQUEST_TIMEOUT_SECONDS = 5
MAX_RETRIES = 3
DISCREPANCY_THRESHOLD = 0.009
SETTINGS_DOCTYPE = "Restaurant Telegram Settings"

PENDING_PREFIX = "[TELEGRAM_PENDIENTE]"
SENT_PREFIX = "[TELEGRAM_ENVIADO]"
FAILED_PREFIX = "[TELEGRAM_FALLIDO]"


def _redact_token(text, token):
    """Ensure the bot token never appears in error logs or comments."""
    if not text or not token:
        return text or ""
    return text.replace(token, "[REDACTED]")


def _get_telegram_config():
    """Return the bot token and chat of the settings form, or empty values while the alerts are off."""
    settings = frappe.get_cached_doc(SETTINGS_DOCTYPE)
    if not settings.enabled:
        return "", ""
    return settings.get_password("bot_token", raise_exception=False) or "", settings.chat_id or ""


def call_telegram(token, method, **params):
    """Call the Bot API and return (result, reason). It never raises, and the token never leaves this function."""
    try:
        response = requests.post(
            f"{TELEGRAM_API_BASE}/bot{token}/{method}", json=params, timeout=REQUEST_TIMEOUT_SECONDS,
        )
        if response.status_code == 200 and response.json().get("ok"):
            return response.json().get("result"), None
        return None, f"http_{response.status_code}"
    except Exception as exc:
        frappe.log_error(title="Error al consultar Telegram", message=_redact_token(str(exc), token))
        return None, "request_error"


def _alert_discrepancy(doc, difference, currency, place, label):
    """Send a concise Spanish alert, without personal data, when a register does not balance."""
    difference = flt(difference, 2)
    if abs(difference) <= DISCREPANCY_THRESHOLD or not frappe.get_cached_doc(SETTINGS_DOCTYPE).enabled:
        return None
    message = (
        f"Alerta de caja LEAF: descuadre de {currency or 'HNL'} {difference:,.2f} "
        f"en {place or 'Sucursal principal'} ({label} {doc.name})."
    )
    return send_telegram_alert(doc.doctype, doc.name, message)


def _record_status_comment(reference_doctype, reference_name, status_prefix, attempt, message):
    """Persist delivery state on the native Frappe Comment timeline."""
    content = f"{status_prefix} intento={attempt} | {message}"
    frappe.get_doc({
        "doctype": "Comment",
        "comment_type": "Info",
        "reference_doctype": reference_doctype,
        "reference_name": reference_name,
        "content": content,
    }).insert(ignore_permissions=True)


def send_telegram_alert(reference_doctype, reference_name, message, attempt=1):
    """Send a Telegram alert with short timeout and safe pending-state fallback.

    Never raises so the primary business transaction (e.g. cash count submit) always succeeds.
    """
    token, chat_id = _get_telegram_config()
    if not token or not chat_id:
        _record_status_comment(reference_doctype, reference_name, PENDING_PREFIX, attempt, message)
        return {"status": "Pendiente", "reason": "config_missing"}

    _result, reason = call_telegram(token, "sendMessage", chat_id=chat_id, text=message)
    if not reason:
        _record_status_comment(reference_doctype, reference_name, SENT_PREFIX, attempt, message)
        return {"status": "Enviado"}

    next_prefix = FAILED_PREFIX if attempt >= MAX_RETRIES else PENDING_PREFIX
    _record_status_comment(reference_doctype, reference_name, next_prefix, attempt, message)
    return {
        "status": "Fallido" if attempt >= MAX_RETRIES else "Pendiente",
        "reason": reason,
    }


def on_cash_count_submit(doc, method=None):
    """Alert about a partial count. A closing count also closes the shift, and that closing alerts once."""
    if doc.count_type == "Arqueo de Cierre":
        return None
    return _alert_discrepancy(doc, doc.total_difference, doc.currency, doc.branch or doc.pos_profile, "arqueo")


def on_closing_shift_submit(doc, method=None):
    """Alert about a closed shift, whichever screen closed it."""
    difference = sum(flt(row.difference) for row in doc.payment_reconciliation)
    branch = frappe.db.get_value("POS Profile", doc.pos_profile, "branch")
    currency = frappe.get_cached_value("Company", doc.company, "default_currency")
    return _alert_discrepancy(doc, difference, currency, branch or doc.pos_profile, "cierre")


def _parse_pending_comment(content):
    match = re.match(r"^\[TELEGRAM_PENDIENTE\]\s+intento=(\d+)\s+\|\s+(.+)$", (content or "").strip())
    if not match:
        return None, None
    return int(match.group(1)), match.group(2)


def retry_pending_notifications(limit=20):
    """Scheduled retry worker for pending Telegram alerts up to MAX_RETRIES."""
    if not all(_get_telegram_config()):
        # Without credentials nothing can be sent: the alerts keep waiting and no attempt is spent.
        return 0
    pending_rows = frappe.get_all(
        "Comment",
        filters={
            "comment_type": "Info",
            "content": ["like", f"{PENDING_PREFIX}%"],
        },
        fields=["name", "reference_doctype", "reference_name", "content"],
        order_by="creation asc",
        limit_page_length=limit,
    )

    retried = 0
    for row in pending_rows:
        attempt, message = _parse_pending_comment(row.content)
        if not attempt or not message:
            continue
        if attempt >= MAX_RETRIES:
            frappe.db.set_value(
                "Comment",
                row.name,
                "content",
                f"{FAILED_PREFIX} intento={attempt} | {message}",
                update_modified=False,
            )
            continue

        result = send_telegram_alert(
            row.reference_doctype,
            row.reference_name,
            message,
            attempt=attempt + 1,
        )
        # Mark the previous pending marker as processed so it is not retried twice.
        frappe.db.set_value(
            "Comment",
            row.name,
            "content",
            f"[TELEGRAM_REINTENTADO] intento={attempt} -> {result['status']} | {message}",
            update_modified=False,
        )
        retried += 1

    return retried


def email_error_summary():
    """Hourly: send the administrators one email that groups the new system errors, only if there are any.

    The email carries titles and counts; the technical detail stays in the Error Log.
    """
    if not frappe.db.exists("Email Account", {"enable_outgoing": 1, "default_outgoing": 1}):
        return
    errors = frappe.get_all(
        "Error Log",
        filters={"creation": [">=", add_to_date(now_datetime(), hours=-1)]},
        fields=["method", "count(name) as total"],
        group_by="method",
        order_by="total desc",
        limit=10,
    )
    recipients = get_system_managers(only_name=True)
    if not errors or not recipients:
        return
    rows = "".join(f"<li>{escape_html(row.method or _('Sin título'))}: {row.total}</li>" for row in errors)
    frappe.sendmail(
        recipients=recipients,
        subject=_("LEAF: errores del sistema en la última hora"),
        message=f"<p>{_('Estos errores se registraron en la última hora:')}</p><ul>{rows}</ul>"
        f'<p><a href="{get_url("/app/error-log")}">{_("Ver el registro de errores")}</a></p>',
    )
