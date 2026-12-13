"""Remove the unused Restaurant Gift Card DocType (idempotent).

Gift cards use the native Grintsys "Certificado de Regalo"; this DocType had no code using it.
It is only deleted while it has no records; otherwise it is kept and the case is logged.
"""

import frappe

DOCTYPE = "Restaurant Gift Card"


def execute():
    has_table = frappe.db.table_exists(DOCTYPE)
    if has_table and frappe.db.sql(f"SELECT COUNT(*) FROM `tab{DOCTYPE}`")[0][0]:
        frappe.logger("restaurant").warning(f"delete_restaurant_gift_card: kept, {DOCTYPE} has records")
        return
    if frappe.db.exists("DocType", DOCTYPE):
        frappe.delete_doc("DocType", DOCTYPE, force=True, ignore_missing=True)
    if has_table:
        frappe.db.sql_ddl(f"DROP TABLE IF EXISTS `tab{DOCTYPE}`")
