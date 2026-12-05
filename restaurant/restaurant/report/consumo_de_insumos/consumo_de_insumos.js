frappe.query_reports["Consumo de insumos"] = {
    ...frappe.restaurant_report_view,
    filters: [
        { fieldname: "company", label: __("Empresa"), fieldtype: "Link", options: "Company", default: frappe.defaults.get_user_default("Company"), reqd: 1 },
        { fieldname: "from_date", label: __("Desde"), fieldtype: "Date", default: frappe.datetime.month_start(), reqd: 1 },
        { fieldname: "to_date", label: __("Hasta"), fieldtype: "Date", default: frappe.datetime.get_today(), reqd: 1 },
        { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
        { fieldname: "warehouse", label: __("Almacén"), fieldtype: "Link", options: "Warehouse",
            get_query: () => ({ filters: { company: frappe.query_report.get_filter_value("company"), is_group: 0 } }) },
        { fieldname: "item_group", label: __("Categoría"), fieldtype: "Link", options: "Item Group" },
        { fieldname: "item_code", label: __("Insumo"), fieldtype: "Link", options: "Item",
            get_query: () => ({ filters: { is_stock_item: 1 } }) },
    ],
};
