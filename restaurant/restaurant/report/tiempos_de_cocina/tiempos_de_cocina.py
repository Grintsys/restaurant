import frappe
from frappe import _
from frappe.utils import get_datetime

from restaurant.kitchen.kitchen_timing import MEASUREMENT
from restaurant.restaurant.report.sales_period import get_management_period

DISPLAY = "Restaurant Preparation Display"
ORDER = "Restaurant Order"
REPORT = "Tiempos de cocina"


def execute(filters=None):
    measurements = _get_measurements(filters, ["branch"])
    columns = [
        {"fieldname": "screen", "label": _("Pantalla"), "fieldtype": "Data", "width": 190},
        {"fieldname": "branch", "label": _("Sucursal"), "fieldtype": "Link", "options": "Branch", "width": 170},
        {"fieldname": "completed_count", "label": _("Tickets completados"), "fieldtype": "Int", "width": 160, "total": "sum"},
        {"fieldname": "average_minutes", "label": _("Promedio (min)"), "fieldtype": "Float", "precision": 1, "width": 150,
         "total": "weighted", "total_weight": "completed_count"},
        {"fieldname": "maximum_minutes", "label": _("Tiempo más largo (min)"), "fieldtype": "Float", "precision": 1, "width": 180,
         "total": "max"},
    ]
    return columns, _summarize(measurements), _("Mide desde el envío hasta que el KDS marca el lote completado.")


@frappe.whitelist()
def get_order_details(filters):
    """Each completed kitchen batch of the period with its order, from the slowest to the fastest."""
    if not frappe.get_doc("Report", REPORT).is_permitted():
        frappe.throw(_("No tienes permiso para consultar este reporte."), frappe.PermissionError)
    measurements = [
        measurement for measurement in _get_measurements(frappe.parse_json(filters), ["restaurant_order", "branch"])
        if _seconds(measurement) is not None
    ]
    order_names = sorted({measurement.restaurant_order for measurement in measurements})
    # get_list applies the user's permissions on Restaurant Order; items are read only for those orders.
    orders = {
        order.name: order for order in frappe.get_list(
            ORDER, filters={"name": ["in", order_names]},
            fields=["name", "service_type", "table_label", "waiter_name"], limit_page_length=0,
        )
    } if order_names else {}
    items = {}
    if orders:
        for item in frappe.get_all(
            "Restaurant Order Item",
            filters={"parenttype": ORDER, "parent": ["in", list(orders)], "is_cancelled": 0},
            fields=["parent", "item_name", "qty"], order_by="idx asc",
        ):
            items.setdefault(item.parent, []).append(f"{frappe.utils.flt(item.qty):g} × {item.item_name}")

    rows = []
    for measurement in measurements:
        order = orders.get(measurement.restaurant_order)
        if not order:
            continue
        rows.append({
            "restaurant_order": order.name,
            "service_type": order.service_type,
            "table_label": order.table_label,
            "waiter_name": order.waiter_name,
            "items": items.get(order.name, []),
            "screen": measurement.screen_name or measurement.preparation_display,
            "branch": measurement.branch,
            "started_at": measurement.started_at,
            "completed_at": measurement.completed_at,
            "minutes": _seconds(measurement) / 60,
        })
    return sorted(rows, key=lambda row: (-row["minutes"], row["restaurant_order"]))


def get_excel_details(filters):
    """Second sheet of the Excel download: the same order detail shown on the Reportes page."""
    columns = [
        {"fieldname": "restaurant_order", "label": _("Pedido"), "fieldtype": "Link"},
        {"fieldname": "service_type", "label": _("Modalidad"), "fieldtype": "Data"},
        {"fieldname": "table_label", "label": _("Mesa"), "fieldtype": "Data"},
        {"fieldname": "waiter_name", "label": _("Mesero"), "fieldtype": "Data"},
        {"fieldname": "screen", "label": _("Pantalla"), "fieldtype": "Data"},
        {"fieldname": "items", "label": _("Productos del pedido"), "fieldtype": "Data"},
        {"fieldname": "started_at", "label": _("Enviado a cocina"), "fieldtype": "Datetime"},
        {"fieldname": "completed_at", "label": _("Terminado"), "fieldtype": "Datetime"},
        {"fieldname": "minutes", "label": _("Minutos"), "fieldtype": "Float", "precision": 1},
    ]
    rows = [{**row, "items": ", ".join(row["items"])} for row in get_order_details(filters)]
    return {
        "title": _("Detalle por pedido"),
        "columns": columns,
        "rows": rows,
        "message": _("Del pedido más lento al más rápido. Cada tanda enviada a cocina aparece en su propia fila."),
    }


def _get_measurements(filters, fields):
    """Completed, not abandoned kitchen measurements of the period, with the report's permissions."""
    filters, from_date, to_date = get_management_period(filters)
    if filters.preparation_display and not frappe.has_permission(DISPLAY, "read", doc=filters.preparation_display):
        frappe.throw(_("No tienes permiso para consultar esta pantalla."), frappe.PermissionError)

    criteria = {"company": filters.company, "completed_at": ["between", [from_date, to_date]], "abandoned": 0}
    if filters.branch:
        criteria["branch"] = filters.branch
    if filters.preparation_display:
        criteria["preparation_display"] = filters.preparation_display
    return frappe.get_list(
        MEASUREMENT, filters=criteria,
        fields=[*fields, "preparation_display", "preparation_display.display_name as screen_name", "started_at", "completed_at"],
        limit_page_length=0,
    )


def _seconds(measurement):
    """Preparation time of one batch, or None when its times are missing or inconsistent."""
    if not measurement.started_at or not measurement.completed_at:
        return None
    seconds = (get_datetime(measurement.completed_at) - get_datetime(measurement.started_at)).total_seconds()
    return seconds if seconds >= 0 else None


def _summarize(measurements):
    screens = {}
    for measurement in measurements:
        seconds = _seconds(measurement)
        if seconds is None:
            continue
        key = (measurement.preparation_display, measurement.branch or "")
        total = screens.setdefault(key, {
            "screen": measurement.screen_name or measurement.preparation_display,
            "branch": key[1], "count": 0, "seconds": 0.0, "maximum": 0.0,
        })
        total["count"] += 1
        total["seconds"] += seconds
        total["maximum"] = max(total["maximum"], seconds)

    return [
        {
            "screen": total["screen"], "branch": total["branch"], "completed_count": total["count"],
            "average_minutes": total["seconds"] / (60 * total["count"]),
            "maximum_minutes": total["maximum"] / 60,
        }
        for total in sorted(screens.values(), key=lambda row: (row["screen"], row["branch"]))
    ]
