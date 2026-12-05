frappe.query_reports["Ventas por producto"] = {
    ...frappe.restaurant_report_view,
    filters: [
        {
            fieldname: "company",
            label: __("Empresa"),
            fieldtype: "Link",
            options: "Company",
            default: frappe.defaults.get_user_default("Company"),
            reqd: 1,
        },
        {
            fieldname: "from_date",
            label: __("Desde"),
            fieldtype: "Date",
            default: frappe.datetime.month_start(),
            reqd: 1,
        },
        {
            fieldname: "to_date",
            label: __("Hasta"),
            fieldtype: "Date",
            default: frappe.datetime.get_today(),
            reqd: 1,
        },
        {
            fieldname: "branch",
            label: __("Sucursal"),
            fieldtype: "Link",
            options: "Branch",
        },
        {
            fieldname: "item_group",
            label: __("Grupo de productos"),
            fieldtype: "Link",
            options: "Item Group",
        },
        {
            fieldname: "order_by",
            label: __("Ordenar por"),
            fieldtype: "Select",
            options: [
                { value: "quantity", label: __("Unidades vendidas") },
                { value: "amount", label: __("Total vendido") },
            ],
            default: "quantity",
            reqd: 1,
        },
    ],
};
