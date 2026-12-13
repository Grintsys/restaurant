"""Remove the duplicated report "Ventas por Mesero y Modalidad" (idempotent).

"Ventas por mesero y cajero" and "Ventas por modalidad" already show this data with the shared
company, date and branch checks; this report had no branch filter and no links. Deleting its folder
does not remove the standard Report record, so the patch removes it with its roles.
"""

import frappe

REPORT = "Ventas por Mesero y Modalidad"


def execute():
    frappe.delete_doc("Report", REPORT, ignore_missing=True, force=True)
