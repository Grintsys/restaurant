"""Backfill company on Restaurant Area, Restaurant Table, Restaurant Command, and Restaurant Preparation Display.

Idempotent: only populates records where `company` is empty or NULL, deriving ownership from
linked POS Profiles by `branch` (or `Restaurant Area.company` / `Restaurant Preparation POS`),
falling back to the site's default Company.
"""

import frappe


def _get_default_company():
    company = frappe.defaults.get_global_default("company")
    if company and frappe.db.exists("Company", company):
        return company
    companies = frappe.get_all("Company", pluck="name", order_by="creation asc", limit=1)
    return companies[0] if companies else None


def _get_branch_company_map():
    mapping = {}
    if frappe.db.has_column("POS Profile", "branch"):
        rows = frappe.db.sql(
            """
            SELECT branch, company
            FROM `tabPOS Profile`
            WHERE branch IS NOT NULL AND branch != ''
              AND company IS NOT NULL AND company != ''
            ORDER BY disabled ASC, creation ASC
            """,
            as_dict=True,
        )
        for row in rows:
            mapping.setdefault(row.branch, row.company)
    return mapping


def _backfill_by_branch(doctype, branch_to_company, default_company):
    if not frappe.db.table_exists(doctype) or not frappe.db.has_column(doctype, "company"):
        return 0
    has_branch = frappe.db.has_column(doctype, "branch")
    rows = frappe.db.sql(
        f"""
        SELECT name, {'branch' if has_branch else "'' AS branch"}
        FROM `tab{doctype}`
        WHERE company IS NULL OR company = ''
        """,
        as_dict=True,
    )
    updated = 0
    for row in rows:
        company = (branch_to_company.get(row.branch) if row.branch else None) or default_company
        if company:
            frappe.db.set_value(doctype, row.name, "company", company, update_modified=False)
            updated += 1
    return updated


def execute():
    default_company = _get_default_company()
    branch_to_company = _get_branch_company_map()

    areas_updated = _backfill_by_branch("Restaurant Area", branch_to_company, default_company)

    tables_updated = 0
    if (
        frappe.db.table_exists("Restaurant Table")
        and frappe.db.has_column("Restaurant Table", "company")
    ):
        if frappe.db.table_exists("Restaurant Area") and frappe.db.has_column("Restaurant Area", "company"):
            frappe.db.sql(
                """
                UPDATE `tabRestaurant Table` tbl
                INNER JOIN `tabRestaurant Area` area ON area.name = tbl.restaurant_area
                SET tbl.company = area.company
                WHERE (tbl.company IS NULL OR tbl.company = '')
                  AND area.company IS NOT NULL AND area.company != ''
                """
            )
        tables_updated = _backfill_by_branch("Restaurant Table", branch_to_company, default_company)

    commands_updated = _backfill_by_branch("Restaurant Command", branch_to_company, default_company)

    displays_updated = 0
    if (
        frappe.db.table_exists("Restaurant Preparation Display")
        and frappe.db.has_column("Restaurant Preparation Display", "company")
    ):
        if frappe.db.table_exists("Restaurant Preparation POS"):
            frappe.db.sql(
                """
                UPDATE `tabRestaurant Preparation Display` disp
                INNER JOIN (
                    SELECT rpp.parent AS display_name, MIN(prof.company) AS company
                    FROM `tabRestaurant Preparation POS` rpp
                    INNER JOIN `tabPOS Profile` prof ON prof.name = rpp.pos_profile
                    WHERE rpp.parenttype = 'Restaurant Preparation Display'
                      AND prof.company IS NOT NULL AND prof.company != ''
                    GROUP BY rpp.parent
                ) linked ON linked.display_name = disp.name
                SET disp.company = linked.company
                WHERE (disp.company IS NULL OR disp.company = '')
                  AND (disp.branch IS NULL OR disp.branch = '')
                """
            )
        displays_updated = _backfill_by_branch(
            "Restaurant Preparation Display", branch_to_company, default_company
        )

    frappe.logger("restaurant").info(
        f"backfill_restaurant_company: areas={areas_updated}, tables_fallback={tables_updated}, "
        f"commands={commands_updated}, displays={displays_updated}"
    )
