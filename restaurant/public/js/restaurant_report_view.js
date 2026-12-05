// Shared settings for the Restaurant reports in the native report view ("Ver reporte completo").
// Each report's columns declare how they are totaled ("total", "total_by", "total_of",
// "total_weight"); the same rules are used by the Excel download (report/excel_export.py).
(() => {
    if (frappe.restaurant_report_view) return;

    const columnDefinition = fieldname =>
        (frappe.query_report?.columns || []).find(column => column.fieldname === fieldname);

    function columnTotal(values, cell) {
        const column = columnDefinition(cell.column.id);
        if (!column?.total) return "";
        const rows = this.bodyRenderer.visibleRows;
        const position = fieldname => this.datamanager.getColumns().findIndex(col => col.id === fieldname);
        const valuesOf = fieldname => rows.map(row => flt(row[position(fieldname)]?.content));
        const sum = list => list.reduce((total, value) => total + flt(value), 0);
        // Quantities of different units, or amounts of different operations, are never added together.
        if (column.total_by && new Set(rows.map(row => row[position(column.total_by)]?.content || "")).size > 1) {
            return "";
        }
        if (column.total === "sum") return sum(values);
        if (column.total === "max") return values.length ? Math.max(...values.map(flt)) : "";
        if (column.total === "ratio") {
            const [numerator, denominator] = column.total_of.map(fieldname => sum(valuesOf(fieldname)));
            return denominator ? numerator / denominator : "";
        }
        if (column.total === "weighted") {
            const weights = valuesOf(column.total_weight);
            const totalWeight = sum(weights);
            return totalWeight ? sum(values.map((value, index) => flt(value) * weights[index])) / totalWeight : "";
        }
        return "";
    }

    // The native report view reuses one page for every report: colors apply only to these reports.
    const markPage = () => {
        const route = frappe.get_route() || [];
        const isRestaurantReport = route[0] === "query-report" && Boolean(frappe.query_reports[route[1]]?.restaurant_view);
        document.body.classList.toggle("restaurant-report-view", isRestaurantReport);
    };
    frappe.router?.on("change", markPage);

    frappe.restaurant_report_view = {
        restaurant_view: true,
        onload: markPage,
        formatter(value, row, column, data, defaultFormatter) {
            // An empty total (e.g. quantities of different units) stays empty instead of showing 0.
            const numeric = ["Float", "Int", "Currency"].includes(column.fieldtype);
            if (numeric && (value === "" || value == null)) return "";
            // Whole quantities read "29" instead of "29.000"; fractions (e.g. kilograms) keep their decimals.
            if (column.fieldtype === "Float" && value !== "" && value != null && Number.isInteger(flt(value))) {
                column = { ...column, fieldtype: "Int" };
            }
            return defaultFormatter(value, row, column, data);
        },
        get_datatable_options(options) {
            return { ...options, showTotalRow: true, hooks: { ...options.hooks, columnTotal } };
        },
    };
})();
