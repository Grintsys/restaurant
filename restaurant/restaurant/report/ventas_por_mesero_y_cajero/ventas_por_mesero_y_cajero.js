frappe.query_reports["Ventas por mesero y cajero"] = {
    ...frappe.restaurant_report_view,
    filters: [
        { fieldname: "company", label: __("Empresa"), fieldtype: "Link", options: "Company", default: frappe.defaults.get_user_default("Company"), reqd: 1 },
        { fieldname: "from_date", label: __("Desde"), fieldtype: "Date", default: frappe.datetime.month_start(), reqd: 1 },
        { fieldname: "to_date", label: __("Hasta"), fieldtype: "Date", default: frappe.datetime.get_today(), reqd: 1 },
        { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
        { fieldname: "role", label: __("Rol"), fieldtype: "Select", options: ["", "Mesero", "Cajero"] },
        { fieldname: "pos_opening_shift", label: __("Turno"), fieldtype: "Link", options: "POS Opening Shift" },
    ],
};
