"""Fill the branch of Restaurant Orders and Cash Counts saved before branches existed (runs once).

It used to run on every migrate from setup.py; new documents get their branch when they are created.
"""

import frappe


def execute():
    if frappe.db.has_column("Restaurant Order", "branch"):
        if frappe.db.has_column("Restaurant Table", "branch"):
            frappe.db.sql(
                """
                UPDATE `tabRestaurant Order` ord
                INNER JOIN `tabRestaurant Table` tbl ON tbl.name = ord.restaurant_table
                SET ord.branch = tbl.branch
                WHERE (ord.branch IS NULL OR ord.branch = '')
                  AND tbl.branch IS NOT NULL AND tbl.branch != ''
                """
            )
        if frappe.db.has_column("Restaurant Area", "branch"):
            frappe.db.sql(
                """
                UPDATE `tabRestaurant Order` ord
                INNER JOIN `tabRestaurant Area` area ON area.name = ord.restaurant_area
                SET ord.branch = area.branch
                WHERE (ord.branch IS NULL OR ord.branch = '')
                  AND area.branch IS NOT NULL AND area.branch != ''
                """
            )
        if frappe.db.has_column("POS Profile", "branch"):
            frappe.db.sql(
                """
                UPDATE `tabRestaurant Order` ord
                INNER JOIN `tabPOS Profile` prof ON prof.name = ord.pos_profile
                SET ord.branch = prof.branch
                WHERE (ord.branch IS NULL OR ord.branch = '')
                  AND prof.branch IS NOT NULL AND prof.branch != ''
                """
            )
    if frappe.db.has_column("Restaurant Cash Count", "branch") and frappe.db.has_column("POS Profile", "branch"):
        frappe.db.sql(
            """
            UPDATE `tabRestaurant Cash Count` rcc
            INNER JOIN `tabPOS Profile` prof ON prof.name = rcc.pos_profile
            SET rcc.branch = prof.branch
            WHERE (rcc.branch IS NULL OR rcc.branch = '')
              AND prof.branch IS NOT NULL AND prof.branch != ''
            """
        )
