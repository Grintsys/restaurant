frappe.query_reports["Ventas por día"] = {
    ...frappe.restaurant_report_view,
    filters: [
        { fieldname: "company", label: __("Empresa"), fieldtype: "Link", options: "Company", default: frappe.defaults.get_user_default("Company"), reqd: 1 },
        { fieldname: "from_date", label: __("Desde"), fieldtype: "Date", default: frappe.datetime.month_start(), reqd: 1 },
        { fieldname: "to_date", label: __("Hasta"), fieldtype: "Date", default: frappe.datetime.get_today(), reqd: 1 },
        { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
        { fieldname: "service_type", label: __("Modalidad"), fieldtype: "Select", options: ["", "Comer en el local", "Para llevar", "Entrega"] },
    ],
};
