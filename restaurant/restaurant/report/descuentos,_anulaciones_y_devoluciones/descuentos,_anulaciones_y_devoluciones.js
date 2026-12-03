frappe.query_reports["Descuentos, anulaciones y devoluciones"] = {
    ...frappe.restaurant_report_view,
    filters: [
        { fieldname: "company", label: __("Empresa"), fieldtype: "Link", options: "Company", default: frappe.defaults.get_user_default("Company"), reqd: 1 },
        { fieldname: "from_date", label: __("Desde"), fieldtype: "Date", default: frappe.datetime.month_start(), reqd: 1 },
        { fieldname: "to_date", label: __("Hasta"), fieldtype: "Date", default: frappe.datetime.get_today(), reqd: 1 },
        { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
        { fieldname: "operation", label: __("Operación"), fieldtype: "Select", options: [
            { label: __("Todas"), value: "" },
            { label: __("Descuento"), value: "discount" },
            { label: __("Anulación"), value: "cancellation" },
            { label: __("Devolución"), value: "return" },
        ] },
    ],
};
