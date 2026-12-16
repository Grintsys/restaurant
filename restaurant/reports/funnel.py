"""Order funnel metrics and CSV export for restaurant management."""

import csv
import io
from datetime import timedelta

import frappe
from frappe.desk.reportview import build_match_conditions
from frappe.utils import getdate, nowdate
from werkzeug.wrappers import Response

from restaurant.pos_context import _limit_to_assigned_branch
from restaurant.reports.dashboard import resolve_company

ALLOWED_ROLES = ("System Manager", "Restaurant Manager")


def _check_access():
    """Allow only management roles to read business funnel metrics."""
    if frappe.session.user == "Guest":
        frappe.throw("Debes iniciar sesión para consultar este reporte.", frappe.PermissionError)
    frappe.only_for(ALLOWED_ROLES)


def _normalize_date_range(from_date=None, to_date=None):
    """Validate and return ISO date strings, defaulting to the last 30 days."""
    end = getdate(to_date) if to_date else getdate(nowdate())
    start = getdate(from_date) if from_date else (end - timedelta(days=29))
    if start > end:
        frappe.throw("La fecha inicial no puede ser posterior a la fecha final.")
    return start.isoformat(), end.isoformat()


def _safe_csv_cell(value):
    """Neutralize spreadsheet formula prefixes in exported CSV cells."""
    text = "" if value is None else str(value)
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + text
    return text


def _build_funnel_query_params(start_date, end_date, company, branch=None):
    conditions = [
        "DATE(o.creation) BETWEEN %(from_date)s AND %(to_date)s",
        "COALESCE(o.status, '') != 'Cancelada'",
        "o.company = %(company)s",
    ]
    params = {
        "from_date": start_date,
        "to_date": end_date,
        "company": company,
    }
    if branch:
        conditions.append("o.branch = %(branch)s")
        params["branch"] = branch
    # User Permissions (such as a manager limited to one branch) apply here as in the order list.
    allowed_orders = build_match_conditions("Restaurant Order")
    if allowed_orders:
        conditions.append(f"o.name IN (SELECT name FROM `tabRestaurant Order` WHERE {allowed_orders})")
    return " AND ".join(conditions), params


@frappe.whitelist()
def get_order_funnel(from_date=None, to_date=None, branch=None, company=None):
    """Return real database counts and conversion rates across the 4 order stages."""
    _check_access()
    company = resolve_company(company)
    branch = _limit_to_assigned_branch(branch)
    start_date, end_date = _normalize_date_range(from_date, to_date)
    where_sql, params = _build_funnel_query_params(start_date, end_date, company, branch)

    row = frappe.db.sql(
        f"""
        SELECT
            COUNT(DISTINCT o.name) AS opened_count,
            COUNT(DISTINCT CASE
                WHEN COALESCE(o.kitchen_send_count, 0) > 0
                    OR o.sent_to_kitchen_at IS NOT NULL
                    OR t.name IS NOT NULL
                THEN o.name
            END) AS sent_to_kds_count,
            COUNT(DISTINCT CASE
                WHEN t.completed_at IS NOT NULL
                    OR LOWER(COALESCE(o.kds_status, '')) IN ('completado', 'listo', 'entregado')
                THEN o.name
            END) AS completed_kds_count,
            COUNT(DISTINCT CASE
                WHEN si.name IS NOT NULL AND si.docstatus = 1
                THEN o.name
            END) AS invoiced_count
        FROM `tabRestaurant Order` o
        LEFT JOIN `tabRestaurant Preparation Ticket` t
            ON t.restaurant_order = o.name
        LEFT JOIN `tabSales Invoice` si
            ON si.name = o.sales_invoice
        WHERE {where_sql}
        """,
        params,
        as_dict=True,
    )[0]

    opened = int(row.get("opened_count") or 0)
    sent_kds = int(row.get("sent_to_kds_count") or 0)
    completed_kds = int(row.get("completed_kds_count") or 0)
    invoiced = int(row.get("invoiced_count") or 0)

    def _pct(value):
        return round((value / opened) * 100, 1) if opened > 0 else 0.0

    stages = [
        {"step": 1, "label": "Cuentas abiertas", "count": opened, "conversion_pct": 100.0 if opened else 0.0},
        {"step": 2, "label": "Enviadas a cocina (KDS)", "count": sent_kds, "conversion_pct": _pct(sent_kds)},
        {"step": 3, "label": "Preparación completada", "count": completed_kds, "conversion_pct": _pct(completed_kds)},
        {"step": 4, "label": "Cobradas y facturadas SAR", "count": invoiced, "conversion_pct": _pct(invoiced)},
    ]

    return {
        "from_date": start_date,
        "to_date": end_date,
        "branch": branch or "",
        "north_star": {
            "label": "Cuentas completadas y facturadas sin error en el período",
            "value": invoiced,
            "conversion_rate": _pct(invoiced),
        },
        "stages": stages,
    }


@frappe.whitelist()
def export_order_funnel_csv(from_date=None, to_date=None, branch=None, company=None):
    """Download the order funnel report as a UTF-8 CSV file."""
    data = get_order_funnel(from_date=from_date, to_date=to_date, branch=branch, company=company)

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Etapa", "Descripción", "Cantidad", "Conversión (%)"])
    for stage in data["stages"]:
        writer.writerow([
            _safe_csv_cell(stage["step"]),
            _safe_csv_cell(stage["label"]),
            _safe_csv_cell(stage["count"]),
            _safe_csv_cell(stage["conversion_pct"]),
        ])

    filename = f"embudo_ordenes_{data['from_date']}_{data['to_date']}.csv"
    return Response(
        output.getvalue().encode("utf-8-sig"),
        status=200,
        mimetype="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
