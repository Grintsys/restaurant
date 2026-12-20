import frappe
from frappe import _
from frappe.utils import getdate

from restaurant.pos_context import _limit_to_assigned_branch
from restaurant.utils import MANAGER_ROLES, check_readable_link


def get_sales_period(filters):
    filters = frappe._dict(filters or {})
    if not all((filters.company, filters.from_date, filters.to_date)):
        frappe.throw(_("Selecciona una empresa y el rango de fechas."))
    from_date, to_date = getdate(filters.from_date), getdate(filters.to_date)
    if from_date > to_date:
        frappe.throw(_("La fecha inicial debe ser anterior o igual a la fecha final."))
    # A supervisor may only select (not open) the company and branch, as in every other filter.
    check_readable_link("Company", filters.company, _("No tienes permiso para consultar esta empresa."))
    filters.branch = _limit_to_assigned_branch(filters.branch)
    if filters.branch:
        check_readable_link("Branch", filters.branch, _("No tienes permiso para consultar esta sucursal."))
    return filters, from_date, to_date


def get_management_period(filters):
    """Period of a manager-only report."""
    frappe.only_for(MANAGER_ROLES)
    return get_sales_period(filters)
