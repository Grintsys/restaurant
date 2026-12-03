frappe.query_reports["Cuadre de caja por turno"] = {
    ...frappe.restaurant_report_view,
    filters: [
        { fieldname: "company", label: __("Empresa"), fieldtype: "Link", options: "Company", default: frappe.defaults.get_user_default("Company"), reqd: 1 },
        { fieldname: "from_date", label: __("Desde"), fieldtype: "Date", default: frappe.datetime.month_start(), reqd: 1 },
        { fieldname: "to_date", label: __("Hasta"), fieldtype: "Date", default: frappe.datetime.get_today(), reqd: 1 },
        { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
        { fieldname: "cashier", label: __("Cajero"), fieldtype: "Link", options: "User" },
        { fieldname: "status", label: __("Resultado"), fieldtype: "Select", options: ["", "Con diferencia", "Cuadrado", "Sobrante", "Faltante", "Sin detalle"] },
    ],
};
