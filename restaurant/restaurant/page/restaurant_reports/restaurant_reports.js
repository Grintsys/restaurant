(() => {
    const reportName = "Ventas por producto";
    const hourlyReportName = "Ventas por hora";
    const dailyReportName = "Ventas por día";
    const modalityReportName = "Ventas por modalidad";
    const adjustmentsReportName = "Descuentos, anulaciones y devoluciones";
    const cashReportName = "Cuadre de caja por turno";
    const kitchenReportName = "Tiempos de cocina";
    const stockReportName = "Consumo de insumos";
    const stockReportSlug = "consumo-de-insumos";
    const stockLedgerDoctype = "Stock Ledger Entry";
    const invoiceOperations = [
        { value: "discount", label: __("Descuento"), totalLabel: __("Descuentos") },
        { value: "cancellation", label: __("Anulación"), totalLabel: __("Facturas anuladas") },
        { value: "return", label: __("Devolución"), totalLabel: __("Devoluciones") },
    ];
    const reportViews = new Map([
        ["ventas-por-hora", ["hours", initializeHourlySales]],
        ["ventas-por-dia", ["days", initializeDailySales]],
        ["ventas-por-modalidad", ["modalities", initializeModalitySales]],
        ["descuentos-anulaciones-y-devoluciones", ["adjustments", initializeInvoiceAdjustments]],
        ["cuadre-de-caja-por-turno", ["cash", initializeCashCount]],
        ["tiempos-de-cocina", ["kitchen", initializeKitchenTimes]],
        [stockReportSlug, ["stock", initializeStockConsumption]],
    ]);
    const rankingRoles = ["Restaurant Manager", "System Manager", "Accounts Manager", "Accounts User"];
    const stockReportRoles = ["Stock User", "Accounts Manager", "Restaurant Manager", "System Manager"];
    const previewSize = 10;
    const escape = value => frappe.utils.escape_html(String(value ?? ""));
    const quantity = value => escape(format_number(value, null, Number.isInteger(value) ? 0 : undefined));
    const amount = row => escape(format_currency(row.amount, row.currency));
    const ticketAverage = row => row.average_ticket == null
        ? "—" : amount({ amount: row.average_ticket, currency: row.currency });

    frappe.pages["restaurant-reports"].on_page_load = wrapper => {
        const page = frappe.ui.make_app_page({ parent: wrapper, title: __("Reportes"), single_column: true });
        $(wrapper).addClass("restaurant-reports-page");
        const root = $(frappe.render_template("restaurant_reports")).appendTo(page.body)[0];
        const admin = frappe.session.user === "Administrator";
        const canViewReports = admin || frappe.user.has_role(rankingRoles);
        const canViewManagement = admin || frappe.user.has_role(["Restaurant Manager", "System Manager"]);
        const canViewStock = admin || (frappe.user.has_role(stockReportRoles)
            && frappe.model.can_get_report(stockLedgerDoctype)
            && frappe.model.can_read(stockLedgerDoctype) && frappe.model.can_read("Sales Invoice"));
        const canViewAny = canViewReports || canViewStock;
        root.querySelector(".rr-sidebar").hidden = !canViewAny;
        root.querySelector("[data-no-report-access]").hidden = canViewAny;
        root.querySelectorAll("[data-report-link]").forEach(link => {
            if (link.hasAttribute("data-stock-report")) link.hidden = !canViewStock;
            else if (link.hasAttribute("data-management-report")) link.hidden = !canViewManagement;
            else link.hidden = !canViewReports;
        });
        if (canViewAny) wrapper.showRestaurantReport = () => showReport(root, { canViewReports, canViewManagement, canViewStock });
    };

    frappe.pages["restaurant-reports"].on_page_show = wrapper => wrapper.showRestaurantReport?.();

    function showReport(root, { canViewReports, canViewManagement, canViewStock }) {
        const fallback = canViewReports ? ["products", initializeRanking] : reportViews.get(stockReportSlug);
        const [current, initialize] = reportViews.get(frappe.get_route()[1]) || fallback;
        const allowed = current === "stock" ? canViewStock
            : canViewReports && (!["cash", "kitchen"].includes(current) || canViewManagement);
        root.querySelector("[data-no-report-access]").hidden = allowed;
        root.querySelectorAll("[data-report-link]").forEach(link => {
            const active = link.dataset.reportLink === current;
            link.classList.toggle("rr-current", active);
            if (active) link.setAttribute("aria-current", "page");
            else link.removeAttribute("aria-current");
        });
        root.querySelectorAll("[data-report-view]").forEach(view => {
            view.hidden = !allowed || view.dataset.reportView !== current;
        });
        if (!allowed) return;
        const view = root.querySelector(`[data-report-view="${current}"]`);
        if (view.dataset.initialized) return;
        view.dataset.initialized = "true";
        initialize(view);
    }

    function initializeDownloads(root, options) {
        const pdf = root.querySelector('[data-download="pdf"]');
        const excel = root.querySelector('[data-download="xlsx"]');
        const doctype = options.doctype || "Sales Invoice";
        pdf.hidden = !frappe.model.can_print(doctype);
        excel.hidden = !frappe.model.can_export(doctype);
        let appliedReport;
        let downloading = false;

        function updateDownloads() {
            pdf.disabled = excel.disabled = downloading || !appliedReport?.rows.length;
        }

        for (const button of [pdf, excel]) {
            button.addEventListener("click", async () => {
                downloading = true;
                updateDownloads();
                try {
                    await downloadReport(button.dataset.download, appliedReport, options);
                } catch {
                    frappe.msgprint(__("No se pudo descargar el archivo. Inténtalo de nuevo."));
                } finally {
                    downloading = false;
                    updateDownloads();
                }
            });
        }
        return result => {
            appliedReport = result;
            updateDownloads();
        };
    }

    function initializeRanking(root) {
        const updateExport = initializeDownloads(root, {
            name: reportName, filename: "ventas-por-producto", preparePdf: prepareProductPdf,
        });
        initializeReport(root, reportName, [
            { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
            { fieldname: "item_group", label: __("Grupo de productos"), fieldtype: "Link", options: "Item Group" },
            {
                fieldname: "order_by", label: __("Ordenar por"), fieldtype: "Select", reqd: 1, default: "quantity",
                options: [{ value: "quantity", label: __("Unidades vendidas") }, { value: "amount", label: __("Total vendido sin ISV") }],
            },
        ], ({ rows, filters }) => {
            renderRanking(root, rows, filters.order_by);
            renderLeastSold(root.querySelector("[data-least-sold]"), rows);
        }, updateExport);
    }

    function initializeHourlySales(root) {
        const updateTrend = initializeSalesTrend(root, "period");
        const updateExport = initializeDownloads(root, {
            name: hourlyReportName, filename: "ventas-por-hora", preparePdf: prepareHourlyPdf,
        });
        initializeReport(root, hourlyReportName, [
            { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
        ], ({ rows }) => {
            renderSalesBreakdown(root, rows, "period");
            updateTrend(rows);
            renderBars(root.querySelector("[data-ticket-chart]"), rows
                .filter(row => row.average_ticket != null)
                .sort((first, second) => second.average_ticket - first.average_ticket)
                .slice(0, 5)
                .map(row => {
                    const accounts = row.invoice_count === 1
                        ? __("1 cuenta") : __("{0} cuentas", [row.invoice_count]);
                    return {
                        label: `${row.period} · ${accounts}`,
                        value: Number(row.average_ticket),
                        text: ticketAverage(row),
                    };
                }));
        }, updateExport);
    }

    function initializeDailySales(root) {
        const updateTrend = initializeSalesTrend(root, "date");
        const updateExport = initializeDownloads(root, {
            name: dailyReportName, filename: "ventas-por-dia", preparePdf: prepareDailyPdf,
        });
        initializeReport(root, dailyReportName, [
            { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
        ], ({ rows }) => {
            renderSalesBreakdown(root, [...rows].reverse(), "date");
            updateTrend(rows);
        }, updateExport);
    }

    function initializeSalesTrend(root, group) {
        let rows;
        let chart;
        function draw() {
            if (!rows?.length) return;
            chart?.destroy();
            chart = renderSalesTrend(root, rows, group);
        }
        root.querySelector(".rr-metrics").addEventListener("change", draw);
        return result => {
            rows = result;
            draw();
        };
    }

    function initializeModalitySales(root) {
        const updateExport = initializeDownloads(root, {
            name: modalityReportName, filename: "ventas-por-modalidad", preparePdf: prepareModalityPdf,
        });
        initializeReport(root, modalityReportName, [
            { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
        ], ({ rows }) => {
            renderSalesBreakdown(root, rows, "modality");
            renderBars(root.querySelector("[data-modality-amount]"), modalityPoints(rows, "amount"));
            renderBars(root.querySelector("[data-modality-count]"), modalityPoints(rows, "invoice_count"));
        }, updateExport);
    }

    function renderSalesBreakdown(root, rows, group) {
        renderSummary(root, salesSummary(rows));
        root.querySelector("tbody").innerHTML = rows.map(row => `
            <tr>
                <th scope="row">${escape(salesGroupLabel(row, group))}</th>
                <td>${amount(row)}</td>
                <td>${quantity(row.invoice_count)}</td>
                <td>${ticketAverage(row)}</td>
            </tr>
        `).join("");
    }

    function salesGroupLabel(row, group) {
        return group === "date" ? frappe.datetime.str_to_user(row.date) : row[group];
    }

    function renderSummary(root, entries) {
        root.querySelector("[data-sales-summary]").innerHTML = entries.map(([label, value, detail]) =>
            `<div class="rr-card"><dt>${escape(label)}</dt><dd>${value}${detail ? `<small>${escape(detail)}</small>` : ""}</dd></div>`
        ).join("");
    }

    function initializeInvoiceAdjustments(root) {
        const updateExport = initializeDownloads(root, {
            name: adjustmentsReportName, filename: "descuentos-anulaciones-y-devoluciones", preparePdf: prepareAdjustmentsPdf,
        });
        initializeReport(root, adjustmentsReportName, [
            { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
            { fieldname: "operation", label: __("Operación"), fieldtype: "Select",
                options: [{ value: "", label: __("Todas") }, ...invoiceOperations] },
        ], ({ rows, filters }) => {
            const totals = adjustmentTotals(rows, filters.operation);
            renderSummary(root, adjustmentSummary(totals));
            root.querySelector("tbody").innerHTML = rows.map(row => `
                <tr>
                    <th scope="row">${escape(frappe.datetime.str_to_user(row.date))}</th>
                    <td>${escape(row.operation_label)}</td>
                    <td>
                        <a href="/app/sales-invoice/${encodeURIComponent(row.invoice)}">${escape(row.invoice)}</a>
                        ${row.original_invoice ? `<small>${escape(__("Factura original {0}", [row.original_invoice]))}</small>` : ""}
                    </td>
                    <td>${escape(row.branch || "—")}</td>
                    <td>${amount(row)}</td>
                </tr>
            `).join("");
            renderBars(root.querySelector("[data-adjustments-chart]"), adjustmentPoints(totals));
        }, updateExport);
    }

    function adjustmentTotals(rows, operation) {
        const totals = new Map(invoiceOperations.filter(entry => !operation || entry.value === operation)
            .map(entry => [entry.value, { label: entry.totalLabel, amount: 0, count: 0, currency: rows[0].currency }]));
        for (const row of rows) {
            const total = totals.get(row.operation);
            total.amount += Number(row.amount);
            total.count++;
        }
        return Array.from(totals.values());
    }

    function adjustmentSummary(totals) {
        return totals.map(total => [
            total.label, amount(total),
            total.count === 1 ? __("1 documento") : __("{0} documentos", [format_number(total.count, null, 0)]),
        ]);
    }

    function adjustmentPoints(totals) {
        return totals.map(total => ({ label: total.label, value: total.amount, text: amount(total) }));
    }

    function initializeCashCount(root) {
        const updateExport = initializeDownloads(root, {
            name: cashReportName, filename: "cuadre-de-caja-por-turno", doctype: "Restaurant Cash Count",
            preparePdf: prepareCashCountPdf, orientation: "Landscape",
        });
        initializeReport(root, cashReportName, [
            { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
            {
                fieldname: "status", label: __("Resultado"), fieldtype: "Select",
                options: ["", "Con diferencia", "Cuadrado", "Sobrante", "Faltante", "Sin detalle"],
            },
        ], ({ rows }) => {
            const totals = cashResultTotals(rows);
            renderSummary(root, cashSummary(rows, totals));
            root.querySelector("tbody").innerHTML = rows.map(row => `
                <tr>
                    <th scope="row">
                        <a href="/app/restaurant-cash-count/${encodeURIComponent(row.cash_count)}">${cashDate(row)}</a>
                        <small>${escape(row.shift)}</small>
                    </th>
                    <td>${escape(row.branch || "—")}</td>
                    <td>${escape(row.cashier_name || "—")}</td>
                    <td>${cashAmount(row.expected, row.currency)}</td>
                    <td>${cashAmount(row.counted, row.currency)}</td>
                    <td>${cashResult(row)}</td>
                </tr>
            `).join("");
            renderBars(root.querySelector("[data-cash-chart]"), cashResultPoints(totals));
        }, updateExport);
    }

    function cashDate(row) {
        return escape(frappe.datetime.str_to_user(row.posting_date));
    }

    function cashAmount(value, currency) {
        return value == null ? "—" : amount({ amount: value, currency });
    }

    function cashResult(row) {
        if (row.difference == null) return escape(__("Sin detalle de efectivo"));
        if (!row.difference) return escape(__("Cuadró"));
        const value = format_currency(Math.abs(row.difference), row.currency);
        return escape(row.difference > 0 ? __("Sobró {0}", [value]) : __("Faltaron {0}", [value]));
    }

    function cashResultTotals(rows) {
        const totals = { Cuadrado: 0, Sobrante: 0, Faltante: 0, "Sin detalle": 0 };
        for (const row of rows) totals[row.status]++;
        return totals;
    }

    function cashSummary(rows, totals) {
        const entries = [
            [__("Turnos revisados"), quantity(rows.length)],
            [__("Turnos cuadrados"), quantity(totals.Cuadrado)],
            [__("Con diferencia"), quantity(totals.Sobrante + totals.Faltante)],
        ];
        if (totals["Sin detalle"]) entries.push([__("Sin detalle de efectivo"), quantity(totals["Sin detalle"])]);
        return entries;
    }

    function cashResultPoints(totals) {
        return Object.entries(totals)
            .filter(([status, count]) => status !== "Sin detalle" || count > 0)
            .map(([status, count]) => ({ label: __(status), value: count, text: quantity(count) }));
    }

    function initializeKitchenTimes(root) {
        const updateExport = initializeDownloads(root, {
            name: kitchenReportName, filename: "tiempos-de-cocina", doctype: "Restaurant Preparation Measurement",
            preparePdf: prepareKitchenPdf,
        });
        initializeReport(root, kitchenReportName, [
            { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
            { fieldname: "preparation_display", label: __("Pantalla"), fieldtype: "Link", options: "Restaurant Preparation Display" },
        ], ({ rows }) => {
            renderSummary(root, kitchenSummary(rows));
            root.querySelector("tbody").innerHTML = rows.map(row => `
                <tr>
                    <th scope="row">${escape(row.screen)}<small>${escape(row.branch || "")}</small></th>
                    <td>${quantity(row.completed_count)}</td>
                    <td>${minutes(row.average_minutes)}</td>
                    <td>${minutes(row.maximum_minutes)}</td>
                </tr>
            `).join("");
            renderBars(root.querySelector("[data-kitchen-chart]"), kitchenPoints(rows));
        }, updateExport);
    }

    function minutes(value) {
        return escape(__("{0} min", [format_number(value, null, 1)]));
    }

    function kitchenSummary(rows) {
        let count = 0;
        let total = 0;
        let maximum = 0;
        for (const row of rows) {
            count += row.completed_count;
            total += row.average_minutes * row.completed_count;
            maximum = Math.max(maximum, row.maximum_minutes);
        }
        return [
            [__("Tickets completados"), quantity(count)],
            [__("Tiempo promedio"), minutes(total / count)],
            [__("Tiempo más largo"), minutes(maximum)],
        ];
    }

    function kitchenPoints(rows) {
        return rows.map(row => ({
            label: row.branch ? `${row.screen} · ${row.branch}` : row.screen,
            value: row.average_minutes,
            text: minutes(row.average_minutes),
        })).sort((first, second) => second.value - first.value);
    }

    function initializeStockConsumption(root) {
        const updateExport = initializeDownloads(root, {
            name: stockReportName, filename: stockReportSlug, doctype: stockLedgerDoctype,
            preparePdf: prepareStockPdf, orientation: "Landscape",
        });
        initializeReport(root, stockReportName, [
            { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
            { fieldname: "warehouse", label: __("Almacén"), fieldtype: "Link", options: "Warehouse",
                get_query: () => ({ filters: { company: root.querySelector("[data-filter=company] input").value, is_group: 0 } }) },
            { fieldname: "item_code", label: __("Insumo"), fieldtype: "Link", options: "Item",
                get_query: () => ({ filters: { is_stock_item: 1 } }) },
        ], ({ rows }) => {
            renderSummary(root, stockSummary(rows));
            root.querySelector("tbody").innerHTML = rows.map(row => `
                <tr>
                    <th scope="row">
                        <a href="/app/item/${encodeURIComponent(row.item_code)}">${escape(row.item_name)}</a>
                        <small>${escape(row.warehouse)}</small>
                    </th>
                    <td>${escape(row.stock_uom || "—")}</td>
                    <td>${quantity(row.issued_qty)}</td>
                    <td>${quantity(row.returned_qty)}</td>
                    <td>${quantity(row.net_qty)}</td>
                    <td>${amount(row)}</td>
                </tr>
            `).join("");
            renderBars(root.querySelector("[data-stock-chart]"), stockPoints(rows));
        }, updateExport);
    }

    function stockSummary(rows) {
        const total = rows.reduce((sum, row) => sum + Number(row.amount), 0);
        return [
            [__("Insumos con movimiento"), quantity(new Set(rows.map(row => row.item_code)).size)],
            [__("Costo neto de inventario"), amount({ amount: total, currency: rows[0].currency })],
        ];
    }

    function stockPoints(rows) {
        const costs = new Map();
        for (const row of rows) {
            const item = costs.get(row.item_code) || { item_name: row.item_name, amount: 0, currency: row.currency };
            item.amount += Number(row.amount);
            costs.set(row.item_code, item);
        }
        return Array.from(costs.values())
            .sort((first, second) => Math.abs(second.amount) - Math.abs(first.amount))
            .slice(0, 8)
            .map(item => ({ label: item.item_name, value: item.amount, text: amount(item) }));
    }

    function modalityPoints(rows, metric) {
        return rows.map(row => ({
            label: row.modality,
            value: Number(row[metric]),
            text: metric === "amount" ? amount(row) : quantity(row.invoice_count),
        })).sort((first, second) => second.value - first.value);
    }

    async function initializeReport(root, name, additionalFields, render, onResult = () => {}) {
        const form = root.querySelector("form");
        const status = root.querySelector("[role=status]");
        const results = root.querySelector(".rr-results");
        const consult = form.querySelector("button[type=submit]");
        const fullReport = root.querySelector("[data-full-report]");
        const fields = [
            { fieldname: "company", label: __("Empresa"), fieldtype: "Link", options: "Company", reqd: 1, default: frappe.defaults.get_user_default("Company") },
            { fieldname: "from_date", label: __("Desde"), fieldtype: "Date", reqd: 1, default: frappe.datetime.month_start() },
            { fieldname: "to_date", label: __("Hasta"), fieldtype: "Date", reqd: 1, default: frappe.datetime.get_today() },
            ...additionalFields,
        ];
        const controls = fields.map(df => {
            const parent = form.querySelector(`[data-filter="${df.fieldname}"]`);
            const control = frappe.ui.form.make_control({ df, parent, render_input: true });
            const id = `rr-${root.dataset.reportView}-${df.fieldname}`;
            control.$input.attr("id", id);
            parent.querySelector("label").htmlFor = id;
            return control;
        });
        let appliedFilters;
        fullReport.addEventListener("click", () => {
            frappe.route_options = { ...appliedFilters };
            frappe.set_route("query-report", name);
        });
        form.addEventListener("submit", event => {
            event.preventDefault();
            if (!consult.disabled) load();
        });

        function showStatus(message) {
            status.textContent = message;
            status.hidden = !message;
        }

        async function load() {
            const filters = Object.fromEntries(controls.map(control => [control.df.fieldname, control.get_value()]));
            onResult(null);
            fullReport.disabled = true;
            results.hidden = true;
            if (!filters.company || !filters.from_date || !filters.to_date) {
                showStatus(__("Selecciona una empresa y el rango de fechas."));
                return;
            }
            if (filters.from_date > filters.to_date) {
                showStatus(__("La fecha inicial debe ser anterior o igual a la fecha final."));
                return;
            }
            consult.disabled = true;
            showStatus(__("Cargando reporte…"));
            try {
                const response = await frappe.call({
                    method: "frappe.desk.query_report.run",
                    args: { report_name: name, filters, are_default_filters: false },
                });
                const rows = response.message.result;
                const report = { filters, rows };
                if (rows.length) {
                    results.hidden = false;
                    render(report);
                    showStatus("");
                } else {
                    showStatus(root.dataset.emptyMessage || __("No hay ventas registradas para estos filtros."));
                }
                appliedFilters = filters;
                fullReport.disabled = false;
                onResult(report);
            } catch {
                results.hidden = true;
                showStatus(__("No se pudo consultar el reporte. Comprueba tus permisos e inténtalo de nuevo."));
            } finally {
                consult.disabled = false;
            }
        }

        consult.disabled = true;
        await Promise.all(controls.filter(control => control.df.default)
            .map(control => control.set_value(control.df.default)));
        consult.disabled = false;
        await load();
    }

    async function downloadReport(format, { filters, rows }, { name, filename, preparePdf, orientation = "Portrait" }) {
        const isPdf = format === "pdf";
        const method = isPdf ? "frappe.utils.print_format.report_to_pdf" : "frappe.desk.query_report.export_query";
        const params = isPdf
            ? { html: reportPrintHtml(name, filters, preparePdf(rows, filters)), orientation }
            : { report_name: name, file_format_type: "Excel", filters: JSON.stringify(filters), visible_idx: "[]" };
        const response = await fetch(`/api/method/${method}`, {
            method: "POST",
            headers: { "X-Frappe-CSRF-Token": frappe.csrf_token },
            body: new URLSearchParams(params),
        });
        const expectedType = isPdf ? "application/pdf" : "application/octet-stream";
        if (!response.ok || !response.headers.get("Content-Type")?.startsWith(expectedType)) {
            throw new Error("Report export did not return a file");
        }
        const objectUrl = URL.createObjectURL(await response.blob());
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = `${filename}_${filters.from_date}_${filters.to_date}.${format}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    }

    function salesSummary(rows) {
        let total = 0;
        let accounts = 0;
        for (const row of rows) {
            total += Number(row.amount);
            accounts += row.invoice_count;
        }
        const currency = rows[0].currency;
        return [
            [__("Total cobrado con ISV"), amount({ amount: total, currency })],
            [__("Cuentas cobradas"), quantity(accounts)],
            [__("Promedio por cuenta"), ticketAverage({ average_ticket: accounts ? total / accounts : null, currency })],
        ];
    }

    function prepareProductPdf(rows) {
        return {
            columns: [
                { fieldname: "item_name", name: __("Producto") },
                { fieldname: "quantity", name: __("Cuántos se vendieron") },
                { fieldname: "amount", name: __("Total vendido sin ISV") },
            ],
            data: rows.map((row, index) => ({
                _index: index, item_name: escape(row.item_name), quantity: quantity(row.quantity), amount: amount(row),
            })),
            note: __("Las cantidades ya descuentan las devoluciones."),
        };
    }

    function prepareHourlyPdf(rows) {
        return prepareSalesPdf(rows, "period", __("Hora"), __("Las cuentas se agrupan según la hora de facturación."));
    }

    function prepareDailyPdf(rows) {
        return prepareSalesPdf([...rows].reverse(), "date", __("Fecha"), __("Las cuentas se agrupan según la fecha de facturación."));
    }

    function prepareModalityPdf(rows) {
        return {
            ...prepareSalesPdf(rows, "modality", __("Modalidad"), __("Incluye facturas de venta confirmadas del restaurante.")),
            charts: [
                printBars(__("Total cobrado con ISV por modalidad"), modalityPoints(rows, "amount")),
                printBars(__("Cuentas cobradas por modalidad"), modalityPoints(rows, "invoice_count")),
            ].join(""),
        };
    }

    function prepareAdjustmentsPdf(rows, filters) {
        const totals = adjustmentTotals(rows, filters.operation);
        return {
            columns: [
                { fieldname: "date", name: __("Fecha") },
                { fieldname: "operation", name: __("Operación") },
                { fieldname: "invoice", name: __("Documento") },
                { fieldname: "branch", name: __("Sucursal") },
                { fieldname: "amount", name: __("Monto") },
            ],
            data: rows.map((row, index) => ({
                _index: index, date: escape(frappe.datetime.str_to_user(row.date)),
                operation: escape(row.operation_label), branch: escape(row.branch || "—"), amount: amount(row),
                invoice: escape(row.invoice) + (row.original_invoice
                    ? `<br><small>${escape(__("Factura original {0}", [row.original_invoice]))}</small>` : ""),
            })),
            note: __("Las devoluciones corresponden a notas de crédito confirmadas. Si falta el historial de una anulación, se usa la fecha de última modificación."),
            summary: adjustmentSummary(totals).map(([label, value, detail]) =>
                `${escape(label)} <strong>${value}</strong> (${escape(detail)})`).join(" · "),
            charts: printBars(__("Monto por operación"), adjustmentPoints(totals)),
        };
    }

    function prepareSalesPdf(rows, group, label, note) {
        return {
            columns: [
                { fieldname: group, name: label },
                { fieldname: "amount", name: __("Total cobrado con ISV") },
                { fieldname: "invoice_count", name: __("Cuentas cobradas") },
                { fieldname: "average_ticket", name: __("Promedio por cuenta") },
            ],
            data: rows.map((row, index) => ({
                _index: index, [group]: escape(salesGroupLabel(row, group)), amount: amount(row),
                invoice_count: quantity(row.invoice_count), average_ticket: ticketAverage(row),
            })),
            note,
            summary: salesSummary(rows).map(([label, value]) => `${escape(label)}: <strong>${value}</strong>`).join(" · "),
        };
    }

    function prepareCashCountPdf(rows) {
        const totals = cashResultTotals(rows);
        return {
            columns: [
                { fieldname: "posting_date", name: __("Cierre y turno") },
                { fieldname: "branch", name: __("Sucursal") },
                { fieldname: "cashier_name", name: __("Cajero") },
                { fieldname: "expected", name: __("Efectivo esperado") },
                { fieldname: "counted", name: __("Efectivo contado") },
                { fieldname: "status", name: __("Resultado") },
            ],
            data: rows.map((row, index) => ({
                _index: index, posting_date: `${cashDate(row)}<br><small>${escape(row.shift)}</small>`,
                branch: escape(row.branch || "—"), cashier_name: escape(row.cashier_name || "—"),
                expected: cashAmount(row.expected, row.currency), counted: cashAmount(row.counted, row.currency),
                status: cashResult(row),
            })),
            note: __("Incluye los turnos con arqueo y cierre confirmados."),
            summary: cashSummary(rows, totals).map(([label, value]) => `${escape(label)}: <strong>${value}</strong>`).join(" · "),
            charts: printBars(__("Resultado de los turnos"), cashResultPoints(totals)),
        };
    }

    function prepareKitchenPdf(rows) {
        return {
            columns: [
                { fieldname: "screen", name: __("Pantalla y sucursal") },
                { fieldname: "completed_count", name: __("Tickets completados") },
                { fieldname: "average_minutes", name: __("Tiempo promedio") },
                { fieldname: "maximum_minutes", name: __("Tiempo más largo") },
            ],
            data: rows.map((row, index) => ({
                _index: index, screen: `${escape(row.screen)}<br><small>${escape(row.branch || "")}</small>`,
                completed_count: quantity(row.completed_count),
                average_minutes: minutes(row.average_minutes), maximum_minutes: minutes(row.maximum_minutes),
            })),
            note: __("Mide desde el envío hasta que el KDS marca el lote completado."),
            summary: kitchenSummary(rows).map(([label, value]) => `${escape(label)}: <strong>${value}</strong>`).join(" · "),
            charts: printBars(__("Tiempo promedio por pantalla"), kitchenPoints(rows)),
            screen: rows[0].screen,
        };
    }

    function prepareStockPdf(rows) {
        return {
            columns: [
                { fieldname: "item", name: __("Insumo y almacén") },
                { fieldname: "stock_uom", name: __("Unidad") },
                { fieldname: "issued_qty", name: __("Salidas") },
                { fieldname: "returned_qty", name: __("Devuelto al almacén") },
                { fieldname: "net_qty", name: __("Consumo neto") },
                { fieldname: "amount", name: __("Costo neto") },
            ],
            data: rows.map((row, index) => ({
                _index: index, item: `${escape(row.item_name)}<br><small>${escape(row.warehouse)}</small>`,
                stock_uom: escape(row.stock_uom || "—"), issued_qty: quantity(row.issued_qty),
                returned_qty: quantity(row.returned_qty), net_qty: quantity(row.net_qty), amount: amount(row),
            })),
            note: __("El consumo neto descuenta los reingresos por devoluciones. Los valores usan el costo de inventario."),
            summary: stockSummary(rows).map(([label, value]) => `${escape(label)} <strong>${value}</strong>`).join(" · "),
            charts: printBars(__("Costo neto por insumo"), stockPoints(rows)),
        };
    }

    function printBars(title, points) {
        const values = points.map(point => point.value);
        const min = Math.min(0, ...values);
        const max = Math.max(0, ...values);
        const scale = 100 / (max - min || 1);
        const rows = points.map(point => `
            <div class="print-bar-label">${escape(point.label)} <strong>${point.text}</strong></div>
            <div class="print-bar-track">
                <div class="${point.value < 0 ? "print-bar-negative" : ""}"
                    style="margin-left:${(Math.min(0, point.value) - min) * scale}%;width:${Math.abs(point.value) * scale}%"></div>
            </div>
        `).join("");
        return `<section class="print-bars"><h3>${escape(title)}</h3>${rows}</section>`;
    }

    function reportPrintHtml(name, filters, { columns, data, note, summary, charts = "", screen }) {
        const title = __(name);
        const period = __("{0} a {1}", [frappe.datetime.str_to_user(filters.from_date), frappe.datetime.str_to_user(filters.to_date)]);
        const filterLine = [filters.company, period, filters.item_group, filters.branch, filters.status,
            filters.warehouse, filters.item_code,
            invoiceOperations.find(operation => operation.value === filters.operation)?.label,
            filters.preparation_display && screen].filter(Boolean).map(escape).join(" · ");
        const subtitle = summary ? `${filterLine}<p>${summary}</p>` : filterLine;
        const content = frappe.render_template("print_grid", {
            title, subtitle, columns, data,
        });
        return `<!doctype html>
            <html lang="${escape(frappe.boot.lang)}">
            <head><meta charset="utf-8"><title>${escape(title)}</title>
                <style>
                    body { color: #23272e; font: 11pt sans-serif; padding: 12px; }
                    h2 { margin: 0 0 12px; font-size: 18pt; }
                    hr { border: 0; border-top: 1px solid #ddd; }
                    table { border-collapse: collapse; width: 100%; }
                    th, td { padding: 6px 8px; border-bottom: 1px solid #ddd; text-align: left; }
                    td:nth-child(n+3), th:nth-child(n+3) { text-align: right; }
                    tr { page-break-inside: avoid; }
                    .print-bars { margin-top: 18px; page-break-inside: avoid; }
                    .print-bars h3 { font-size: 12pt; margin: 0 0 6px; }
                    .print-bar-label strong { float: right; }
                    .print-bar-track { height: 5px; background: #eef0ee; margin: 3px 0 8px; }
                    .print-bar-track div { height: 5px; background: #2f8500; }
                    .print-bar-track .print-bar-negative { background: #a94747; }
                </style>
            </head>
            <body>${content}${charts}<p>${escape(note)}</p></body>
            </html>`;
    }

    function renderLeastSold(container, rows) {
        const precision = cint(frappe.defaults.get_default("float_precision")) || 3;
        const matches = [];
        let minimum = Infinity;
        for (const row of rows) {
            const sold = flt(row.quantity, precision);
            if (sold <= 0 || sold > minimum) continue;
            if (sold < minimum) {
                minimum = sold;
                matches.length = 0;
            }
            matches.push(row);
        }
        if (!matches.length) {
            container.textContent = __("No hay productos con unidades vendidas después de devoluciones.");
            return;
        }
        matches.sort((first, second) => first.item_name.localeCompare(second.item_name));
        const [product, ...others] = matches;
        container.innerHTML = `
            <div class="rr-chart-label">
                <span>${escape(product.item_name)}</span>
                <strong title="${escape(product.stock_uom)}">${quantity(minimum)}</strong>
            </div>
        `;
        if (others.length) {
            container.insertAdjacentHTML("beforeend", `
                <details>
                    <summary>${escape(__("Ver productos empatados"))}</summary>
                    <ul>${others.map(row => `<li>${escape(row.item_name)}</li>`).join("")}</ul>
                </details>
            `);
        }
    }

    function renderRanking(root, rows, metric) {
        root.querySelector("tbody").innerHTML = rows.slice(0, previewSize).map(row => `
            <tr>
                <th scope="row">
                    <details class="rr-item-detail">
                        <summary>${escape(row.item_name)}</summary>
                        <dl>
                            <div><dt>${escape(__("Antes de devoluciones"))}</dt><dd>${quantity(row.sold_quantity)}</dd></div>
                            <div><dt>${escape(__("Devueltos"))}</dt><dd>${quantity(row.returned_quantity)}</dd></div>
                            <div><dt>${escape(__("Quedaron vendidos"))}</dt><dd>${quantity(row.quantity)}</dd></div>
                        </dl>
                    </details>
                </th>
                <td title="${escape(row.stock_uom)}">${quantity(row.quantity)}</td>
                <td>${amount(row)}</td>
            </tr>
        `).join("");
        const count = root.querySelector("[data-row-count]");
        count.hidden = rows.length <= previewSize;
        count.textContent = __("Se muestran {0} de {1} resultados.", [previewSize, rows.length]);

        root.querySelector("[data-chart-metric]").textContent = metric === "amount"
            ? __("Por total vendido sin ISV") : __("Por unidades vendidas");
        renderBars(root.querySelector("[data-chart]"), rows.slice(0, 5).map(row => ({
            label: row.item_name,
            value: Number(row[metric]),
            text: metric === "amount" ? amount(row) : quantity(row.quantity),
        })));
    }

    function renderSalesTrend(root, rows, group) {
        const metric = root.querySelector(".rr-metrics input:checked").value;
        const isAmount = metric === "amount";
        const isDaily = group === "date";
        const values = rows.map(row => Number(row[metric]));
        const labels = rows.map(row => isDaily ? salesGroupLabel(row, group) : row.period.slice(0, 5));
        const billed = rows.filter(row => row.invoice_count > 0);
        const maximum = billed.reduce((highest, row) => Math.max(highest, Number(row[metric])), -Infinity);
        const peaks = billed.filter(row => Number(row[metric]) === maximum);
        const peakLabels = isDaily
            ? { amount: __("Día de mayor venta"), invoice_count: __("Día con más cuentas") }
            : { amount: __("Hora de mayor venta"), invoice_count: __("Hora con más cuentas") };
        const peakLabel = peakLabels[metric];
        const tiedPeakLabel = isDaily
            ? __("{0} · {1} días empatados", [peakLabel, peaks.length])
            : __("{0} · {1} horas empatadas", [peakLabel, peaks.length]);
        const peakText = peaks.length === 1
            ? __("{0} · {1}", [peakLabel, salesGroupLabel(peaks[0], group)]) : tiedPeakLabel;
        root.querySelector("[data-sales-peak]").textContent = peakText;
        const data = { labels, datasets: [{ name: isAmount ? __("Total cobrado con ISV") : __("Cuentas cobradas"), values }] };
        const chart = new frappe.Chart(root.querySelector("[data-sales-line]"), {
            type: "line",
            data,
            colors: ["#2f8500"],
            height: 210,
            showLegend: 0,
            animate: 0,
            disableEntryAnimation: 1,
            axisOptions: {
                xAxisMode: isDaily ? "tick" : "span",
                xIsSeries: 1,
                numberFormatter: frappe.utils.format_chart_axis_number,
                yAxisRange: { min: 0, max: 1 },
            },
            lineOptions: { regionFill: 1, showDots: rows.length <= 31 ? 1 : 0 },
            tooltipOptions: {
                formatTooltipX: label => isDaily ? label : rows[labels.indexOf(label)]?.period || label,
                formatTooltipY: value => isAmount ? amount({ amount: value, currency: rows[0].currency }) : quantity(value),
            },
        });
        chart.update(data);
        return chart;
    }

    function renderBars(container, points) {
        const values = points.map(point => point.value);
        const min = Math.min(0, ...values);
        const max = Math.max(0, ...values);
        const scale = 100 / (max - min || 1);
        const zero = -min * scale;
        container.innerHTML = points.map(({ label, value, text }) => {
            const offset = (Math.min(0, value) - min) * scale;
            const width = Math.abs(value) * scale;
            return `
                <li>
                    <div class="rr-chart-label">
                        <span>${escape(label)}</span>
                        <strong>${text}</strong>
                    </div>
                    <div class="rr-track" style="--rr-zero:${zero}%" aria-hidden="true">
                        <span class="${value < 0 ? "rr-negative" : ""}" style="left:${offset}%;width:${width}%"></span>
                    </div>
                </li>
            `;
        }).join("");
    }
})();
