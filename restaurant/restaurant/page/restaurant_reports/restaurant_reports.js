(() => {
    const reportName = "Ventas por producto";
    const rankingRoles = ["Restaurant Manager", "System Manager", "Accounts Manager", "Accounts User"];
    const previewSize = 10;
    const escape = value => frappe.utils.escape_html(String(value ?? ""));
    const quantity = value => escape(format_number(value, null, Number.isInteger(value) ? 0 : undefined));
    const amount = row => escape(format_currency(row.amount, row.currency));

    frappe.pages["restaurant-reports"].on_page_load = wrapper => {
        const page = frappe.ui.make_app_page({ parent: wrapper, title: __("Reportes"), single_column: true });
        $(wrapper).addClass("restaurant-reports-page");
        const root = $(frappe.render_template("restaurant_reports")).appendTo(page.body)[0];
        const admin = frappe.session.user === "Administrator";
        const canViewReports = admin || frappe.user.has_role(rankingRoles);
        root.querySelector(".rr-sidebar").hidden = !canViewReports;
        root.querySelector("[data-no-report-access]").hidden = canViewReports;
        if (canViewReports) wrapper.showRestaurantReport = () => showReport(root);
    };

    frappe.pages["restaurant-reports"].on_page_show = wrapper => wrapper.showRestaurantReport?.();

    function showReport(root) {
        const current = "products";
        root.querySelectorAll("[data-report-link]").forEach(link => {
            const active = link.dataset.reportLink === current;
            link.classList.toggle("rr-current", active);
            if (active) link.setAttribute("aria-current", "page");
            else link.removeAttribute("aria-current");
        });
        root.querySelectorAll("[data-report-view]").forEach(view => {
            view.hidden = view.dataset.reportView !== current;
        });
        const view = root.querySelector(`[data-report-view="${current}"]`);
        if (view.dataset.initialized) return;
        view.dataset.initialized = "true";
        initializeRanking(view);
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
                options: [{ value: "quantity", label: __("Unidades vendidas") }, { value: "amount", label: __("Total vendido") }],
            },
        ], ({ rows, filters }) => {
            renderRanking(root, rows, filters.order_by);
            renderLeastSold(root.querySelector("[data-least-sold]"), rows);
        }, updateExport);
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
            ? { html: reportPrintHtml(name, filters, preparePdf(rows)), orientation }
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

    function reportPrintHtml(name, filters, { columns, data, note, summary, charts = "" }) {
        const title = __(name);
        const period = __("{0} a {1}", [frappe.datetime.str_to_user(filters.from_date), frappe.datetime.str_to_user(filters.to_date)]);
        const filterLine = [filters.company, period, filters.item_group, filters.branch,].filter(Boolean).map(escape).join(" · ");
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
