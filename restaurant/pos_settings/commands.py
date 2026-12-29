"""Kitchen destination configuration backed by native Frappe documents."""

import frappe
from frappe import _
from frappe.permissions import get_doc_permissions, get_role_permissions
from frappe.utils import cstr

from restaurant.pos_context import _resolve_company_for_branch
from restaurant.pos_settings.stations import (
    DEFAULT_PRINTER_PORT,
    PAPER_WIDTHS,
    PRINT_MODE_COMPUTER,
    PRINT_MODE_NETWORK,
    PRINT_MODE_SCREEN,
    PRINT_MODES,
    validate_printer_address,
)
from restaurant.utils import (
    LIST_PAGE_LENGTH_LIMIT,
    check_readable_link as _check_readable_link,
    load_document_for_save,
    parse_list_filters,
    parse_whole_number as _whole_number,
    validate_bool_flag,
)

DOCTYPE = "Restaurant Command"


def _require_permission(permission):
    if not frappe.has_permission(DOCTYPE, permission):
        frappe.throw(_("No tienes permiso para administrar comandas."), frappe.PermissionError)


@frappe.whitelist()
def get_commands(search="", start=0, page_length=20, filters=None):
    """List destinations with native user permissions and bounded pagination."""
    _require_permission("read")
    if not isinstance(search, str) or len(search) > 140:
        frappe.throw(_("La búsqueda debe ser un texto de hasta 140 caracteres."))
    offset = _whole_number(start, _("Inicio de página"), 0)
    size = _whole_number(page_length, _("Tamaño de página"), 1)
    if size > LIST_PAGE_LENGTH_LIMIT:
        frappe.throw(_("El tamaño de página no puede superar 2500 comandas."))
    list_filters = parse_list_filters(DOCTYPE, filters)
    pattern = "%" + search.strip() + "%"
    rows = frappe.get_list(
        DOCTYPE,
        fields=[
            "name",
            "command_name",
            "branch",
            "company",
            "enabled",
            "print_mode",
            "printer_name",
            "printer_ip",
            "printer_port",
        ],
        filters=list_filters,
        or_filters={field: ["like", pattern] for field in ("command_name", "branch")} if search.strip() else None,
        order_by="command_name asc, name asc", limit_start=offset, limit_page_length=size + 1,
    )
    items = []
    for row in rows[:size]:
        doc = frappe.get_doc(DOCTYPE, row.name)
        doc.check_permission("read")
        doc.apply_fieldlevel_read_permissions()
        items.append({
            **row, "groups": [entry.item_group for entry in doc.get("groups", [])],
            "can_write": bool(get_doc_permissions(doc).get("write")),
        })
    return {
        "items": items, "has_next": len(rows) > size, "start": offset,
        "can_create": bool(get_role_permissions(DOCTYPE).get("create")),
    }


@frappe.whitelist()
def get_editor_context(name=None):
    """Expose the saved selection and every readable native item group."""
    if name:
        doc = frappe.get_doc(DOCTYPE, name)
        doc.check_permission("read")
        doc.apply_fieldlevel_read_permissions()
    else:
        _require_permission("create")
        doc = frappe.new_doc(DOCTYPE)
    groups = frappe.get_list(
        "Item Group", fields=["name", "parent_item_group", "is_group"],
        order_by="lft asc", limit_page_length=0,
    )
    return {
        "doc": doc.as_dict(), "groups": groups,
        "print_modes": {
            "options": list(PRINT_MODES), "computer": PRINT_MODE_COMPUTER,
            "network": PRINT_MODE_NETWORK, "screen": PRINT_MODE_SCREEN,
        },
        "can_write": bool(get_doc_permissions(doc).get("write")) if name else True,
    }


@frappe.whitelist(methods=["POST"])
def save_command(document):
    """Accept editable fields only; preserve permission and timestamp checks."""
    if isinstance(document, str):
        document = frappe.parse_json(document)
    if not isinstance(document, dict) or document.get("doctype") not in (None, DOCTYPE):
        frappe.throw(_("Los datos de la comanda no son válidos."))
    doc = load_document_for_save(
        DOCTYPE, document,
        _("Recarga la comanda antes de guardar los cambios."),
        _("No tienes permiso para administrar comandas."),
    )
    for fieldname in (
        "command_name",
        "branch",
        "company",
        "enabled",
        "print_mode",
        "printer_name",
        "printer_ip",
        "printer_port",
        "paper_width_mm",
        "auto_print_on_send",
        "print_logo",
        "print_recipe",
    ):
        if fieldname in document:
            doc.set(fieldname, document[fieldname])
    groups = document.get("groups")
    if not isinstance(groups, list) or any(
        not isinstance(row, dict) or not isinstance(row.get("item_group"), str) for row in groups
    ):
        frappe.throw(_("Selecciona los grupos de la comanda."))
    doc.set("groups", [{"item_group": row["item_group"]} for row in groups])
    doc.save()
    doc.apply_fieldlevel_read_permissions()
    return doc.as_dict()


def validate_command(doc):
    """Apply the same business rules to modal, native form, API and imports."""
    # Station routing is cached per request; a saved change must be seen by the same request.
    frappe.local._restaurant_commands_cache = None
    doc.command_name = cstr(doc.command_name).strip()
    if not doc.command_name or len(doc.command_name) > 140:
        frappe.throw(_("Ingresa un nombre de comanda de hasta 140 caracteres."))
    if not doc.branch:
        frappe.throw(_("Selecciona la sucursal de la comanda."))
    _check_readable_link("Branch", doc.branch)
    doc.company = cstr(doc.get("company")).strip() or _resolve_company_for_branch(doc.branch)
    if doc.company:
        _check_readable_link("Company", doc.company)
        branch_company = _resolve_company_for_branch(doc.branch, fallback_default=False)
        if branch_company and doc.company != branch_company:
            frappe.throw(
                _("La sucursal {0} pertenece a la empresa {1}, no a {2}.").format(
                    doc.branch, branch_company, doc.company
                )
            )
    doc.enabled = validate_bool_flag(doc.enabled, _("estado de la comanda"))
    _validate_printer(doc)
    if not doc.get("groups"):
        frappe.throw(_("Selecciona al menos un grupo para la comanda."))
    selected = set()
    for row in doc.groups:
        if not row.item_group or row.item_group in selected:
            frappe.throw(_("Selecciona grupos válidos sin repetirlos dentro de la comanda."))
        _check_selectable_group(row.item_group)
        selected.add(row.item_group)
    # Serialize duplicate-name checks while allowing groups at multiple destinations.
    frappe.db.get_value("Branch", doc.branch, "name", for_update=True)
    duplicates = frappe.db.sql(
        """select name from `tabRestaurant Command`
        where branch = %s and command_name = %s and name != %s for update""",
        (doc.branch, doc.command_name, doc.name or ""),
    )
    if duplicates:
        frappe.throw(_("Ya existe una comanda con ese nombre en la sucursal."))


def _validate_printer(doc):
    doc.print_mode = cstr(doc.print_mode or PRINT_MODE_COMPUTER).strip()
    if doc.print_mode not in PRINT_MODES:
        frappe.throw(_("Elige dónde se imprime la comanda."))
    doc.paper_width_mm = cstr(doc.paper_width_mm or PAPER_WIDTHS[0]).strip()
    if doc.paper_width_mm not in PAPER_WIDTHS:
        frappe.throw(_("Elige un ancho de papel válido (80mm o 58mm)."))
    doc.auto_print_on_send = validate_bool_flag(doc.auto_print_on_send, _("impresión automática"))
    doc.print_logo = validate_bool_flag(doc.print_logo or 0, _("imprimir el logo"))
    doc.print_recipe = validate_bool_flag(doc.print_recipe or 0, _("imprimir los componentes de la receta"))
    doc.printer_name = cstr(doc.printer_name).strip()
    if len(doc.printer_name) > 140:
        frappe.throw(_("El nombre de la impresora puede tener hasta 140 caracteres."))
    if doc.print_mode == PRINT_MODE_NETWORK:
        doc.printer_ip, doc.printer_port = validate_printer_address(
            doc.printer_ip, doc.printer_port or DEFAULT_PRINTER_PORT
        )
    else:
        # Only a network printer uses an address; keep no stale IP that could be dialed later.
        doc.printer_ip = ""
        doc.printer_port = DEFAULT_PRINTER_PORT


def _check_selectable_group(name):
    group = frappe.get_doc("Item Group", name)
    allowed = group.has_permission("read") or group.has_permission("select")
    if not allowed or not frappe.permissions.has_user_permission(group):
        frappe.throw(_("No tienes permiso para seleccionar ese grupo."), frappe.PermissionError)
