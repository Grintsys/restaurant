"""Formatted Excel download for the Restaurant reports page.

The native export (frappe.desk.query_report.export_query) writes a plain sheet. This keeps the
same report engine and permissions (frappe.desk.query_report.run) and only adds presentation:
company header, styled table and Excel formulas for the totals.
"""

import importlib
import json
from io import BytesIO

import frappe
from frappe import _
from frappe.desk.query_report import run
from frappe.desk.utils import provide_binary_file
from frappe.utils import flt, format_date, format_datetime, getdate, now_datetime
from openpyxl import Workbook
from openpyxl.drawing.image import Image
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

GREEN = "2F8500"
DARK_GREEN = "1D5207"
NAVY = "002456"
SOFT_GREEN = "EFFBE9"
STRIPE = "F7F9F6"
MUTED = "6B7280"

# Reports of the Restaurant reports page. How each column is totaled comes from the report's own
# column definition ("total", "total_by", "total_of", "total_weight"), shared with the report view.
REPORTS = {
    "Ventas por producto",
    "Ventas por producto detallado",
    "Ventas por mesero y cajero",
    "Ventas por método de pago",
    "Ventas por hora",
    "Ventas por día",
    "Ventas por modalidad",
    "Descuentos, anulaciones y devoluciones",
    "Cuadre de caja por turno",
    "Tiempos de cocina",
    "Consumo de insumos",
}
FILTER_LABELS = {
    "branch": _("Sucursal"),
    "item_group": _("Grupo de productos"),
    "warehouse": _("Almacén"),
    "item_code": _("Producto"),
    "status": _("Estado"),
    "preparation_display": _("Pantalla"),
}
ORDER_LABELS = {"quantity": _("Unidades vendidas"), "amount": _("Total vendido sin ISV")}


@frappe.whitelist()
def export_report(report_name, filters):
    if report_name not in REPORTS:
        frappe.throw(_("Este reporte no se puede exportar desde la página de Reportes."), frappe.PermissionError)
    frappe.permissions.can_export(frappe.get_cached_value("Report", report_name, "ref_doctype"), raise_exception=True)
    filters = frappe._dict(json.loads(filters) if isinstance(filters, str) else filters)
    # run() checks the report roles and the report permission on its reference doctype.
    data = run(report_name, filters, are_default_filters=False)
    content = build_workbook(report_name, filters, data, _report_details(report_name, filters))
    provide_binary_file(_(report_name), "xlsx", content)


def _report_details(report_name, filters):
    """Extra sheet a report may offer with get_excel_details(filters), e.g. the orders of Tiempos de cocina."""
    module_name = frappe.scrub(report_name)
    module = importlib.import_module(f"restaurant.restaurant.report.{module_name}.{module_name}")
    get_details = getattr(module, "get_excel_details", None)
    return get_details(filters) if get_details else None


def build_workbook(report_name, filters, data, details=None):
    currency_symbol = _currency_symbol(filters.company)
    wb = Workbook()
    _write_sheet(wb.active, _(report_name), filters, data["columns"], data["result"], data.get("message"), currency_symbol)
    if details:
        _write_sheet(
            wb.create_sheet(), details["title"], filters, details["columns"], details["rows"],
            details.get("message"), currency_symbol,
        )
    output = BytesIO()
    wb.save(output)
    return output.getvalue()


def _write_sheet(ws, title, filters, columns, rows, message, currency_symbol):
    columns = [column for column in columns if not column.get("hidden")]
    ws.title = _sheet_title(title)
    last_column = get_column_letter(len(columns))

    header_lines = [
        (filters.company, Font(size=16, bold=True, color=NAVY)),
        (title, Font(size=13, bold=True, color=GREEN)),
        (_header_details(filters), Font(size=10, color="374151")),
        (_("Generado el {0} por {1} · LEAF ERP").format(
            format_datetime(now_datetime(), "dd-MM-yyyy HH:mm"), frappe.utils.get_fullname()
        ), Font(size=9, italic=True, color=MUTED)),
    ]
    for row_number, (text, font) in enumerate(header_lines, start=1):
        ws.merge_cells(f"A{row_number}:{last_column}{row_number}")
        cell = ws.cell(row=row_number, column=1, value=text)
        cell.font = font
        cell.alignment = Alignment(vertical="center")
    ws.row_dimensions[1].height = 26
    for column_index in range(1, len(columns) + 1):
        ws.cell(row=len(header_lines), column=column_index).border = Border(bottom=Side(style="medium", color=GREEN))
    _add_logo(ws, filters.company, last_column)

    header_row = len(header_lines) + 2
    for column_index, column in enumerate(columns, start=1):
        cell = ws.cell(row=header_row, column=column_index, value=_(column.get("label") or column["fieldname"]))
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor=DARK_GREEN)
        cell.alignment = Alignment(horizontal="left" if _is_text(column) else "right", vertical="center", wrap_text=True)
    ws.row_dimensions[header_row].height = 30

    first_data_row = header_row + 1
    for offset, row in enumerate(rows):
        row_number = first_data_row + offset
        for column_index, column in enumerate(columns, start=1):
            cell = ws.cell(row=row_number, column=column_index, value=_excel_value(row.get(column["fieldname"]), column))
            cell.number_format = _number_format(column, currency_symbol)
            cell.border = Border(bottom=Side(style="thin", color="E5E7EB"))
            if _is_text(column):
                cell.alignment = Alignment(vertical="top", wrap_text=True)
            if offset % 2:
                cell.fill = PatternFill("solid", fgColor=STRIPE)
    last_data_row = first_data_row + len(rows) - 1

    next_row = last_data_row + 1
    if rows:
        ws.auto_filter.ref = f"A{header_row}:{last_column}{last_data_row}"
        next_row = _write_totals(ws, columns, rows, first_data_row, last_data_row, currency_symbol)
    if message:
        note = ws.cell(row=next_row + 1, column=1, value=frappe.utils.strip_html(str(message)))
        note.font = Font(size=9, italic=True, color=MUTED)

    for column_index, column in enumerate(columns, start=1):
        ws.column_dimensions[get_column_letter(column_index)].width = _column_width(column, rows)
    ws.freeze_panes = ws.cell(row=first_data_row, column=1)
    ws.print_title_rows = f"{header_row}:{header_row}"
    ws.page_setup.orientation = "landscape" if len(columns) > 5 else "portrait"
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True


def _write_totals(ws, columns, rows, first_row, last_row, currency_symbol):
    """Total row, plus one row per group when a column may only be added within a group (unit, operation)."""
    letters = {column["fieldname"]: get_column_letter(index) for index, column in enumerate(columns, start=1)}
    data_range = lambda fieldname: f"{letters[fieldname]}{first_row}:{letters[fieldname]}{last_row}"
    total_cells = {}
    grouped = {}
    for column in columns:
        fieldname, rule = column["fieldname"], column.get("total")
        group_field = column.get("total_by")
        groups = sorted({row.get(group_field) or "" for row in rows}) if group_field else []
        if len(groups) > 1:
            grouped.setdefault(group_field, (groups, []))[1].append(fieldname)
        elif rule == "sum":
            total_cells[fieldname] = f"=SUM({data_range(fieldname)})"
        elif rule == "ratio":
            numerator, denominator = (data_range(field) for field in column["total_of"])
            total_cells[fieldname] = f'=IF(SUM({denominator})=0,"",SUM({numerator})/SUM({denominator}))'
        elif rule == "weighted":
            weight = data_range(column["total_weight"])
            total_cells[fieldname] = f'=IF(SUM({weight})=0,"",SUMPRODUCT({data_range(fieldname)},{weight})/SUM({weight}))'
        elif rule == "max":
            total_cells[fieldname] = f"=MAX({data_range(fieldname)})"

    total_rows = [(_("Total"), total_cells)] if total_cells else []
    for group_field, (groups, group_columns) in grouped.items():
        for group in groups:
            total_rows.append((
                _("Total {0}").format(_(group) or _("sin dato")),
                {
                    fieldname: f'=SUMIF({data_range(group_field)},"{_excel_text(group)}",{data_range(fieldname)})'
                    for fieldname in group_columns
                },
            ))

    row_number = last_row + 1
    for position, (label, cells) in enumerate(total_rows):
        for column_index, column in enumerate(columns, start=1):
            formula = cells.get(column["fieldname"])
            cell = ws.cell(row=row_number, column=column_index, value=label if column_index == 1 else formula)
            cell.font = Font(bold=True, color=NAVY)
            cell.fill = PatternFill("solid", fgColor=SOFT_GREEN)
            cell.border = Border(top=Side(style="thin" if position else "medium", color=GREEN))
            if column_index > 1:
                cell.number_format = _number_format(column, currency_symbol)
        row_number += 1
    return row_number


def _header_details(filters):
    details = [_("Período: {0} a {1}").format(format_date(filters.from_date), format_date(filters.to_date))]
    details += [f"{label}: {filters[field]}" for field, label in FILTER_LABELS.items() if filters.get(field)]
    if filters.get("order_by") in ORDER_LABELS:
        details.append(_("Ordenado por: {0}").format(ORDER_LABELS[filters.order_by]))
    return "   ·   ".join(details)


def _add_logo(ws, company, last_column):
    """Place the letter head image or the company logo at the top right, when it exists."""
    logo_url = None
    letter_head = frappe.get_cached_value("Company", company, "default_letter_head")
    if letter_head:
        logo_url = frappe.db.get_value("Letter Head", letter_head, "image")
    logo_url = logo_url or frappe.get_cached_value("Company", company, "company_logo")
    if not logo_url:
        return
    try:
        path = frappe.get_doc("File", {"file_url": logo_url}).get_full_path()
        image = Image(path)
    except Exception:
        return  # A missing or unreadable logo must not block the download.
    image.width, image.height = image.width * 60 / image.height, 60
    image.anchor = f"{last_column}1"
    ws.add_image(image)


def _excel_text(value):
    return str(value).replace('"', '""')


def _currency_symbol(company):
    currency = frappe.get_cached_value("Company", company, "default_currency")
    return frappe.get_cached_value("Currency", currency, "symbol") or currency or ""


def _excel_value(value, column):
    if value in (None, ""):
        return None
    if column.get("fieldtype") == "Date":
        return getdate(value)
    if column.get("fieldtype") == "Datetime":
        return frappe.utils.get_datetime(value)
    if column.get("fieldtype") == "Currency":
        return flt(value, 2)  # Drops float noise such as 63.56000000000002; the amount itself is unchanged.
    if isinstance(value, str):
        return frappe.utils.strip_html(value)
    return value


def _number_format(column, currency_symbol):
    if column.get("fieldtype") == "Float" and column.get("precision") is not None:
        decimals = int(column["precision"])
        return "#,##0" + (f".{'0' * decimals}" if decimals else "")
    return {
        "Currency": f'"{currency_symbol}" #,##0.00;-"{currency_symbol}" #,##0.00',
        "Int": "#,##0",
        "Float": "General",
        "Date": "dd-mm-yyyy",
        "Datetime": "dd-mm-yyyy hh:mm",
    }.get(column.get("fieldtype"), "General")


def _is_text(column):
    return column.get("fieldtype") not in ("Currency", "Int", "Float")


def _column_width(column, rows):
    # The header also holds the Excel filter button, so it needs room beyond its text.
    header = len(str(_(column.get("label") or ""))) + 4
    fixed = {"Date": 12, "Datetime": 18}.get(column.get("fieldtype"))
    longest = max([header] + [fixed or len(str(row.get(column["fieldname"]) or "")) + 2 for row in rows])
    return min(max(longest, 11), 45)


def _sheet_title(title):
    for character in "[]:*?/\\":
        title = title.replace(character, " ")
    return title[:31]
