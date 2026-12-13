"""Public lightweight API endpoints for operational monitoring."""

import json

import frappe
from werkzeug.wrappers import Response


def _json_response(payload, status_code=200):
    """Build a minimal JSON response without exposing Frappe internal metadata."""
    return Response(
        json.dumps(payload),
        status=status_code,
        mimetype="application/json",
    )


@frappe.whitelist(allow_guest=True, methods=["GET"])
def health():
    """Return HTTP 200 when the database responds to SELECT 1, otherwise HTTP 503."""
    try:
        rows = frappe.db.sql("SELECT 1")
        is_ok = bool(rows and rows[0] and rows[0][0] == 1)
    except Exception:
        # Log technical details internally without leaking them in the public response.
        frappe.log_error(
            title="Health check database failure",
            message=frappe.get_traceback(),
        )
        return _json_response({"ok": False}, status_code=503)

    if not is_ok:
        return _json_response({"ok": False}, status_code=503)

    return _json_response({"ok": True}, status_code=200)
