"""Resilient server-side notifications via the Telegram Bot API."""

import re

import frappe
import requests
from frappe.utils import flt

TELEGRAM_API_BASE = "https://api.telegram.org"
REQUEST_TIMEOUT_SECONDS = 5
MAX_RETRIES = 3
DISCREPANCY_THRESHOLD = 0.009

PENDING_PREFIX = "[TELEGRAM_PENDIENTE]"
SENT_PREFIX = "[TELEGRAM_ENVIADO]"
FAILED_PREFIX = "[TELEGRAM_FALLIDO]"


def _redact_token(text, token):
    """Ensure the bot token never appears in error logs or comments."""
    if not text or not token:
        return text or ""
    return text.replace(token, "[REDACTED]")


def _get_telegram_config():
    """Read Telegram credentials exclusively from site_config.json / environment."""
    token = (frappe.conf.get("telegram_bot_token") or "").strip()
    chat_id = str(frappe.conf.get("telegram_chat_id") or "").strip()
    return token, chat_id


def _build_cash_discrepancy_message(doc):
    """Build a concise Spanish operational alert without personal or sensitive data."""
    currency = doc.currency or "HNL"
    diff = flt(doc.total_difference, 2)
    branch_label = doc.branch or doc.pos_profile or "Sucursal principal"
    return (
        f"Alerta de caja LEAF: descuadre de {currency} {diff:,.2f} "
        f"en {branch_label} (arqueo {doc.name})."
    )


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

    endpoint = f"{TELEGRAM_API_BASE}/bot{token}/sendMessage"
    try:
        response = requests.post(
            endpoint,
            json={"chat_id": chat_id, "text": message},
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
        if response.status_code == 200 and response.json().get("ok"):
            _record_status_comment(reference_doctype, reference_name, SENT_PREFIX, attempt, message)
            return {"status": "Enviado"}
        reason = f"http_{response.status_code}"
    except Exception as exc:
        safe_error = _redact_token(str(exc), token)
        frappe.log_error(
            title="Error al enviar alerta externa de caja",
            message=safe_error,
        )
        reason = "request_error"

    next_prefix = FAILED_PREFIX if attempt >= MAX_RETRIES else PENDING_PREFIX
    _record_status_comment(reference_doctype, reference_name, next_prefix, attempt, message)
    return {
        "status": "Fallido" if attempt >= MAX_RETRIES else "Pendiente",
        "reason": reason,
    }


def on_cash_count_submit(doc, method=None):
    """Trigger an external alert when a submitted cash count has a discrepancy."""
    if abs(flt(doc.total_difference)) <= DISCREPANCY_THRESHOLD:
        return None
    message = _build_cash_discrepancy_message(doc)
    return send_telegram_alert(doc.doctype, doc.name, message, attempt=1)


def _parse_pending_comment(content):
    match = re.match(r"^\[TELEGRAM_PENDIENTE\]\s+intento=(\d+)\s+\|\s+(.+)$", (content or "").strip())
    if not match:
        return None, None
    return int(match.group(1)), match.group(2)


def retry_pending_notifications(limit=20):
    """Scheduled retry worker for pending Telegram alerts up to MAX_RETRIES."""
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
