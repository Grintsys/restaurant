"""Fill the new POS Profile tip account from the account tips already used (idempotent).

Until this patch the tip account was guessed from account names, so it could land on any income
account. Each empty profile gets the account its company already used on submitted invoices for
"Servicio sugerido / Propina"; a company without tips stays empty and checkout asks to configure it.
Submitted invoices are never changed.
"""

import frappe

from restaurant.patches.fixture_fields import ensure_fixture_field

TIP_DESCRIPTION = "Servicio sugerido / Propina"


def execute():
    ensure_fixture_field("POS Profile-restaurant_tip_account")
    used_by_company = {
        row.company: row.account_head
        for row in frappe.db.sql(
            """
            SELECT si.company, tax.account_head, COUNT(*) AS uses
            FROM `tabSales Taxes and Charges` tax
            JOIN `tabSales Invoice` si ON si.name = tax.parent
            WHERE si.docstatus = 1 AND tax.charge_type = 'Actual' AND tax.description = %s
            GROUP BY si.company, tax.account_head
            ORDER BY uses ASC
            """,
            TIP_DESCRIPTION,
            as_dict=True,
        )
    }  # Ascending order: the most used account of each company is written last and wins.
    filled = 0
    for profile in frappe.get_all("POS Profile", filters={"restaurant_tip_account": ["in", ("", None)]}, fields=["name", "company"]):
        account = used_by_company.get(profile.company)
        if account:
            frappe.db.set_value("POS Profile", profile.name, "restaurant_tip_account", account, update_modified=False)
            filled += 1
    frappe.logger("restaurant").info(f"set_pos_profile_tip_account: filled={filled}")
