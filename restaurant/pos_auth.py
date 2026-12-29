"""Role-based POS authorization, waiter PIN verification, supervisor approval, and audit logging."""

import hmac
import uuid
import frappe
from frappe import _
from frappe.deferred_insert import deferred_insert
from frappe.utils import cstr, flt, now_datetime
from frappe.utils.password import check_password, get_decrypted_password

from restaurant.utils import MANAGER_ROLES

MAX_SUPERVISOR_PIN_ATTEMPTS = 5
SUPERVISOR_PIN_LOCKOUT_SEC = 300


SUPERVISOR_ROLES = {*MANAGER_ROLES, "Administrator"}
CASHIER_ROLES = {"Restaurant Cashier", "Restaurant Direct Cashier"}
INVOICE_ALLOWED_ROLES = SUPERVISOR_ROLES | CASHIER_ROLES


def user_can_invoice(user=None):
    """Return True if the user is allowed to collect payment and emit SAR invoices."""
    target = user or frappe.session.user
    roles = set(frappe.get_roles(target))
    return bool(roles & INVOICE_ALLOWED_ROLES)


def is_supervisor(user=None):
    """Return True if the user holds a supervisor/manager role."""
    target = user or frappe.session.user
    roles = set(frappe.get_roles(target))
    return bool(roles & SUPERVISOR_ROLES)


def is_restaurant_only_employee_reader(user=None):
    """Limit the supervisor's Employee access to the restaurant waiter directory."""
    roles = set(frappe.get_roles(user or frappe.session.user))
    return "Restaurant Manager" in roles and not roles.intersection({"System Manager", "HR Manager", "HR User"})


def waiter_employee_query(user=None):
    if is_restaurant_only_employee_reader(user):
        return "`tabEmployee`.`designation` = 'Mesero'"
    return None


def waiter_employee_permission(doc, ptype, user=None):
    if ptype in ("read", "select", "create", "write", "delete") and is_restaurant_only_employee_reader(user):
        if doc.designation != "Mesero":
            return False
        if ptype == "write" and doc.get("name"):
            previous = frappe.db.get_value("Employee", doc.name, ["name", "designation"], as_dict=True)
            if previous and previous.designation != "Mesero":
                return False
    return None


def validate_waiter_employee(doc, method=None):
    """Restrict supervisor maintenance to waiter records and operational user links."""
    if not is_restaurant_only_employee_reader():
        return
    if waiter_employee_permission(doc, "write") is False:
        frappe.throw(_("El supervisor solo puede crear o modificar empleados con la designación Mesero."), frappe.PermissionError)
    previous = doc.get_doc_before_save()
    if doc.user_id and (not previous or previous.user_id != doc.user_id):
        roles = set(frappe.get_roles(doc.user_id))
        if "Restaurant User" not in roles or roles.intersection({"System Manager", "Restaurant Manager", "HR Manager", "HR User"}):
            frappe.throw(_("Selecciona un usuario operativo de Restaurante para vincular al mesero."), frappe.PermissionError)


def is_waiter_only(user=None):
    """Return True if the user operates strictly as a waiter (Restaurant User without manager/cashier)."""
    target = user or frappe.session.user
    roles = set(frappe.get_roles(target))
    return ("Restaurant User" in roles) and not bool(roles & INVOICE_ALLOWED_ROLES)


def is_cashier_only(user=None):
    """Return True if the user operates as a restaurant cashier without supervisor/manager role."""
    target = user or frappe.session.user
    roles = set(frappe.get_roles(target))
    return bool(roles & CASHIER_ROLES) and not bool(roles & SUPERVISOR_ROLES)


def is_direct_cashier(user=None):
    """Return True if the user is restricted to direct invoicing without tables or open accounts."""
    target = user or frappe.session.user
    roles = set(frappe.get_roles(target))
    return ("Restaurant Direct Cashier" in roles) and not bool(roles & SUPERVISOR_ROLES)


def get_linked_employee_for_user(user=None):
    """Return active Employee dict linked via Employee.user_id, or None."""
    target = user or frappe.session.user
    if not target or target in ("Guest", "Administrator"):
        return None
    row = frappe.db.get_value(
        "Employee",
        {"user_id": target, "status": "Active"},
        ["name", "employee_name", "designation", "branch"],
        as_dict=True,
    )
    return row


def get_supervisors_for_pos(branch=None, company=None):
    """Return active supervisor users (without secrets) for the authorization dropdown."""
    role_rows = frappe.get_all(
        "Has Role",
        filters={"role": ["in", list(SUPERVISOR_ROLES)], "parenttype": "User"},
        pluck="parent",
    )
    candidate_users = sorted({u for u in role_rows if u and u != "Guest"})
    if not candidate_users:
        return []

    users = frappe.get_all(
        "User",
        filters={"name": ["in", candidate_users], "enabled": 1},
        fields=["name", "full_name"],
        order_by="full_name asc",
    )
    if not branch and not company:
        return [{"user": u.name, "full_name": u.full_name or u.name} for u in users]

    # Respect Branch and Company User Permissions if configured on a supervisor
    result = []
    for u in users:
        if branch:
            allowed_branches = frappe.get_all(
                "User Permission",
                filters={"user": u.name, "allow": "Branch"},
                pluck="for_value",
            )
            if allowed_branches and branch not in allowed_branches:
                continue
        if company:
            allowed_companies = frappe.get_all(
                "User Permission",
                filters={"user": u.name, "allow": "Company"},
                pluck="for_value",
            )
            if allowed_companies and company not in allowed_companies:
                continue
        result.append({"user": u.name, "full_name": u.full_name or u.name})
    return result


def verify_employee_pin(employee_name, pin):
    """Verify the encrypted restaurant_pos_pin stored on Employee without exposing it."""
    if not employee_name or not frappe.db.exists("Employee", employee_name):
        return False
    if not frappe.get_meta("Employee").has_field("restaurant_pos_pin"):
        return False
    stored_pin = get_decrypted_password("Employee", employee_name, "restaurant_pos_pin", raise_exception=False)
    if not stored_pin:
        return False
    return hmac.compare_digest(cstr(stored_pin).strip(), cstr(pin or "").strip())


def employee_has_pin(employee_name):
    """Return True if the Employee record has a restaurant_pos_pin configured."""
    if not employee_name or not frappe.get_meta("Employee").has_field("restaurant_pos_pin"):
        return False
    stored_pin = get_decrypted_password("Employee", employee_name, "restaurant_pos_pin", raise_exception=False)
    return bool(stored_pin)


def _throw_audit_required():
    frappe.throw(_(
        "No se pudo registrar la autorización del supervisor en la bitácora; la operación no se guardó. "
        "Intenta de nuevo o avisa al administrador."
    ))


def _log_error_outside_transaction(title):
    """Queue an Error Log that survives the rollback of the failing request (native deferred insert)."""
    deferred_insert("Error Log", [{"method": title, "error": frappe.get_traceback()}])


def log_restaurant_audit(
    action,
    detail,
    order_name=None,
    supervisor_user=None,
    result="Autorizado",
    item_code=None,
    item_name=None,
    affected_qty=None,
    reason="",
    previous_state=None,
    resulting_state=None,
    operation_id=None,
):
    """Record an immutable audit entry in Restaurant Audit Log, Activity Log, and Order timeline."""
    op_id = cstr(operation_id or uuid.uuid4().hex[:12]).strip()
    subject = f"[POS Restaurante] {action}: {detail}"
    if supervisor_user:
        subject += f" (Autorizado por: {supervisor_user})"

    # A supervisor authorization is only valid with its audit entry: if the entry cannot be saved the caller's
    # request fails and Frappe rolls the authorized change back with it.
    required = result == "Autorizado" and bool(supervisor_user)
    if not frappe.db.exists("DocType", "Restaurant Audit Log"):
        if required:
            _throw_audit_required()
    else:
        entry = {
            "doctype": "Restaurant Audit Log",
            "event_time": now_datetime(),
            "operation_id": op_id,
            "action": cstr(action)[:140],
            "result": result if result in ("Autorizado", "Rechazado", "Bloqueado") else "Autorizado",
            "requested_by": frappe.session.user,
            "supervisor_user": supervisor_user if supervisor_user and frappe.db.exists("User", supervisor_user) else None,
            "restaurant_order": order_name if order_name and frappe.db.exists("Restaurant Order", order_name) else None,
            "item_code": item_code if item_code and frappe.db.exists("Item", item_code) else None,
            "item_name": cstr(item_name or "")[:140] or None,
            "affected_qty": flt(affected_qty) if affected_qty is not None else 0,
            "reason": cstr(reason or "")[:500] or None,
            "previous_state": cstr(previous_state or "")[:140] or None,
            "resulting_state": cstr(resulting_state or "")[:140] or None,
            "detail": cstr(detail or "")[:500],
        }
        try:
            if entry["result"] in ("Rechazado", "Bloqueado"):
                # The caller throws right after logging a rejection, and the rollback would erase the entry:
                # queue it outside the transaction (native deferred insert) so failed attempts are kept.
                entry["event_time"] = str(entry["event_time"])
                deferred_insert("Restaurant Audit Log", [entry])
            else:
                frappe.get_doc(entry).insert(ignore_permissions=True)
        except Exception:
            _log_error_outside_transaction("Restaurant Audit Log DocType")
            if required:
                _throw_audit_required()

    try:
        frappe.get_doc({
            "doctype": "Activity Log",
            "subject": subject[:140],
            "content": subject,
            "user": frappe.session.user,
            "reference_doctype": "Restaurant Order" if order_name else None,
            "reference_name": order_name,
            "status": "Success" if result == "Autorizado" else "Failed",
        }).insert(ignore_permissions=True)
    except Exception:
        frappe.log_error(frappe.get_traceback(), "Restaurant Audit Log")

    if order_name and frappe.db.exists("Restaurant Order", order_name):
        try:
            doc = frappe.get_doc("Restaurant Order", order_name)
            doc.add_comment("Info", subject)
        except Exception:
            frappe.log_error("Restaurant: audit comment on order failed")
    return op_id


def _supervisor_fail_key(supervisor_user):
    return f"rpos_sup_fail:{frappe.session.user}:{supervisor_user}"


def _check_supervisor_lockout(fail_key, action, detail, order_name, reason, supervisor_user=None):
    """Stop and audit when this cashier exhausted the supervisor PIN attempts; return the attempt count."""
    attempts = int(frappe.cache().get_value(fail_key, expires=True) or 0)
    if attempts >= MAX_SUPERVISOR_PIN_ATTEMPTS:
        log_restaurant_audit(
            f"Bloqueo por intentos fallidos ({action})",
            detail,
            order_name=order_name,
            supervisor_user=supervisor_user,
            result="Bloqueado",
            reason=reason,
        )
        frappe.throw(
            _("Demasiados intentos de PIN incorrecto. Espera 5 minutos antes de volver a intentar."),
            frappe.PermissionError,
        )
    return attempts


def _reject_supervisor_pin(fail_key, attempts, action, detail, message, order_name, reason, supervisor_user=None):
    """Count a failed supervisor PIN, audit it and stop the operation."""
    frappe.cache().set_value(fail_key, attempts + 1, expires_in_sec=SUPERVISOR_PIN_LOCKOUT_SEC)
    log_restaurant_audit(
        f"Intento fallido de {action}",
        detail,
        order_name=order_name,
        supervisor_user=supervisor_user,
        result="Rechazado",
        reason=reason,
    )
    frappe.throw(message, frappe.PermissionError)


def _resolve_supervisor_by_pin(raw_secret):
    """Find the active supervisor User whose linked Employee PIN matches raw_secret."""
    for sup in get_supervisors_for_pos():
        sup_name = sup["user"]
        linked_emp = get_linked_employee_for_user(sup_name)
        if linked_emp and employee_has_pin(linked_emp["name"]) and verify_employee_pin(linked_emp["name"], raw_secret):
            return sup_name
    return None


def verify_supervisor_authorization(
    supervisor_user,
    secret,
    action,
    order_name=None,
    reason="",
    require_reason=False,
    log_success=True,
):
    """Validate supervisor role + encrypted PIN (resolving supervisor by PIN if omitted), rate-limit failures, and log audit."""
    sup_user = cstr(supervisor_user or "").strip()
    raw_secret = cstr(secret or "").strip()
    clean_reason = cstr(reason or "").strip()
    if not raw_secret:
        frappe.throw(_("Debes ingresar el PIN o código de autorización del supervisor."), frappe.PermissionError)

    if require_reason and not clean_reason:
        frappe.throw(_("Debes ingresar el motivo obligatorio de la cancelación."), frappe.ValidationError)

    if not sup_user:
        fail_key = _supervisor_fail_key("_pin_")
        attempts = _check_supervisor_lockout(
            fail_key, action,
            f"Usuario {frappe.session.user} excedió el límite de intentos de PIN de supervisor.",
            order_name, clean_reason,
        )

        sup_user = _resolve_supervisor_by_pin(raw_secret)
        if not sup_user:
            _reject_supervisor_pin(
                fail_key, attempts, action,
                f"Usuario: {frappe.session.user} ingresó un PIN de supervisor inválido.",
                _("PIN o código de supervisor incorrecto."),
                order_name, clean_reason,
            )

        frappe.cache().delete_value(fail_key)
    else:
        if sup_user == frappe.session.user and not is_supervisor():
            log_restaurant_audit(
                f"Autoautorización bloqueada ({action})",
                f"Usuario {frappe.session.user} intentó autoautorizarse.",
                order_name=order_name,
                result="Bloqueado",
                reason=clean_reason,
            )
            frappe.throw(_("Un mesero o cajero no puede autoautorizarse con sus propias credenciales."), frappe.PermissionError)

        if not frappe.db.exists("User", {"name": sup_user, "enabled": 1}):
            frappe.throw(_("El usuario supervisor seleccionado no existe o está deshabilitado."), frappe.PermissionError)

        sup_roles = set(frappe.get_roles(sup_user))
        if not (sup_roles & SUPERVISOR_ROLES):
            log_restaurant_audit(
                f"Autorización rechazada ({action})",
                f"Usuario {sup_user} no posee rol de supervisor.",
                order_name=order_name,
                supervisor_user=sup_user,
                result="Rechazado",
                reason=clean_reason,
            )
            frappe.throw(_("El usuario seleccionado no tiene rol de Supervisor o Gerente."), frappe.PermissionError)

        fail_key = _supervisor_fail_key(sup_user)
        attempts = _check_supervisor_lockout(
            fail_key, action,
            f"Usuario {frappe.session.user} excedió el límite de intentos para supervisor {sup_user}.",
            order_name, clean_reason, supervisor_user=sup_user,
        )

        authorized = False
        linked_emp = get_linked_employee_for_user(sup_user)
        if linked_emp and employee_has_pin(linked_emp["name"]):
            authorized = verify_employee_pin(linked_emp["name"], raw_secret)
        else:
            try:
                check_password(sup_user, raw_secret)
                authorized = True
            except frappe.AuthenticationError:
                authorized = False

        if not authorized:
            _reject_supervisor_pin(
                fail_key, attempts, action,
                f"Usuario: {frappe.session.user}, Supervisor intentado: {sup_user}",
                _("PIN o clave de supervisor incorrecta."),
                order_name, clean_reason, supervisor_user=sup_user,
            )

        frappe.cache().delete_value(fail_key)

    op_id = None
    if log_success:
        reason_txt = f" | Motivo: {clean_reason}" if clean_reason else ""
        op_id = log_restaurant_audit(
            action,
            f"Solicitado por {frappe.session.user}{reason_txt}",
            order_name=order_name,
            supervisor_user=sup_user,
            result="Autorizado",
            reason=clean_reason,
        )

    return {"authorized": True, "supervisor": sup_user, "operation_id": op_id}


def is_order_unlocked_for_session(order_name):
    """Check if the current user session has unlocked the waiter-owned order."""
    if not order_name:
        return True
    key = f"rpos_unlocked:{frappe.session.user}:{order_name}"
    return bool(frappe.cache().get_value(key, expires=True))


def mark_order_unlocked_for_session(order_name):
    """Mark a waiter-owned order as unlocked for the current user session (1 hour TTL)."""
    if order_name:
        key = f"rpos_unlocked:{frappe.session.user}:{order_name}"
        frappe.cache().set_value(key, 1, expires_in_sec=3600)

