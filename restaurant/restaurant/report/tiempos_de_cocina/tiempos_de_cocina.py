import frappe
from frappe import _
from frappe.utils import get_datetime

from restaurant.kitchen_timing import MEASUREMENT
from restaurant.restaurant.report.sales_period import get_management_period

DISPLAY = "Restaurant Preparation Display"


def execute(filters=None):
    filters, from_date, to_date = get_management_period(filters)
    branch = filters.branch
    if filters.preparation_display and not frappe.has_permission(DISPLAY, "read", doc=filters.preparation_display):
        frappe.throw(_("No tienes permiso para consultar esta pantalla."), frappe.PermissionError)

    criteria = {"company": filters.company, "completed_at": ["between", [from_date, to_date]], "abandoned": 0}
    if branch:
        criteria["branch"] = branch
    if filters.preparation_display:
        criteria["preparation_display"] = filters.preparation_display

    measurements = frappe.get_list(
        MEASUREMENT, filters=criteria,
        fields=["preparation_display", "preparation_display.display_name as screen_name", "branch", "started_at", "completed_at"],
        limit_page_length=0,
    )
    columns = [
        {"fieldname": "screen", "label": _("Pantalla"), "fieldtype": "Data", "width": 190},
        {"fieldname": "branch", "label": _("Sucursal"), "fieldtype": "Link", "options": "Branch", "width": 170},
        {"fieldname": "completed_count", "label": _("Tickets completados"), "fieldtype": "Int", "width": 160, "total": "sum"},
        {"fieldname": "average_minutes", "label": _("Promedio (min)"), "fieldtype": "Float", "width": 150, "total": "weighted", "total_weight": "completed_count"},
        {"fieldname": "maximum_minutes", "label": _("Tiempo más largo (min)"), "fieldtype": "Float", "width": 180, "total": "max"},
    ]
    return columns, _summarize(measurements), _("Mide desde el envío hasta que el KDS marca el lote completado.")


def _summarize(measurements):
    screens = {}
    for measurement in measurements:
        if not measurement.started_at or not measurement.completed_at:
            continue
        seconds = (get_datetime(measurement.completed_at) - get_datetime(measurement.started_at)).total_seconds()
        if seconds < 0:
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
