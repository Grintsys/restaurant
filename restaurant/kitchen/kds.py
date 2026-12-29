"""Preparation screens backed by native Frappe permissions and documents."""

import hashlib
import json

import frappe
from frappe import _
from frappe.permissions import get_doc_permissions, get_role_permissions
from frappe.utils import cint, cstr, get_datetime, now_datetime

from restaurant.orders.serialization import _serialize_order
from restaurant.pos_context import _check_order_company, _get_order_company, _require_pos_user
from restaurant.pos_settings.stations import _row_stations
from restaurant.utils import MANAGER_ROLES, is_row_cancelled, load_document_for_save

DISPLAY = "Restaurant Preparation Display"
STAGE = "Restaurant Preparation Stage"
TICKET = "Restaurant Preparation Ticket"
ORDER = "Restaurant Order"


def _parse_data(data):
    if isinstance(data, str):
        data = frappe.parse_json(data)
    if not isinstance(data, dict):
        frappe.throw(_("Los datos de preparación no son válidos."))
    return data


def _parse_list(value):
    if not value:
        return []
    if isinstance(value, str):
        try:
            value = json.loads(value)
        except (ValueError, TypeError):
            return []
    return value if isinstance(value, list) else []


def _stage_data(doc):
    return {
        "name": doc.name,
        "stage_name": doc.stage_name,
        "color": doc.color,
        "alert_minutes": cint(doc.alert_minutes),
        "modified": str(doc.modified) if doc.modified else "",
    }


def _read_stages(names=None, check_permission=True):
    """Stage settings with one query: the given stages in that order, or the whole catalog."""
    if names is not None and not names:
        return []
    reader = frappe.get_list if check_permission else frappe.get_all
    rows = reader(
        STAGE,
        filters={"name": ["in", list(names)]} if names is not None else None,
        fields=["name", "stage_name", "color", "alert_minutes", "modified"],
        order_by="stage_name asc",
        limit_page_length=0,
    )
    found = {row.name: _stage_data(row) for row in rows}
    if names is None:
        return list(found.values())
    if check_permission and len(found) < len(set(names)):
        frappe.throw(_("No tienes acceso a una de las etapas de esta pantalla."), frappe.PermissionError)
    return [found[name] for name in names if name in found]


def _display_dict(row, pos_profiles, item_groups, stages, can_write):
    """One shape for a preparation screen, however it was read."""
    return {
        "name": row.name,
        "display_name": row.display_name,
        "description": row.description or "",
        "enabled": cint(row.enabled),
        "auto_clear": cint(row.auto_clear),
        "auto_clear_minutes": cint(row.auto_clear_minutes),
        "branch": cstr(row.branch),
        "company": cstr(row.get("company") or ""),
        "pos_profiles": pos_profiles,
        "item_groups": item_groups,
        "stages": stages,
        "modified": str(row.modified) if row.modified else "",
        "can_write": can_write,
    }


def _display_data(doc, check_permission=True):
    """Settings of one screen; order routing skips the read checks after checking access to the order."""
    return _display_dict(
        doc,
        [row.pos_profile for row in doc.get("pos_profiles", [])],
        [row.item_group for row in doc.get("item_groups", [])],
        _read_stages([row.stage for row in doc.get("stages", [])], check_permission),
        bool(get_doc_permissions(doc).get("write")) if check_permission else False,
    )


def _enabled_displays():
    """Every enabled screen, read privately to route an order the caller already may write."""
    return [
        _display_data(frappe.get_doc(DISPLAY, name), check_permission=False)
        for name in frappe.get_all(DISPLAY, filters={"enabled": 1}, pluck="name", order_by="name asc")
    ]


def _read_displays_batch(stage_by_name, active_branch=None, company=None):
    """Load the permitted preparation displays with their child tables in 4 batch queries."""
    effective_company = company or _get_order_company()
    has_company_field = frappe.get_meta(DISPLAY).has_field("company")
    display_filters = {}
    if effective_company and has_company_field:
        display_filters["company"] = effective_company
    display_fields = [
        "name", "display_name", "description", "enabled", "branch",
        "auto_clear", "auto_clear_minutes", "modified",
    ]
    if has_company_field:
        display_fields.append("company")
    rows = frappe.get_list(
        DISPLAY,
        filters=display_filters,
        fields=display_fields,
        order_by="display_name asc, name asc",
        limit_page_length=0,
    )
    if active_branch:
        rows = [
            row for row in rows
            if row.branch == active_branch
            or (not row.branch and (not effective_company or (has_company_field and row.get("company") == effective_company)))
        ]
    if not rows:
        return []
    children = {}
    for doctype, fieldname in (
        ("Restaurant Preparation POS", "pos_profile"),
        ("Restaurant Command Group", "item_group"),
        ("Restaurant Preparation Display Stage", "stage"),
    ):
        for child in frappe.get_all(
            doctype,
            filters={"parent": ["in", [row.name for row in rows]], "parenttype": DISPLAY},
            fields=["parent", fieldname],
            order_by="idx asc",
            limit_page_length=0,
        ):
            if child.get(fieldname):
                children.setdefault((child.parent, fieldname), []).append(child.get(fieldname))
    can_write = bool(get_role_permissions(DISPLAY).get("write"))
    return [
        _display_dict(
            row,
            children.get((row.name, "pos_profile"), []),
            children.get((row.name, "item_group"), []),
            [stage_by_name[name] for name in children.get((row.name, "stage"), []) if name in stage_by_name],
            can_write,
        )
        for row in rows
    ]


def _eligible_items(doc, display, station=None):
    if (
        (display.get("company") and doc.get("company") and doc.company != display["company"])
        or (display["branch"] and doc.get("branch") != display["branch"])
        or doc.status not in ("En curso", "Facturada")
        or cint(doc.docstatus) == 2
        or doc.kds_status == "Sin enviar"
        or (display["pos_profiles"] and doc.pos_profile not in display["pos_profiles"])
    ):
        return []
    groups = set(display["item_groups"])
    station = cstr(station).strip()
    if station in ("Todas las estaciones", "ALL", "Todas"):
        station = ""
    return [
        row for row in doc.items
        if row.kds_status not in (None, "", "Pendiente")
        and (not groups or row.item_group in groups)
        and (not station or station in _row_stations(row))
    ]


def ticket_name(display_name, order_name):
    """Use a deterministic primary key to enforce one ticket per screen/order."""
    value = json.dumps([display_name, order_name], ensure_ascii=False)
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _ticket_contexts(doc, display, for_update=False, preloaded_tickets=None):
    """Assign each row to one persisted segment; new rows belong to the base."""
    eligible = _eligible_items(doc, display)
    if not eligible:
        return []
    base_name = ticket_name(display["name"], doc.name)
    if preloaded_tickets is not None:
        tickets = list(preloaded_tickets)
    else:
        records = frappe.db.get_values(
            TICKET, {"preparation_display": display["name"], "restaurant_order": doc.name},
            ["name"], as_dict=True, for_update=for_update,
        )
        tickets = [frappe.get_doc(TICKET, row.name, for_update=for_update) for row in records]
    imported = sorted((ticket for ticket in tickets if ticket.name != base_name), key=lambda ticket: ticket.name)
    contexts, assigned = [], set()
    for ticket in imported:
        known = set(_parse_list(ticket.included_item_names_json))
        rows = [row for row in eligible if row.name in known and row.name not in assigned]
        if rows:
            contexts.append((ticket, rows))
            assigned.update(row.name for row in rows)
    base = next((ticket for ticket in tickets if ticket.name == base_name), None)
    remaining = [row for row in eligible if row.name not in assigned]
    if remaining:
        contexts.insert(0, (base, remaining))
    return contexts


def _legacy_index(doc, stages):
    if doc.kds_status in ("Entregado", "Cerrado"):
        return len(stages) - 1
    if doc.kds_status == "Listo":
        return len(stages) - 2
    return 0


def _ticket_projection(doc, display, ticket, eligible):
    """Project legacy data without inserting or modifying historical records."""
    stages = _parse_list(ticket.stages_json) if ticket else []
    stages = stages or display["stages"]
    if not stages:
        frappe.throw(_("La pantalla no tiene etapas de preparación configuradas."))
    item_names = {row.name for row in eligible}
    old_names = set(_parse_list(ticket.get("included_item_names_json"))) if ticket else set()
    new_names = {
        row.name for row in eligible
        if row.name not in old_names and row.kds_status not in ("Entregado", "Cerrado", "Cancelado")
    }
    added_items = bool(ticket and old_names and new_names)
    active_names = set(_parse_list(ticket.get("active_item_names_json"))) if ticket else item_names
    active_names = active_names.intersection(item_names) if active_names else item_names
    index = max(0, min(cint(ticket.stage_index), len(stages) - 1)) if ticket else _legacy_index(doc, stages)
    completed = set(_parse_list(ticket.completed_items_json)) if ticket else set()
    if not ticket and index == 0:
        completed = {row.name for row in eligible if row.kds_status in ("Listo", "Entregado", "Cerrado", "Cancelado")}
    started_at = ticket.stage_started_at if ticket else doc.sent_to_kitchen_at or doc.creation
    completed_at = ticket.completed_at if ticket else (
        doc.modified if doc.kds_status in ("Entregado", "Cerrado") else None
    )
    cleared_at = ticket.cleared_at if ticket else (doc.modified if doc.kds_status == "Cerrado" else None)
    if not ticket and doc.kds_status == "En preparación":
        current_names = {row.name for row in eligible if row.kds_status not in ("Entregado", "Cerrado")}
        if current_names:
            active_names = current_names
    if added_items:
        finished_batch = index == len(stages) - 1 or cleared_at
        active_names = new_names if finished_batch else active_names | new_names
        if finished_batch:
            stages = display["stages"]
        index, completed = 0, set()
        started_at, completed_at, cleared_at = doc.sent_to_kitchen_at or doc.modified, None, None
    return {
        "stages": stages,
        "stage_index": index,
        "completed_item_names": sorted(completed.intersection(active_names)),
        "active_item_names": sorted(active_names),
        "stage_started_at": started_at or now_datetime(),
        "completed_at": completed_at,
        "cleared_at": cleared_at,
        "added_items": added_items,
    }


def _is_retired(projection, display, current_time):
    if projection["cleared_at"]:
        return True
    return bool(
        display["auto_clear"] and projection["completed_at"]
        and projection["stage_index"] == len(projection["stages"]) - 1
        and (current_time - get_datetime(projection["completed_at"])).total_seconds()
        >= cint(display["auto_clear_minutes"]) * 60
    )


def _serialize_ticket(doc, display, ticket, eligible, current_time, serial_ctx=None):
    projection = _ticket_projection(doc, display, ticket, eligible)
    if not projection["active_item_names"] or _is_retired(projection, display, current_time):
        return None
    serialized = _serialize_order(doc, serial_ctx=serial_ctx)
    names = set(projection["active_item_names"])
    serialized["items"] = [row for row in serialized["items"] if row["name"] in names]
    serialized.update({
        "ticket_name": ticket.name if ticket else ticket_name(display["name"], doc.name),
        "stage_index": projection["stage_index"],
        "stages": projection["stages"],
        "kds_stage": projection["stages"][projection["stage_index"]]["name"],
        "completed_item_names": projection["completed_item_names"],
        "kds_timer_start": str(projection["stage_started_at"]),
        "kds_wait_minutes": max(0, int((current_time - get_datetime(projection["stage_started_at"])).total_seconds() // 60)),
        "completed_at": str(projection["completed_at"]) if projection["completed_at"] else "",
    })
    return serialized


@frappe.whitelist()
def get_kds_state(display_name=None, station=None):
    """Read persisted preparation configuration and permitted active orders in batched queries."""
    from restaurant.orders.serialization import _load_orders_batch, build_order_serialization_context
    from restaurant.pos_context import _get_working_branch

    _require_pos_user()
    active_branch = _get_working_branch()
    active_company = _get_order_company()

    stages_catalog = _read_stages()
    stage_by_name = {s["name"]: s for s in stages_catalog}

    displays = _read_displays_batch(
        stage_by_name=stage_by_name,
        active_branch=active_branch,
        company=active_company,
    )
    selected = next((row for row in displays if row["name"] == display_name), None)
    if display_name and not selected:
        frappe.throw(_("No tienes acceso a la pantalla seleccionada."), frappe.PermissionError)
    if not selected:
        selected = next((row for row in displays if row["enabled"]), None)
    if selected and not frappe.has_permission(DISPLAY, ptype="read", doc=selected["name"]):
        frappe.throw(_("No tienes acceso a la pantalla seleccionada."), frappe.PermissionError)

    now = now_datetime()
    order_filters = {
        "company": active_company,
        "status": ["in", ["En curso", "Facturada"]],
        "docstatus": ["!=", 2],
        "kds_status": ["in", ["En preparación", "Listo", "Entregado"]],
    }
    if active_branch:
        order_filters["branch"] = active_branch

    documents = _load_orders_batch(
        filters=order_filters,
        order_by="sent_to_kitchen_at asc, creation asc",
        limit_page_length=0,
        use_list_perms=True,
    )
    serial_ctx = build_order_serialization_context(documents)

    enabled_display_names = [d["name"] for d in displays if d["enabled"]]
    order_names = [d.name for d in documents]
    tickets_by_key = {}
    if enabled_display_names and order_names:
        ticket_rows = frappe.get_all(
            TICKET,
            filters={
                "preparation_display": ["in", enabled_display_names],
                "restaurant_order": ["in", order_names],
            },
            fields=[
                "name", "preparation_display", "restaurant_order", "stage_index",
                "completed_items_json", "stages_json", "included_item_names_json",
                "active_item_names_json", "stage_started_at", "completed_at", "cleared_at",
            ],
            limit_page_length=5000,
        )
        for trow in ticket_rows:
            tickets_by_key.setdefault(
                (trow.preparation_display, trow.restaurant_order), []
            ).append(trow)

    orders = []
    stations = {"Todas las estaciones", "Cocina General"}
    for display in displays:
        display["in_progress_count"] = 0
        display["avg_wait_minutes"] = 0
        total_wait = 0
        if not display["enabled"]:
            continue
        for doc in documents:
            eligible = _eligible_items(doc, display)
            if not eligible:
                continue
            for item in eligible:
                stations.update(_row_stations(item))
            preloaded = tickets_by_key.get((display["name"], doc.name), [])
            contexts = _ticket_contexts(doc, display, preloaded_tickets=preloaded)
            for batch_index, (ticket, batch_items) in enumerate(contexts, 1):
                serialized = _serialize_ticket(
                    doc, display, ticket, batch_items, now, serial_ctx=serial_ctx
                )
                if not serialized:
                    continue
                serialized.update({"batch_index": batch_index, "batch_count": len(contexts)})
                if serialized["stage_index"] < len(serialized["stages"]) - 1:
                    display["in_progress_count"] += 1
                    total_wait += serialized["kds_wait_minutes"]
                if selected and selected["name"] == display["name"]:
                    filtered = _eligible_items(doc, display, station)
                    names = {item.name for item in filtered}
                    serialized["items"] = [item for item in serialized["items"] if item["name"] in names]
                    if serialized["items"]:
                        orders.append(serialized)
        if display["in_progress_count"]:
            display["avg_wait_minutes"] = round(total_wait / display["in_progress_count"])

    return {
        "displays": displays,
        "selected_display": selected["name"] if selected else None,
        "active_branch": active_branch or "",
        "orders": orders,
        "stations": sorted(stations),
        "stages_catalog": stages_catalog,
        "server_now": str(now),
        "can_create_display": bool(get_role_permissions(DISPLAY).get("create")),
        "can_create_stage": bool(get_role_permissions(STAGE).get("create")),
    }


def _editable_doc(doctype, data):
    return load_document_for_save(
        doctype, data,
        _("Recarga la configuración antes de guardar los cambios."),
        _("No tienes permiso para crear esta configuración."),
    )


def save_display(data):
    """Save only the declared configuration fields through the native controller.

    Not exposed: managers configure screens in the native Restaurant Preparation Display form. Setup and tests use it.
    """
    _require_pos_user()
    data = _parse_data(data)
    doc = _editable_doc(DISPLAY, data)
    for field in ("display_name", "description", "branch", "company", "enabled", "auto_clear", "auto_clear_minutes"):
        if field in data:
            doc.set(field, data[field])
    for field, link_field in (("pos_profiles", "pos_profile"), ("item_groups", "item_group"), ("stages", "stage")):
        if field not in data:
            continue
        if not isinstance(data[field], list):
            frappe.throw(_("Las selecciones de la pantalla deben ser listas válidas."))
        names = [row.get(link_field) if isinstance(row, dict) else row for row in data[field]]
        if any(not isinstance(name, str) or not name.strip() for name in names):
            frappe.throw(_("Selecciona valores válidos para la pantalla."))
        doc.set(field, [{link_field: name} for name in names])
    doc.save()
    return _display_data(doc)


def _locked_context(display_name, order_name, ticket_id=None):
    _require_pos_user()
    if any(not isinstance(name, str) or not name.strip() or len(name) > 140 for name in (display_name, order_name)):
        frappe.throw(_("Selecciona una pantalla y una orden válidas."))
    display_name, order_name = display_name.strip(), order_name.strip()
    display_doc = frappe.get_doc(DISPLAY, display_name)
    display_doc.check_permission("read")
    if not display_doc.enabled:
        frappe.throw(_("Esta pantalla de preparación está desactivada."))
    display = _display_data(display_doc)
    # The parent lock serializes ticket creation, kitchen updates and POS edits.
    if not frappe.db.get_value(ORDER, order_name, "name", for_update=True):
        frappe.throw(_("La orden seleccionada no existe."), frappe.DoesNotExistError)
    doc = frappe.get_doc(ORDER, order_name, for_update=True)
    _check_order_company(doc)
    doc.check_permission("read")
    doc.check_permission("write")
    eligible = _eligible_items(doc, display)
    if not eligible:
        frappe.throw(_("La orden no tiene productos enviados a esta pantalla."))
    contexts = _ticket_contexts(doc, display, for_update=True)
    if ticket_id:
        if not isinstance(ticket_id, str) or len(ticket_id) > 140:
            frappe.throw(_("El identificador del ticket no es válido."))
        match = next((context for context in contexts if (
            context[0].name if context[0] else ticket_name(display["name"], doc.name)
        ) == ticket_id), None)
        if not match:
            frappe.throw(_("El ticket no pertenece a esta orden y pantalla."), frappe.PermissionError)
        ticket, eligible = match
    elif len(contexts) == 1:
        ticket, eligible = contexts[0]
    else:
        frappe.throw(_("Selecciona el ticket de preparación que deseas actualizar."))
    projection = _ticket_projection(doc, display, ticket, eligible)
    return doc, display, ticket, eligible, projection


def _check_expected_stage(projection, expected_stage):
    actual = projection["stages"][projection["stage_index"]]["name"]
    if not expected_stage or cstr(expected_stage) != actual:
        frappe.throw(_("La orden cambió de etapa. Actualiza la pantalla antes de continuar."), frappe.TimestampMismatchError)


def _materialize_ticket(doc, display, ticket, eligible, projection):
    if not ticket:
        ticket = frappe.new_doc(TICKET)
        ticket.name = ticket_name(display["name"], doc.name)
        ticket.preparation_display = display["name"]
        ticket.restaurant_order = doc.name
    ticket.stages_json = json.dumps(projection["stages"], ensure_ascii=False)
    ticket.stage_index = projection["stage_index"]
    ticket.completed_items_json = json.dumps(projection["completed_item_names"])
    ticket.stage_started_at = projection["stage_started_at"]
    ticket.completed_at = projection["completed_at"]
    ticket.cleared_at = projection["cleared_at"]
    ticket.included_item_names_json = json.dumps([row.name for row in eligible])
    ticket.active_item_names_json = json.dumps(projection["active_item_names"])
    return ticket


def _persist_ticket(ticket):
    # Ticket permissions prohibit direct Desk/API writes; operational access was
    # checked on both linked documents before this private persistence step.
    ticket.save(ignore_permissions=True)
    from restaurant.kitchen.kitchen_timing import update_preparation_measurement

    update_preparation_measurement(ticket)


def _capture_enabled_screen_tickets(doc):
    """Freeze peer screens before changing the shared legacy order status.

    The caller holds the order lock and has verified write access. Capturing
    these operational snapshots only during POST keeps reads side-effect free
    and lets an untouched screen resume after being disabled temporarily.
    """
    for display in _enabled_displays():
        for ticket, eligible in _ticket_contexts(doc, display, for_update=True):
            if ticket:
                continue
            projection = _ticket_projection(doc, display, None, eligible)
            ticket = _materialize_ticket(doc, display, None, eligible, projection)
            _persist_ticket(ticket)


def _sync_legacy_status(doc):
    """Update only operational fields after all relevant screens agree."""
    phases = []
    item_phases = {}
    for display in _enabled_displays():
        eligible = _eligible_items(doc, display)
        if not eligible:
            continue
        for ticket, batch_items in _ticket_contexts(doc, display, for_update=True):
            projection = _ticket_projection(doc, display, ticket, batch_items)
            index, count = projection["stage_index"], len(projection["stages"])
            phase = 3 if projection["cleared_at"] else 2 if index == count - 1 else 1 if index == count - 2 else 0
            active_names = set(projection["active_item_names"])
            if not active_names:
                phase = 2
            phases.append(phase)
            for item in batch_items:
                previous_phase = 3 if item.kds_status == "Cerrado" else 2
                item_phases.setdefault(item.name, []).append(phase if item.name in active_names else previous_phase)
    if not phases:
        return
    # Retirement belongs to each screen's ticket. A global closed order would
    # hide unfinished tickets when another screen is disabled and later resumed.
    status = ("En preparación", "Listo", "Entregado", "Entregado")[min(phases)]
    if doc.kds_status != status:
        frappe.db.set_value(ORDER, doc.name, "kds_status", status, update_modified=False)
        doc.kds_status = status
    for row in doc.items:
        if is_row_cancelled(row):
            continue
        row_phases = item_phases.get(row.name)
        if row_phases:
            row_status = ("En preparación", "Listo", "Entregado", "Entregado")[min(row_phases)]
            if row.kds_status != row_status:
                frappe.db.set_value("Restaurant Order Item", row.name, "kds_status", row_status, update_modified=False)
                row.kds_status = row_status


def publish_kds_realtime_update(doc=None, method=None, source="order_event"):
    """Invalidate KDS/POS after commit; shared events must not identify orders, so doc is never sent."""
    if getattr(frappe.flags, "in_install", False) or getattr(frappe.flags, "in_migrate", False) or getattr(frappe.flags, "in_patch", False):
        return
    try:
        payload = {
            "source": cstr(method or source or "order_event"),
            "ts": cstr(now_datetime()),
        }
        frappe.publish_realtime("restaurant_kds_update", payload, after_commit=True)
    except Exception:
        frappe.log_error("Restaurant: KDS realtime update failed")


def _mutation_result(doc, display, ticket, eligible):
    _persist_ticket(ticket)
    _capture_enabled_screen_tickets(doc)
    _sync_legacy_status(doc)
    serialized = _serialize_ticket(doc, display, ticket, eligible, now_datetime())
    publish_kds_realtime_update(source="kds_ticket")
    return {
        "ticket_name": ticket.name,
        "order": serialized,
    }


@frappe.whitelist(methods=["POST"])
def toggle_item(display_name, order_name, item_name, expected_stage, completed=1, ticket_id=None):
    """Set a dish mark once, advancing only when every eligible dish is marked."""
    doc, display, ticket, eligible, projection = _locked_context(display_name, order_name, ticket_id)
    _check_expected_stage(projection, expected_stage)
    if _is_retired(projection, display, now_datetime()) or projection["stage_index"] == len(projection["stages"]) - 1:
        frappe.throw(_("Esta orden ya terminó su preparación en esta pantalla."))
    if completed not in (0, 1, "0", "1", False, True):
        frappe.throw(_("La marca del producto no es válida."))
    if item_name not in set(projection["active_item_names"]):
        frappe.throw(_("El producto no pertenece a esta orden y pantalla."))
    ticket = _materialize_ticket(doc, display, ticket, eligible, projection)
    marked = set(projection["completed_item_names"])
    if cint(completed):
        marked.add(item_name)
    else:
        marked.discard(item_name)
    if marked == set(projection["active_item_names"]):
        ticket.stage_index += 1
        ticket.stage_started_at = now_datetime()
        ticket.completed_items_json = "[]"
        if ticket.stage_index == len(projection["stages"]) - 1:
            ticket.completed_at = ticket.stage_started_at
    else:
        ticket.completed_items_json = json.dumps(sorted(marked))
    return _mutation_result(doc, display, ticket, eligible)


@frappe.whitelist(methods=["POST"])
def dismiss_ticket(display_name, order_name, expected_stage=None, ticket_id=None):
    """Retire a completed ticket without deleting the order or its history."""
    doc, display, ticket, eligible, projection = _locked_context(display_name, order_name, ticket_id)
    if expected_stage is not None:
        _check_expected_stage(projection, expected_stage)
    if projection["stage_index"] != len(projection["stages"]) - 1:
        frappe.throw(_("Solo puedes retirar órdenes de la etapa completada."))
    ticket = _materialize_ticket(doc, display, ticket, eligible, projection)
    ticket.cleared_at = ticket.cleared_at or now_datetime()
    return _mutation_result(doc, display, ticket, eligible)


MAX_TICKETS_PER_CLEAR = 500


@frappe.whitelist(methods=["POST"])
def clear_tickets(display_name, tickets, completed_only=1):
    """Retire several tickets from one screen in a single transaction.

    Only the screen ticket is retired: the order, its items and its invoice stay untouched, and a
    new item sent to the kitchen shows the order again. Retiring tickets still in preparation is
    reserved to restaurant managers.
    """
    rows = _parse_list(tickets)
    completed_only = cint(completed_only)
    if len(rows) > MAX_TICKETS_PER_CLEAR:
        frappe.throw(_("Hay demasiadas órdenes para limpiar a la vez."))
    if not completed_only and not set(MANAGER_ROLES).intersection(frappe.get_roles()):
        frappe.throw(
            _("Solo un gerente del restaurante puede limpiar órdenes que siguen en preparación."),
            frappe.PermissionError,
        )
    cleared = 0
    for row in rows:
        if not isinstance(row, dict):
            frappe.throw(_("La lista de órdenes para limpiar no es válida."))
        doc, display, ticket, eligible, projection = _locked_context(
            display_name, row.get("order_name"), row.get("ticket_id")
        )
        if completed_only and projection["stage_index"] != len(projection["stages"]) - 1:
            continue
        ticket = _materialize_ticket(doc, display, ticket, eligible, projection)
        ticket.cleared_at = ticket.cleared_at or now_datetime()
        _mutation_result(doc, display, ticket, eligible)
        cleared += 1
    return {"cleared": cleared}


def _rewind_ticket(display_name, order_name, expected_stage, first=False, ticket_id=None):
    doc, display, ticket, eligible, projection = _locked_context(display_name, order_name, ticket_id)
    _check_expected_stage(projection, expected_stage)
    ticket = _materialize_ticket(doc, display, ticket, eligible, projection)
    ticket.stage_index = 0 if first else max(0, ticket.stage_index - 1)
    ticket.completed_items_json = "[]"
    ticket.completed_at = None
    ticket.cleared_at = None
    ticket.stage_started_at = now_datetime()
    return _mutation_result(doc, display, ticket, eligible)


@frappe.whitelist(methods=["POST"])
def reset_ticket(display_name, order_name, expected_stage, ticket_id=None):
    """Return a ticket to its initial stage with a new server-side timer."""
    return _rewind_ticket(display_name, order_name, expected_stage, first=True, ticket_id=ticket_id)


@frappe.whitelist(methods=["POST"])
def move_previous_stage(display_name, order_name, expected_stage, ticket_id=None):
    """Undo a preparation-stage transition without altering financial documents."""
    return _rewind_ticket(display_name, order_name, expected_stage, ticket_id=ticket_id)
