"""Order changes: transfer, split, item cancellation, clearing, cancelling and unlocking."""

from contextlib import contextmanager, nullcontext

import frappe
from frappe import _
from frappe.utils import cstr, flt, now_datetime

from restaurant.orders.serialization import _get_areas_with_live_tables, _serialize_order
from restaurant.pos_auth import (
    employee_has_pin,
    get_linked_employee_for_user,
    is_supervisor,
    log_restaurant_audit,
    mark_order_unlocked_for_session,
    verify_employee_pin,
)
from restaurant.pos_context import (
    _authorize_sensitive_operation,
    _check_order_company,
    _clear_pin_failures,
    _enforce_pin_rate_limit,
    _record_pin_failure,
    _require_pos_user,
)
from restaurant.utils import is_row_cancelled


@frappe.whitelist(methods=["POST"])
def transfer_order_table(order_name, target_table=None, target_order=None, expected_modified=None,
                         target_modified=None, split_items=None, new_order_name=None):
    """Transfer an open order to another table, merge into target order, or create a new order."""
    from restaurant.orders.order_operations import transfer_account
    return transfer_account(
        order_name,
        target_table=target_table,
        target_order=target_order,
        expected_modified=expected_modified,
        target_modified=target_modified,
        split_items=split_items,
        new_order_name=new_order_name,
    )


@frappe.whitelist(methods=["POST"])
def split_order(order_name, split_items, new_order_name=None, expected_modified=None):
    """Split selected quantities from an open Restaurant Order into a second open account."""
    from restaurant.orders.order_operations import split_account
    return split_account(
        order_name,
        split_items,
        new_order_name=new_order_name,
        expected_modified=expected_modified,
    )


@frappe.whitelist()
def get_order_operation_context(order_name):
    """Read permitted open destinations and split feasibility."""
    from restaurant.orders.order_operations import get_order_operation_context as _get_ctx
    return _get_ctx(order_name)


def _sync_kds_after_order_change(doc):
    """Synchronize KDS tickets after an item or order mutation.

    The realtime notice is already published by the order's on_update hook after commit.
    """
    try:
        from restaurant.kitchen.kds import _sync_legacy_status
        _sync_legacy_status(doc)
    except Exception:
        frappe.log_error(frappe.get_traceback(), "KDS Sync After Order Change")


def _lock_order(order_name):
    """Load the order for a change, locked until the request ends and with its permissions checked."""
    if not order_name or not frappe.db.exists("Restaurant Order", order_name):
        frappe.throw(_("La cuenta u orden no existe."), frappe.DoesNotExistError)
    doc = frappe.get_doc("Restaurant Order", order_name, for_update=True)
    _check_order_company(doc)
    doc.check_permission("write")
    return doc


def _is_row_in_kitchen(row):
    return not is_row_cancelled(row) and (row.kds_status or "Pendiente") != "Pendiente"


def _cancel_row(row, auth):
    """Keep the row as evidence of who cancelled it and why, without charging it."""
    row.update({
        "is_cancelled": 1,
        "cancelled_qty": flt(row.qty),
        "kds_status": "Cancelado",
        "cancellation_reason": auth["reason"],
        "cancelled_by": frappe.session.user,
        "cancelled_by_supervisor": auth["supervisor"],
        "cancelled_at": now_datetime(),
        "amount": 0.0,
    })


@contextmanager
def _supervisor_cancel():
    """Let validate_order accept the cancelled rows that a supervisor just approved."""
    frappe.flags.in_restaurant_supervisor_cancel = True
    try:
        yield
    finally:
        frappe.flags.in_restaurant_supervisor_cancel = False


@frappe.whitelist(methods=["POST"])
def cancel_sent_order_item(
    order_name,
    item_row_name,
    cancel_qty=None,
    supervisor_user=None,
    supervisor_pin=None,
    reason="",
    expected_modified=None,
):
    """Cancel a full or partial quantity of a sent-to-kitchen item with supervisor authorization."""
    _require_pos_user()
    doc = _lock_order(order_name)

    if doc.status == "Facturada":
        frappe.throw(_("Esta cuenta ya fue facturada y no puede modificarse. Realiza una nota de crédito o devolución formal."))
    if doc.status == "Cancelada":
        frappe.throw(_("Esta cuenta ya se encuentra cancelada."))
    if expected_modified and cstr(doc.modified) != cstr(expected_modified).strip():
        frappe.throw(_("Esta orden fue modificada recientemente por otro usuario. Recarga la cuenta antes de cancelar."))

    target_row = next((r for r in (doc.items or []) if r.name == item_row_name), None)
    if not target_row:
        frappe.throw(_("El producto seleccionado no pertenece a esta orden."), frappe.DoesNotExistError)

    prev_kds = target_row.kds_status or "Pendiente"
    if is_row_cancelled(target_row):
        frappe.throw(_("Este producto ya fue cancelado anteriormente."))
    if prev_kds == "Pendiente":
        frappe.throw(_("Este producto aún está en borrador y puede retirarse directamente sin autorización."))

    req_qty = flt(target_row.qty)
    qty_to_cancel = req_qty if cancel_qty in (None, "") else flt(cancel_qty)
    if qty_to_cancel <= 0 or qty_to_cancel > req_qty + 0.001:
        frappe.throw(_("La cantidad a cancelar debe ser mayor que 0 y no mayor a {0}.").format(req_qty))

    auth = _authorize_sensitive_operation(
        "Cancelar producto enviado a cocina",
        doc.name,
        supervisor_user=supervisor_user,
        supervisor_pin=supervisor_pin,
        reason=reason,
        require_reason=True,
    )
    with _supervisor_cancel():
        cancelled_row = target_row
        if qty_to_cancel < req_qty - 0.001:
            target_row.qty = flt(req_qty - qty_to_cancel, 3)
            cancelled_row = doc.append("items", {
                field: target_row.get(field) for field in (
                    "item_code", "item_name", "item_group", "uom", "tax_rate", "options_summary",
                    "selected_options_json", "note", "command_station",
                )
            })
            cancelled_row.update({"qty": qty_to_cancel, "base_rate": 0.0, "options_rate": 0.0, "discount_percentage": 0.0, "rate": 0.0})
        _cancel_row(cancelled_row, auth)
        doc.save()

    _sync_kds_after_order_change(doc)
    log_restaurant_audit(
        "Cancelar producto enviado a cocina",
        f"Producto: {target_row.item_name or target_row.item_code} (Cant: {qty_to_cancel}) | Motivo: {auth['reason']}",
        order_name=doc.name,
        supervisor_user=auth["supervisor"],
        result="Autorizado",
        item_code=target_row.item_code,
        item_name=target_row.item_name,
        affected_qty=qty_to_cancel,
        reason=auth["reason"],
        previous_state=prev_kds,
        resulting_state="Cancelado",
    )
    return {
        "order": _serialize_order(doc),
        "areas": _get_areas_with_live_tables(),
    }


@frappe.whitelist(methods=["POST"])
def clear_pos_order(
    order_name=None,
    supervisor_user=None,
    supervisor_pin=None,
    reason="",
    expected_modified=None,
):
    """Clear draft items freely or cancel all sent-to-kitchen items with supervisor authorization."""
    _require_pos_user()
    if not order_name:
        return {"cleared": True}
    doc = _lock_order(order_name)
    if doc.status == "Facturada":
        frappe.throw(_("No puedes vaciar una cuenta que ya fue facturada."))
    if doc.status == "Cancelada":
        frappe.throw(_("Esta cuenta ya está cancelada."))
    if expected_modified and cstr(doc.modified) != cstr(expected_modified).strip():
        frappe.throw(_("Esta orden fue modificada recientemente por otro usuario. Recarga la cuenta antes de vaciarla."))

    sent_active = [row for row in doc.items if _is_row_in_kitchen(row)]
    if sent_active:
        auth = _authorize_sensitive_operation(
            "Vaciar orden confirmada",
            doc.name,
            supervisor_user=supervisor_user,
            supervisor_pin=supervisor_pin,
            reason=reason,
            require_reason=True,
        )
        for row in sent_active:
            _cancel_row(row, auth)

    # Drafts leave the order; every cancelled row stays as evidence.
    doc.set("items", [row for row in doc.items if is_row_cancelled(row)])
    doc.tip_percentage = 0
    doc.tip_amount = 0
    with _supervisor_cancel() if sent_active else nullcontext():
        doc.save()

    if sent_active:
        _sync_kds_after_order_change(doc)
        log_restaurant_audit(
            "Vaciar orden confirmada",
            f"Se cancelaron {len(sent_active)} línea(s) enviadas a cocina | Motivo: {auth['reason']}",
            order_name=doc.name,
            supervisor_user=auth["supervisor"],
            result="Autorizado",
            affected_qty=sum(flt(r.qty) for r in sent_active),
            reason=auth["reason"],
            previous_state=doc.kds_status,
            resulting_state="Vaciada / Cancelado",
        )

    return {
        "order": _serialize_order(doc),
        "areas": _get_areas_with_live_tables(),
    }


@frappe.whitelist(methods=["POST"])
def cancel_pos_order(order_name, supervisor_user=None, supervisor_pin=None, reason=""):
    """Cancel an unbilled Restaurant Order with supervisor authorization and release its table."""
    _require_pos_user()
    doc = _lock_order(order_name)
    if doc.status == "Facturada":
        frappe.throw(_("No puedes cancelar desde el POS una cuenta que ya tiene factura emitida."))
    if doc.status == "Cancelada":
        frappe.throw(_("Esta cuenta ya se encuentra cancelada."))

    prev_status = doc.status
    auth = _authorize_sensitive_operation(
        "Cancelar orden completa",
        doc.name,
        supervisor_user=supervisor_user,
        supervisor_pin=supervisor_pin,
        reason=reason,
        require_reason=True,
    )
    with _supervisor_cancel():
        for row in doc.items:
            if _is_row_in_kitchen(row):
                _cancel_row(row, auth)
        doc.status = "Cancelada"
        doc.save()

    _sync_kds_after_order_change(doc)
    log_restaurant_audit(
        "Cancelar orden completa",
        f"Orden cancelada | Motivo: {auth['reason']}",
        order_name=doc.name,
        supervisor_user=auth["supervisor"],
        result="Autorizado",
        reason=auth["reason"],
        previous_state=prev_status,
        resulting_state="Cancelada",
    )
    return {
        "order": _serialize_order(doc),
        "areas": _get_areas_with_live_tables(),
    }


@frappe.whitelist(methods=["POST"])
def unlock_waiter_order(order_name, pin):
    """Verify the assigned waiter's PIN and unlock the order for the current session."""
    _require_pos_user()
    if not order_name or not frappe.db.exists("Restaurant Order", order_name):
        frappe.throw(_("La cuenta u orden solicitada no existe."), frappe.DoesNotExistError)
    doc = frappe.get_doc("Restaurant Order", order_name)
    _check_order_company(doc)
    doc.check_permission("read")
    if not doc.waiter:
        mark_order_unlocked_for_session(doc.name)
        return {"unlocked": True, "order": _serialize_order(doc)}

    if is_supervisor():
        mark_order_unlocked_for_session(doc.name)
        return {"unlocked": True, "order": _serialize_order(doc)}

    linked_emp = get_linked_employee_for_user()
    if linked_emp:
        if doc.waiter != linked_emp["name"]:
            log_restaurant_audit(
                "Acceso denegado a cuenta de otro mesero",
                f"Usuario {frappe.session.user} ({linked_emp['name']}) intentó abrir la orden de {doc.waiter}",
                order_name=doc.name,
                result="Rechazado",
            )
            frappe.throw(_("Esta cuenta pertenece a otro mesero y no puedes abrirla."), frappe.PermissionError)
        mark_order_unlocked_for_session(doc.name)
        return {"unlocked": True, "order": _serialize_order(doc)}

    if not employee_has_pin(doc.waiter):
        mark_order_unlocked_for_session(doc.name)
        return {"unlocked": True, "order": _serialize_order(doc)}

    pin_cache_key = _enforce_pin_rate_limit(f"waiter:{doc.waiter}")
    if not verify_employee_pin(doc.waiter, pin):
        _record_pin_failure(pin_cache_key)
        log_restaurant_audit(
            "PIN de mesero incorrecto",
            f"Intento fallido de desbloquear cuenta asignada a {doc.waiter_name or doc.waiter}",
            order_name=doc.name,
            result="Rechazado",
        )
        frappe.throw(
            _("Código incorrecto. Solo el mesero asignado ({0}) o un supervisor puede abrir esta cuenta.").format(
                doc.waiter_name or doc.waiter
            ),
            frappe.PermissionError,
        )

    _clear_pin_failures(pin_cache_key)
    mark_order_unlocked_for_session(doc.name)
    return {"unlocked": True, "order": _serialize_order(doc)}
