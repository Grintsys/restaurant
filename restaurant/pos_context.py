"""Shared POS context: user access, PIN throttling, company, branch, defaults and open shift."""

import frappe
from frappe import _
from frappe.permissions import get_user_permissions
from frappe.utils import cint, cstr, flt, get_fullname

from restaurant.pos_auth import get_linked_employee_for_user, is_supervisor, verify_supervisor_authorization


def _require_pos_user():
    if frappe.session.user == "Guest":
        frappe.throw(
            _("Debes iniciar sesión para acceder al Punto de Venta de Restaurante."),
            frappe.PermissionError,
        )
    if not {"System Manager", "Restaurant Manager", "Restaurant Cashier", "Restaurant Direct Cashier", "Restaurant User"}.intersection(frappe.get_roles()):
        frappe.throw(
            _("No tienes permiso para acceder al Punto de Venta de Restaurante."),
            frappe.PermissionError,
        )


def _enforce_pin_rate_limit(scope_key, max_attempts=5):
    """Block repeated failed PIN attempts for a user/target scope using Frappe cache."""
    cache = frappe.cache()
    cache_key = f"rpos_pin_fail:{frappe.session.user}:{scope_key}"
    attempts = cint(cache.get_value(cache_key, expires=True) or 0)
    if attempts >= max_attempts:
        frappe.throw(
            _("Demasiados intentos fallidos de PIN. Espera unos minutos antes de intentar de nuevo."),
            frappe.PermissionError,
        )
    return cache_key


def _record_pin_failure(cache_key, window_seconds=300):
    """Increment failed PIN attempt counter in Frappe cache."""
    cache = frappe.cache()
    attempts = cint(cache.get_value(cache_key, expires=True) or 0) + 1
    cache.set_value(cache_key, attempts, expires_in_sec=window_seconds)


def _clear_pin_failures(cache_key):
    """Clear failed PIN attempt counter after a successful verification."""
    frappe.cache().delete_value(cache_key)


def _get_assigned_user_branch(linked_waiter=None):
    """Branch the user belongs to: its Employee, its only User Permission or POS Profile branch, or its default."""
    if linked_waiter is None:
        linked_waiter = get_linked_employee_for_user()
    if linked_waiter and linked_waiter.get("branch"):
        return linked_waiter["branch"]
    permitted = {row.get("doc") for row in get_user_permissions(frappe.session.user).get("Branch", [])}
    if len(permitted) == 1:
        return permitted.pop()
    profile_names = frappe.get_all("POS Profile User", filters={"user": frappe.session.user}, pluck="parent")
    branches = _get_profile_branches({"name": ["in", profile_names]}) if profile_names else set()
    if len(branches) == 1:
        return branches.pop()
    branch = frappe.defaults.get_user_default("Branch")
    return branch if branch and frappe.db.exists("Branch", branch) else None


def _get_active_user_branch(opening_shift=None, linked_waiter=None):
    """Branch the session works in: its open till first, then the one assigned to the user.

    Staff of a company with a single branch work in it without further setup.
    """
    opening_shift = opening_shift or _get_active_opening_shift(frappe.session.user)
    if opening_shift and opening_shift.get("pos_profile"):
        till_branch = frappe.db.get_value("POS Profile", opening_shift["pos_profile"], "branch")
        if till_branch:
            return till_branch
    assigned_branch = _get_assigned_user_branch(linked_waiter)
    if assigned_branch or is_supervisor():
        return assigned_branch
    branches = _get_profile_branches({"company": _get_default_company()})
    return branches.pop() if len(branches) == 1 else None


def _get_working_branch(opening_shift=None, linked_waiter=None):
    """Branch whose data the session may use. None means a supervisor of the whole company; staff always need one."""
    branch = _get_active_user_branch(opening_shift, linked_waiter)
    if not branch and not is_supervisor():
        frappe.throw(
            _(
                "Tu usuario no tiene una sucursal asignada. Pide al administrador que la indique en tu ficha de "
                "Empleado o que te agregue a la caja de tu sucursal en el Perfil de POS."
            ),
            frappe.PermissionError,
        )
    return branch


def _limit_to_assigned_branch(branch=None):
    """Branch a report may show: a restaurant manager assigned to one branch only sees that branch."""
    if frappe.session.user == "Administrator":
        return branch
    roles = frappe.get_roles()
    if "Restaurant Manager" not in roles or "System Manager" in roles:
        return branch
    assigned_branch = _get_assigned_user_branch()
    if assigned_branch and branch and branch != assigned_branch:
        frappe.throw(_("No tienes permiso para consultar esta sucursal."), frappe.PermissionError)
    return assigned_branch or branch


def _get_profile_branches(filters):
    """Branches used by the enabled POS Profiles that match the filters."""
    return set(frappe.get_all(
        "POS Profile", filters={"disabled": 0, "branch": ["is", "set"], **filters}, pluck="branch",
    ))


def _get_reserved_profiles():
    """Tills whose "Aplicable para Usuarios" list leaves this user out; an empty list is open to everyone."""
    if is_supervisor():
        return []
    users_by_profile = {}
    for row in frappe.get_all(
        "POS Profile User", filters={"parenttype": "POS Profile", "user": ["is", "set"]}, fields=["parent", "user"],
    ):
        users_by_profile.setdefault(row.parent, set()).add(row.user)
    return sorted(name for name, users in users_by_profile.items() if frappe.session.user not in users)


def _get_foreign_branches(company):
    """Branches that belong to another company; a branch belongs to the company whose POS Profiles use it."""
    return sorted(_get_profile_branches({"company": ["!=", company]}) - _get_profile_branches({"company": company}))


def _resolve_company_for_branch(branch=None, fallback_default=True):
    """Resolve the Company owning a Branch via its POS Profiles, with optional default-company fallback."""
    branch = cstr(branch).strip()
    if branch and frappe.db.has_column("POS Profile", "branch"):
        companies = frappe.get_all(
            "POS Profile",
            filters={"branch": branch, "company": ["is", "set"]},
            pluck="company",
            order_by="disabled asc, creation asc",
            limit=1,
        )
        if companies:
            return companies[0]
    return _get_default_company() if fallback_default else None


def _is_restaurant_pos_profile(doc):
    """Return True when a POS Profile has explicit restaurant configuration or KDS usage.

    Avoids blocking pure POS Awesome profiles where checkbox Custom Fields merely carry default=1.
    """
    explicit_value_fields = (
        "restaurant_tip_account",
        "restaurant_default_preset",
        "restaurant_precuenta_format",
        "restaurant_idle_wallpaper_background",
        "restaurant_idle_wallpaper_logo",
        "restaurant_display_image_1",
        "restaurant_display_image_2",
        "restaurant_display_image_3",
    )
    if any(cstr(doc.get(fieldname)).strip() for fieldname in explicit_value_fields):
        return True
    if cint(doc.get("restaurant_enable_self_order")) or cint(doc.get("restaurant_enable_self_invoicing")):
        return True
    if cstr(doc.get("print_format")).strip().startswith("Restaurante Formato"):
        return True
    if not doc.is_new() and doc.name:
        if frappe.db.exists("DocType", "Restaurant Preparation POS") and frappe.db.exists(
            "Restaurant Preparation POS", {"pos_profile": doc.name}
        ):
            return True
    return False


def validate_pos_profile_branch(doc, method=None):
    """POS Profile hook: require branch on active restaurant profiles, enforce one company per branch,
    and prevent branch changes while a shift or open orders exist."""
    if not doc.get("branch"):
        if not cint(doc.get("disabled")) and _is_restaurant_pos_profile(doc):
            frappe.throw(
                _("Debes asignar una Sucursal (Branch) al Perfil de POS de Restaurante antes de guardarlo.")
            )
        return
    other = frappe.db.get_value(
        "POS Profile", {"branch": doc.branch, "company": ["!=", doc.company], "name": ["!=", doc.name]},
        ["name", "company"], as_dict=True,
    )
    if other:
        frappe.throw(_("La sucursal {0} ya pertenece a la empresa {1} en el perfil {2}.").format(
            doc.branch, other.company, other.name
        ))
    if doc.is_new() or not doc.has_value_changed("branch"):
        return
    open_shift = frappe.db.get_value(
        "POS Opening Shift", {"pos_profile": doc.name, "docstatus": 1, "status": "Open"}, "name",
    ) if frappe.db.exists("DocType", "POS Opening Shift") else None
    if open_shift:
        frappe.throw(_("Cierra el turno de caja {0} antes de cambiar la sucursal de este perfil.").format(open_shift))
    foreign_accounts = frappe.db.count("Restaurant Order", {
        "pos_profile": doc.name, "status": "En curso", "branch": ["not in", ["", doc.branch]],
    })
    if foreign_accounts:
        frappe.throw(_(
            "Este perfil tiene {0} cuenta(s) abierta(s) de otra sucursal. Cóbralas o cancélalas antes de asignar la sucursal {1}."
        ).format(foreign_accounts, doc.branch))


def _get_default_company():
    company = frappe.defaults.get_user_default("Company") or frappe.defaults.get_global_default("company")
    if company and frappe.db.exists("Company", company):
        return company
    companies = frappe.get_all("Company", pluck="name", limit=1)
    return companies[0] if companies else None


def _get_default_customer():
    for candidate in ("CONSUMIDOR FINAL", "Consumidor Final"):
        if frappe.db.exists("Customer", candidate):
            return candidate
    customers = frappe.get_all("Customer", filters={"disabled": 0}, pluck="name", limit=1)
    return customers[0] if customers else None


def _get_default_pos_profile(company=None):
    """First enabled till for the company, preferring the user's branch and the tills the user may open."""
    filters = {"disabled": 0}
    if company:
        filters["company"] = company
    profiles = frappe.get_all(
        "POS Profile",
        filters=filters,
        fields=["name", "company", "currency", "selling_price_list", "warehouse", "customer", "branch"],
        order_by="creation asc",
    )
    if not profiles:
        return None
    branch = _get_assigned_user_branch()
    reserved = _get_reserved_profiles()
    # Own branch first, then the tills this user may open.
    profiles.sort(key=lambda row: (not (branch and row.branch == branch), row.name in reserved))
    return profiles[0]


def _resolve_shift_name(pos_opening_shift, missing_message):
    """The given POS Opening Shift, or the user's open one; throws missing_message when neither exists."""
    if not pos_opening_shift:
        active = _get_active_opening_shift(frappe.session.user)
        pos_opening_shift = active["name"] if active else None
    if not pos_opening_shift or not frappe.db.exists("POS Opening Shift", pos_opening_shift):
        frappe.throw(missing_message)
    return pos_opening_shift


def _get_active_opening_shift(user=None):
    user = user or frappe.session.user
    if not frappe.db.exists("DocType", "POS Opening Shift"):
        return None
    shifts = frappe.get_all(
        "POS Opening Shift",
        filters={"user": user, "docstatus": 1, "status": "Open"},
        fields=["name", "pos_profile", "company", "user", "period_start_date", "posting_date"],
        order_by="creation desc",
        limit=1,
    )
    if not shifts:
        return None
    shift = shifts[0]
    doc = frappe.get_doc("POS Opening Shift", shift.name)
    opening_total = sum(flt(row.amount) for row in (doc.balance_details or []))
    return {
        "name": doc.name,
        "pos_profile": doc.pos_profile,
        "company": doc.company,
        "user": doc.user,
        "cashier_name": get_fullname(doc.user),
        "period_start_date": str(doc.period_start_date),
        "posting_date": str(doc.posting_date),
        "opening_amount": flt(opening_total, 2),
        "balance_details": [
            {"mode_of_payment": row.mode_of_payment, "opening_amount": flt(row.amount, 2)}
            for row in (doc.balance_details or [])
        ],
    }


def _get_order_company():
    shift = _get_active_opening_shift(frappe.session.user)
    return shift["company"] if shift else _get_default_company()


def _check_order_company(doc, company=None):
    """Every operation on one order passes here: it must belong to the active company and branch."""
    if not doc.company or doc.company != (company or _get_order_company()):
        frappe.throw(_("La orden no pertenece a la empresa activa del punto de venta."), frappe.PermissionError)
    branch = _get_working_branch()
    if branch and doc.get("branch") and doc.branch != branch:
        frappe.throw(_("La orden pertenece a la sucursal {0}, distinta a la tuya ({1}).").format(doc.branch, branch), frappe.PermissionError)


def _authorize_sensitive_operation(action, order_name, supervisor_user=None, supervisor_pin=None, reason="", require_reason=True):
    """Authorize a sensitive POS operation via active supervisor session or supervisor PIN."""
    clean_reason = cstr(reason or "").strip()
    if is_supervisor():
        if require_reason and not clean_reason:
            frappe.throw(_("Debes ingresar el motivo obligatorio de la cancelación."), frappe.ValidationError)
        return {"authorized": True, "supervisor": frappe.session.user, "reason": clean_reason}

    auth = verify_supervisor_authorization(
        supervisor_user,
        supervisor_pin,
        action,
        order_name=order_name,
        reason=clean_reason,
        require_reason=require_reason,
        log_success=False,
    )
    if require_reason and not clean_reason:
        frappe.throw(_("Debes ingresar el motivo obligatorio de la cancelación."), frappe.ValidationError)
    return {"authorized": True, "supervisor": auth["supervisor"], "reason": clean_reason}
