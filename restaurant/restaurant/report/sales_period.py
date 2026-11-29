import frappe
from frappe import _
from frappe.utils import getdate

from restaurant.pos_context import _get_active_user_branch

MANAGER_ROLES = ("Restaurant Manager", "System Manager")


def get_sales_period(filters):
    filters = frappe._dict(filters or {})
    if not all((filters.company, filters.from_date, filters.to_date)):
        frappe.throw(_("Selecciona una empresa y el rango de fechas."))
    from_date, to_date = getdate(filters.from_date), getdate(filters.to_date)
    if from_date > to_date:
        frappe.throw(_("La fecha inicial debe ser anterior o igual a la fecha final."))
    if not frappe.has_permission("Company", "read", doc=filters.company):
        frappe.throw(_("No tienes permiso para consultar esta empresa."), frappe.PermissionError)
    if filters.branch and not frappe.has_permission("Branch", "read", doc=filters.branch):
        frappe.throw(_("No tienes permiso para consultar esta sucursal."), frappe.PermissionError)
    return filters, from_date, to_date


def get_management_period(filters):
    """Period of a manager-only report; a manager assigned to a branch only sees that branch."""
    frappe.only_for(MANAGER_ROLES)
    filters = frappe._dict(filters or {})
    if frappe.session.user != "Administrator" and "System Manager" not in frappe.get_roles():
        assigned_branch = _get_active_user_branch()
        if assigned_branch:
            if filters.branch and filters.branch != assigned_branch:
                frappe.throw(_("No tienes permiso para consultar esta sucursal."), frappe.PermissionError)
            filters.branch = assigned_branch
    return get_sales_period(filters)
