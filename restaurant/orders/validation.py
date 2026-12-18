"""Restaurant Order validation and table status synchronization."""

import frappe
from frappe import _
from frappe.utils import cint, cstr, flt

from restaurant.catalog.taxes import _get_item_tax_rates
from restaurant.checkout.option_components import resolve_chosen_options
from restaurant.pos_auth import is_supervisor, is_waiter_only, user_can_invoice
from restaurant.pos_context import _get_active_user_branch, _get_default_customer, _get_order_company
from restaurant.pos_settings.stations import GENERAL_STATION, _resolve_command_map
from restaurant.utils import is_row_cancelled


def _default_order_name(doc):
    """An account without a name takes its table, or the number of its native ID (ORD-00210 -> 00210)."""
    if doc.restaurant_table:
        table_number = frappe.db.get_value("Restaurant Table", doc.restaurant_table, "table_number")
        return f"Mesa {table_number or doc.restaurant_table}"
    # Frappe names the document before validate, so the ID already exists here.
    number = cstr(doc.name).rsplit("-", 1)[-1]
    if not number.isdigit():
        frappe.throw(_("El nombre de la cuenta u orden es obligatorio."))
    return number


def validate_order(doc):
    """Validate and compute server-side totals for a Restaurant Order."""
    meta = frappe.get_meta("Restaurant Order")
    _normalize_header(doc, meta)
    _set_customer(doc)
    _set_waiter(doc)
    _set_table(doc)
    if not doc.cashier:
        doc.cashier = frappe.session.user
    _set_company_and_currency(doc)
    _set_branch(doc, meta)
    if not doc.order_name:
        doc.order_name = _default_order_name(doc)
    _check_changes_to_saved_order(doc)

    sums = _price_lines(doc)
    _set_totals(doc, sums)


def _normalize_header(doc, meta):
    """Trim the texts and keep status, order type and kitchen status within their allowed values."""
    doc.order_name = cstr(doc.order_name).strip()
    if len(doc.order_name) > 140:
        frappe.throw(_("El nombre de la cuenta u orden no puede superar 140 caracteres."))

    doc.reference_note = cstr(doc.reference_note).strip()[:140]
    doc.customer_note = cstr(doc.customer_note).strip()[:500]
    doc.scheduled_time = cstr(doc.scheduled_time).strip()[:60]

    valid_statuses = [opt.strip() for opt in (meta.get_field("status").options or "").splitlines() if opt.strip()]
    doc.status = cstr(doc.status or "En curso").strip()
    if valid_statuses and doc.status not in valid_statuses:
        frappe.throw(_("El estado de la orden debe ser {0}.").format(", ".join(valid_statuses)))

    doc.service_type = cstr(doc.service_type or "Comer en el local").strip()
    if frappe.db.table_exists("Restaurant Order Preset"):
        valid_presets = frappe.get_all("Restaurant Order Preset", filters={"enabled": 1}, pluck="preset_name")
        if valid_presets and doc.service_type not in valid_presets:
            frappe.throw(_("La modalidad seleccionada '{0}' no es válida según los ajustes preestablecidos.").format(doc.service_type))

    valid_kds_statuses = [opt.strip() for opt in (meta.get_field("kds_status").options or "").splitlines() if opt.strip()]
    doc.kds_status = cstr(doc.kds_status or "Sin enviar").strip()
    if valid_kds_statuses and doc.kds_status not in valid_kds_statuses:
        doc.kds_status = "Sin enviar"

    doc.guests = max(1, cint(doc.guests or 1))


def _set_customer(doc):
    """Use the default customer when none is given and copy its name and RTN."""
    if not doc.customer:
        doc.customer = _get_default_customer()
    if not doc.customer or not frappe.db.exists("Customer", doc.customer):
        frappe.throw(_("Selecciona un cliente válido para la cuenta u orden."))
    customer_info = frappe.db.get_value(
        "Customer", doc.customer, ["customer_name", "tax_id"], as_dict=True
    )
    doc.customer_name = (customer_info.customer_name if customer_info else doc.customer) or doc.customer
    if not doc.tax_id and customer_info and customer_info.tax_id:
        doc.tax_id = customer_info.tax_id
    doc.tax_id = cstr(doc.tax_id).strip()[:60]


def _set_waiter(doc):
    if doc.waiter:
        if not frappe.db.exists("Employee", doc.waiter):
            frappe.throw(_("El mesero seleccionado no existe."))
        doc.waiter_name = frappe.db.get_value("Employee", doc.waiter, "employee_name") or doc.waiter
    else:
        doc.waiter_name = ""


def _set_table(doc):
    """Reject a missing or inactive table and copy its label and area."""
    if doc.restaurant_table:
        if not frappe.db.exists("Restaurant Table", doc.restaurant_table):
            frappe.throw(_("La mesa seleccionada no existe."))
        table_info = frappe.db.get_value(
            "Restaurant Table",
            doc.restaurant_table,
            ["table_number", "restaurant_area", "status"],
            as_dict=True,
        )
        if table_info and table_info.status == "Inactiva":
            frappe.throw(_("La mesa seleccionada está inactiva."))
        doc.table_label = table_info.table_number if table_info else doc.restaurant_table
        if table_info and table_info.restaurant_area:
            doc.restaurant_area = table_info.restaurant_area
    else:
        doc.table_label = ""


def _set_company_and_currency(doc):
    if not doc.company:
        doc.company = _get_order_company()
    if not doc.currency:
        doc.currency = (
            frappe.db.get_value("Company", doc.company, "default_currency")
            if doc.company
            else "HNL"
        ) or "HNL"


def _set_branch(doc, meta):
    """Resolve and validate multi-branch ownership (Table -> Area -> POS Profile -> Shift -> User)."""
    table_branch = (
        frappe.db.get_value("Restaurant Table", doc.restaurant_table, "branch")
        if doc.restaurant_table and frappe.db.has_column("Restaurant Table", "branch")
        else ""
    ) or ""
    area_branch = (
        frappe.db.get_value("Restaurant Area", doc.restaurant_area, "branch")
        if doc.restaurant_area and frappe.db.has_column("Restaurant Area", "branch")
        else ""
    ) or ""
    prof_branch = (
        frappe.db.get_value("POS Profile", doc.pos_profile, "branch")
        if doc.pos_profile and frappe.db.has_column("POS Profile", "branch")
        else ""
    ) or ""
    if not prof_branch and doc.pos_opening_shift:
        shift_prof = frappe.db.get_value("POS Opening Shift", doc.pos_opening_shift, "pos_profile")
        if shift_prof and frappe.db.has_column("POS Profile", "branch"):
            prof_branch = frappe.db.get_value("POS Profile", shift_prof, "branch") or ""
    loc_branch = table_branch or area_branch
    if loc_branch and prof_branch and loc_branch != prof_branch:
        frappe.throw(
            _("La mesa o área seleccionada pertenece a la sucursal '{0}', distinta a la caja ({1}).").format(
                loc_branch, prof_branch
            ),
            frappe.ValidationError,
        )
    resolved_branch = loc_branch or prof_branch or _get_active_user_branch() or ""
    if meta.has_field("branch"):
        if resolved_branch:
            doc.branch = resolved_branch
        elif doc.get("branch"):
            doc.branch = cstr(doc.get("branch")).strip()


def _check_changes_to_saved_order(doc):
    """A billed order is frozen, only a supervisor cancels, and lines sent to the kitchen cannot shrink or go back."""
    if doc.is_new() or frappe.flags.get("in_restaurant_supervisor_cancel") or frappe.flags.get("in_restaurant_order_operation"):
        return
    before = doc.get_doc_before_save()
    if not before:
        return
    if before.status == "Facturada":
        frappe.throw(_("Una orden facturada no puede modificarse."), frappe.PermissionError)
    if doc.status == "Cancelada" and before.status != "Cancelada" and not is_supervisor():
        frappe.throw(
            _("Solo un supervisor autorizado puede cancelar una orden."),
            frappe.PermissionError,
        )
    new_by_name = {r.name: r for r in (doc.items or []) if getattr(r, "name", None)}
    for old_row in (before.items or []):
        if is_row_cancelled(old_row) or (old_row.kds_status or "Pendiente") == "Pendiente":
            continue
        new_row = new_by_name.get(old_row.name)
        if not new_row:
            frappe.throw(
                _("No puedes eliminar '{0}' porque ya fue enviado a cocina. Requiere autorización de supervisor.").format(
                    old_row.item_name or old_row.item_code
                ),
                frappe.PermissionError,
            )
        if flt(new_row.qty) < flt(old_row.qty) - 0.001:
            frappe.throw(
                _("No puedes reducir la cantidad de '{0}' porque ya fue enviado a cocina. Requiere autorización de supervisor.").format(
                    old_row.item_name or old_row.item_code
                ),
                frappe.PermissionError,
            )
        if cstr(new_row.kds_status or "Pendiente") == "Pendiente":
            frappe.throw(
                _("No puedes revertir el estado de cocina de un platillo ya enviado."),
                frappe.PermissionError,
            )


def _load_catalog(doc):
    """Read once the items of the order, their ISV rate and their catalog price."""
    item_codes = list({row.item_code for row in (doc.items or []) if row.item_code})
    items_by_code = {}
    tax_rate_by_item = {}
    catalog_price_by_item = {}
    if not item_codes:
        return items_by_code, tax_rate_by_item, catalog_price_by_item
    for item_row in frappe.get_all(
        "Item",
        filters={"name": ["in", item_codes]},
        fields=["name", "item_name", "item_group", "stock_uom", "standard_rate"],
    ):
        items_by_code[item_row.name] = item_row
        if flt(item_row.standard_rate) > 0:
            catalog_price_by_item[item_row.name] = flt(item_row.standard_rate, 2)
    tax_rate_by_item = _get_item_tax_rates(item_codes, doc.company)
    selling_pl = cstr(getattr(doc, "selling_price_list", "") or "").strip()
    for price_row in frappe.get_all(
        "Item Price",
        filters={"item_code": ["in", item_codes], "selling": 1},
        fields=["item_code", "price_list", "price_list_rate"],
        order_by="modified desc",
    ):
        if selling_pl and price_row.price_list == selling_pl:
            catalog_price_by_item[price_row.item_code] = flt(price_row.price_list_rate, 2)
        elif price_row.item_code not in catalog_price_by_item or not selling_pl:
            catalog_price_by_item.setdefault(price_row.item_code, flt(price_row.price_list_rate, 2))
    return items_by_code, tax_rate_by_item, catalog_price_by_item


def _can_override_rate(doc):
    """Only a user who can invoice, at a till whose POS Profile allows it, may type a price."""
    allow_rate_change = 0
    if getattr(doc, "pos_profile", None) and frappe.db.exists("POS Profile", doc.pos_profile):
        allow_rate_change = cint(frappe.db.get_value("POS Profile", doc.pos_profile, "allow_rate_change") or 0)
    return user_can_invoice() and bool(allow_rate_change)


def _price_line(row, chosen_options, catalog_rate, can_override_rate):
    """Set the unit price, options, discount and amount of one line."""
    row.qty = flt(row.qty)
    if row.qty <= 0:
        frappe.throw(_("La cantidad de cada platillo debe ser mayor que cero."))

    if catalog_rate > 0 and not can_override_rate:
        row.base_rate = catalog_rate
    elif is_waiter_only() and catalog_rate <= 0:
        row.base_rate = 0.0
    else:
        row.base_rate = max(0.0, flt(row.base_rate, 2))
        if row.base_rate == 0 and catalog_rate > 0:
            row.base_rate = catalog_rate

    if chosen_options is not None:
        row.options_rate = flt(sum(flt(option.additional_amount, 2) for option in chosen_options), 2)
    else:
        # A dish without configured options keeps its price unless the order says no options.
        row.options_rate = 0.0 if cstr(row.get("selected_options_json")).strip() == "[]" else max(0.0, flt(row.options_rate, 2))

    row.discount_percentage = min(100.0, max(0.0, flt(row.discount_percentage, 2)))
    if is_waiter_only() and row.discount_percentage > 0:
        frappe.throw(_("Tu rol de mesero no tiene permiso para aplicar descuentos."), frappe.PermissionError)

    gross_unit = flt(row.base_rate + row.options_rate, 2)
    if gross_unit == 0 and flt(row.rate) > 0 and can_override_rate:
        row.base_rate = flt(row.rate, 2)
        gross_unit = row.base_rate

    row.rate = flt(gross_unit * (1.0 - (row.discount_percentage / 100.0)), 2)
    row.amount = flt(row.qty * row.rate, 2)


def _price_lines(doc):
    """Price every line and add up what is charged at 15 %, at 18 % and exempt."""
    command_map = _resolve_command_map(doc.get("branch"))
    sums = frappe._dict(subtotal=0.0, taxed_15=0.0, taxed_18=0.0, exempt=0.0)

    item_meta = frappe.get_meta("Restaurant Order Item")
    valid_item_kds_statuses = [
        opt.strip() for opt in (item_meta.get_field("kds_status").options or "").splitlines() if opt.strip()
    ]
    items_by_code, tax_rate_by_item, catalog_price_by_item = _load_catalog(doc)
    can_override_rate = _can_override_rate(doc)

    missing_tax_items = []
    # Option prices come from their configuration, found by option id (or label for older orders).
    chosen_by_row = resolve_chosen_options(doc.items or [])
    for row, chosen_options in zip(doc.items or [], chosen_by_row):
        if not row.item_code or row.item_code not in items_by_code:
            frappe.throw(_("Selecciona un producto o platillo válido en cada línea de la orden."))
        item_info = items_by_code[row.item_code]
        row.item_name = cstr(row.item_name or (item_info.item_name if item_info else row.item_code)).strip()
        row.item_group = (item_info.item_group if item_info and item_info.item_group else row.item_group)
        row.uom = row.uom or (item_info.stock_uom if item_info else None)

        _price_line(row, chosen_options, flt(catalog_price_by_item.get(row.item_code, 0.0), 2), can_override_rate)

        tax_rate = tax_rate_by_item.get(row.item_code)
        row.tax_rate = flt(tax_rate)

        row.note = cstr(row.note).strip()[:300]
        row.options_summary = cstr(row.options_summary).strip()[:500]
        stations = (command_map.get(row.item_group) or []) if row.item_group else []
        row.command_station = ", ".join(stations) if stations else GENERAL_STATION
        if valid_item_kds_statuses and row.kds_status not in valid_item_kds_statuses:
            row.kds_status = "Pendiente"

        if is_row_cancelled(row):
            row.is_cancelled = 1
            row.kds_status = "Cancelado"
            row.amount = 0.0
            continue
        if tax_rate is None:
            missing_tax_items.append(row.item_name or row.item_code)
            continue

        sums.subtotal += row.amount
        if abs(row.tax_rate - 15.0) < 0.01:
            sums.taxed_15 += row.amount
        elif abs(row.tax_rate - 18.0) < 0.01:
            sums.taxed_18 += row.amount
        else:
            sums.exempt += row.amount

    if missing_tax_items:
        frappe.throw(
            _("Estos productos no tienen una plantilla de impuesto para la empresa {0}: {1}. Asígnala en el producto o en su grupo de productos.").format(
                doc.company, ", ".join(sorted(set(missing_tax_items)))
            )
        )
    return sums


def order_prices_include_tax(doc):
    """Whether the menu prices of this order already include ISV, as its till and tax template say."""
    from restaurant.catalog.taxes import are_prices_tax_inclusive, resolve_sales_tax_template

    resolved_template = resolve_sales_tax_template(
        doc.company,
        pos_profile=getattr(doc, "pos_profile", None),
        customer=getattr(doc, "customer", None),
        raise_if_missing=False,
    )
    return are_prices_tax_inclusive(getattr(doc, "pos_profile", None), resolved_template)


def _set_totals(doc, sums):
    """Split ISV 15 % and 18 %, add the tip and set the grand total, with prices that include ISV or not."""
    tax_inclusive = order_prices_include_tax(doc)

    if tax_inclusive:
        # Menu prices include ISV (standard Honduras Tax with included_in_print_rate = 1).
        doc.taxed_amount_15 = flt(sums.taxed_15 / 1.15, 2)
        doc.isv_15 = flt(sums.taxed_15 - doc.taxed_amount_15, 2)
        doc.taxed_amount_18 = flt(sums.taxed_18 / 1.18, 2)
        doc.isv_18 = flt(sums.taxed_18 - doc.taxed_amount_18, 2)
        doc.exempt_amount = flt(sums.exempt, 2)
        doc.subtotal = flt(doc.taxed_amount_15 + doc.taxed_amount_18 + doc.exempt_amount, 2)
        doc.tax_amount = flt(doc.isv_15 + doc.isv_18, 2)
    else:
        doc.subtotal = flt(sums.subtotal, 2)
        doc.taxed_amount_15 = flt(sums.taxed_15, 2)
        # Match ERPNext Sales Invoice taxes_and_totals: accumulate taxable net per rate before rounding once.
        doc.isv_15 = flt(doc.taxed_amount_15 * 0.15, 2)
        doc.taxed_amount_18 = flt(sums.taxed_18, 2)
        doc.isv_18 = flt(doc.taxed_amount_18 * 0.18, 2)
        doc.exempt_amount = flt(sums.exempt, 2)
        doc.tax_amount = flt(doc.isv_15 + doc.isv_18, 2)

    doc.tip_percentage = max(0.0, min(100.0, flt(doc.tip_percentage, 2)))
    tip_base = flt(sums.subtotal, 2) if tax_inclusive else doc.subtotal
    if doc.tip_percentage > 0:
        doc.tip_amount = flt(tip_base * (doc.tip_percentage / 100.0), 2)
    else:
        doc.tip_amount = max(0.0, flt(doc.tip_amount, 2))

    if tax_inclusive:
        doc.grand_total = flt(sums.subtotal + doc.tip_amount, 2)
    else:
        doc.grand_total = flt(doc.subtotal + doc.tax_amount + doc.tip_amount, 2)


def sync_table_status_for_order(doc, deleted=False):
    """Synchronize Restaurant Table status (Ocupada / Disponible) with active orders."""
    tables_to_check = set()
    if getattr(doc, "restaurant_table", None):
        tables_to_check.add(doc.restaurant_table)
    before = doc.get_doc_before_save() if hasattr(doc, "get_doc_before_save") else None
    if before and getattr(before, "restaurant_table", None):
        tables_to_check.add(before.restaurant_table)

    for table_name in tables_to_check:
        if not table_name or not frappe.db.exists("Restaurant Table", table_name):
            continue
        current_status = frappe.db.get_value("Restaurant Table", table_name, "status")
        if current_status == "Inactiva":
            continue
        active_filters = {
            "restaurant_table": table_name,
            "status": "En curso",
        }
        if deleted and doc.name:
            active_filters["name"] = ["!=", doc.name]
        has_active_order = bool(frappe.db.exists("Restaurant Order", active_filters))
        target_status = "Ocupada" if has_active_order else "Disponible"
        if current_status != target_status:
            frappe.db.set_value("Restaurant Table", table_name, "status", target_status)
