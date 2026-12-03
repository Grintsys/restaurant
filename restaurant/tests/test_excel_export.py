from io import BytesIO
from unittest import TestCase
from unittest.mock import patch

import frappe
from openpyxl import load_workbook

from restaurant.restaurant.report import excel_export

FILTERS = frappe._dict(company="Restaurante Prueba", from_date="2026-11-01", to_date="2026-11-30", order_by="quantity")
PRODUCT_COLUMNS = [
    {"fieldname": "item_name", "label": "Producto", "fieldtype": "Data"},
    {"fieldname": "stock_uom", "label": "Unidad", "fieldtype": "Link"},
    {"fieldname": "quantity", "label": "Cuántos se vendieron", "fieldtype": "Float", "total": "sum", "total_by": "stock_uom"},
    {"fieldname": "amount", "label": "Total vendido sin ISV", "fieldtype": "Currency", "total": "sum"},
    {"fieldname": "currency", "label": "Moneda", "fieldtype": "Link", "hidden": 1},
]


def build(report_name, columns, rows, message=None):
    with patch.object(excel_export, "_currency_symbol", return_value="L"), patch.object(excel_export, "_add_logo"):
        content = excel_export.build_workbook(report_name, FILTERS, {"columns": columns, "result": rows, "message": message})
    return load_workbook(BytesIO(content)).active


def row_values(sheet, row_number):
    return [cell.value for cell in sheet[row_number]]


class TestExcelExport(TestCase):
    def test_sales_report_columns_never_add_up_averages(self):
        from restaurant.restaurant.report.sales import sales_columns

        columns = {column["fieldname"]: column for column in sales_columns({"fieldname": "period"})}
        self.assertEqual(columns["average_ticket"]["total"], "ratio")
        self.assertEqual(columns["currency"]["hidden"], 1)

    def test_header_shows_company_report_and_period(self):
        sheet = build("Ventas por producto", PRODUCT_COLUMNS, [{"item_name": "Coca-cola", "stock_uom": "Unidad", "quantity": 2, "amount": 40}])

        self.assertEqual(sheet["A1"].value, "Restaurante Prueba")
        self.assertEqual(sheet["A2"].value, "Ventas por producto")
        self.assertIn("Período:", sheet["A3"].value)
        self.assertIn("Ordenado por: Unidades vendidas", sheet["A3"].value)
        self.assertEqual(row_values(sheet, 6), ["Producto", "Unidad", "Cuántos se vendieron", "Total vendido sin ISV"])
        self.assertEqual(row_values(sheet, 7), ["Coca-cola", "Unidad", 2, 40])

    def test_quantities_of_different_units_are_never_added_together(self):
        sheet = build("Ventas por producto", PRODUCT_COLUMNS, [
            {"item_name": "Coca-cola", "stock_uom": "Unidad", "quantity": 29, "amount": 63.56},
            {"item_name": "Baleada", "stock_uom": "Nos.", "quantity": 3, "amount": 150},
            {"item_name": "Agua", "stock_uom": "Unidad", "quantity": 2, "amount": 4.4},
        ])

        self.assertEqual(row_values(sheet, 10), ["Total", None, None, "=SUM(D7:D9)"])
        self.assertEqual(row_values(sheet, 11), ["Total Nos.", None, '=SUMIF(B7:B9,"Nos.",C7:C9)', None])
        self.assertEqual(row_values(sheet, 12), ["Total Unidad", None, '=SUMIF(B7:B9,"Unidad",C7:C9)', None])

    def test_single_unit_quantities_are_totaled_in_the_main_row(self):
        sheet = build("Ventas por producto", PRODUCT_COLUMNS, [
            {"item_name": "Coca-cola", "stock_uom": "Unidad", "quantity": 29, "amount": 63.56},
            {"item_name": "Agua", "stock_uom": "Unidad", "quantity": 2, "amount": 4.4},
        ])

        self.assertEqual(row_values(sheet, 9), ["Total", None, "=SUM(C7:C8)", "=SUM(D7:D8)"])
        self.assertIsNone(sheet["A10"].value)

    def test_average_ticket_total_divides_totals_instead_of_adding_averages(self):
        columns = [
            {"fieldname": "modality", "label": "Modalidad", "fieldtype": "Data"},
            {"fieldname": "amount", "label": "Total cobrado con ISV", "fieldtype": "Currency", "total": "sum"},
            {"fieldname": "invoice_count", "label": "Cuentas cobradas", "fieldtype": "Int", "total": "sum"},
            {"fieldname": "average_ticket", "label": "Promedio por cuenta", "fieldtype": "Currency",
             "total": "ratio", "total_of": ["amount", "invoice_count"]},
        ]
        sheet = build("Ventas por modalidad", columns, [
            {"modality": "Salón", "amount": 300, "invoice_count": 3, "average_ticket": 100},
            {"modality": "Para llevar", "amount": 50, "invoice_count": 1, "average_ticket": 50},
        ])

        self.assertEqual(row_values(sheet, 9), [
            "Total", "=SUM(B7:B8)", "=SUM(C7:C8)", '=IF(SUM(C7:C8)=0,"",SUM(B7:B8)/SUM(C7:C8))',
        ])
        self.assertEqual(sheet["B7"].number_format, '"L" #,##0.00;-"L" #,##0.00')

    def test_adjustments_are_totaled_by_operation_only(self):
        columns = [
            {"fieldname": "operation_label", "label": "Operación", "fieldtype": "Data"},
            {"fieldname": "amount", "label": "Monto", "fieldtype": "Currency", "total": "sum", "total_by": "operation_label"},
        ]
        sheet = build("Descuentos, anulaciones y devoluciones", columns, [
            {"operation_label": "Descuento", "amount": 10},
            {"operation_label": "Devolución", "amount": 25},
        ])

        self.assertEqual(row_values(sheet, 9), ["Total Descuento", '=SUMIF(A7:A8,"Descuento",B7:B8)'])
        self.assertEqual(row_values(sheet, 10), ["Total Devolución", '=SUMIF(A7:A8,"Devolución",B7:B8)'])

    def test_reports_outside_the_restaurant_page_are_rejected(self):
        with patch.object(excel_export, "run") as run_report:
            with self.assertRaises(frappe.PermissionError):
                excel_export.export_report("General Ledger", "{}")
        run_report.assert_not_called()

    def test_minutes_keep_one_decimal(self):
        columns = [{"fieldname": "average_minutes", "label": "Promedio (min)", "fieldtype": "Float", "precision": 1}]
        sheet = build("Tiempos de cocina", columns, [{"average_minutes": 5.6336584}])
        self.assertEqual(sheet["A7"].number_format, "#,##0.0")

    def test_header_width_leaves_room_for_the_filter_button(self):
        column = {"fieldname": "completed_count", "label": "Tickets completados", "fieldtype": "Int"}
        self.assertGreaterEqual(excel_export._column_width(column, [{"completed_count": 2}]), len("Tickets completados") + 4)

    def test_order_details_go_to_a_second_sheet(self):
        details = {
            "title": "Detalle por pedido",
            "columns": [{"fieldname": "restaurant_order", "label": "Pedido", "fieldtype": "Link"}],
            "rows": [{"restaurant_order": "ORD-00182"}],
        }
        columns = [{"fieldname": "screen", "label": "Pantalla", "fieldtype": "Data"}]
        with patch.object(excel_export, "_currency_symbol", return_value="L"), patch.object(excel_export, "_add_logo"):
            content = excel_export.build_workbook(
                "Tiempos de cocina", FILTERS, {"columns": columns, "result": [{"screen": "Cocina"}]}, details,
            )
        workbook = load_workbook(BytesIO(content))

        self.assertEqual(workbook.sheetnames, ["Tiempos de cocina", "Detalle por pedido"])
        self.assertEqual(workbook["Detalle por pedido"]["A2"].value, "Detalle por pedido")
        self.assertEqual(workbook["Detalle por pedido"]["A7"].value, "ORD-00182")
