(() => {
    const reportName = "Ventas por producto";
    const detailedReportName = "Ventas por producto detallado";
    const staffReportName = "Ventas por mesero y cajero";
    const paymentsReportName = "Ventas por método de pago";
    const PAYMENT_COLORS = ["#8b5cf6", "#06b6d4", "#ec4899", "#2b7de9", "#2f8500", "#64748b"];
    const ROLE_COLORS = { Mesero: "#1ea7e8", Cajero: "#8b5cf6" };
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
        ["ventas-por-producto-detallado", ["productsDetail", initializeDetailedProducts]],
        ["ventas-por-metodo-de-pago", ["payments", initializePaymentSales]],
        ["ventas-por-mesero-y-cajero", ["staff", initializeStaffSales]],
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

    // Line icons drawn on a 24x24 grid; they inherit the text color.
    const iconPaths = {
        box: '<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
        clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
        utensils: '<path d="M6 3v8a2 2 0 0 0 4 0V3M8 11v10M17 21V3c-2 1-3 4-3 8h3"/>',
        wallet: '<path d="M20 7H5a2 2 0 0 1 0-4h13v4"/><path d="M3 5v14a2 2 0 0 0 2 2h15V7"/><circle cx="16" cy="14" r="1"/>',
        receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2Z"/><path d="M9 8h6M9 12h6"/>',
        timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4"/>',
        package: '<path d="M3 7h18v13H3zM2 3h20v4H2z"/><path d="M10 11h4"/>',
        trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0Z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
        bars: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
        info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
        file: '<path d="M14 3H6v18h12V7Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
        pdf: '<path d="M14 3H6v18h12V7Z"/><path d="M14 3v4h4"/><path d="M8 17c2-1 5-6 4-8s-2 3 0 5 4 2 4 1-3-1-8 2"/>',
        excel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m8 8 8 8M16 8l-8 8"/>',
        search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
        building: '<path d="M4 21V3h11v18M15 9h5v12M2 21h20"/><path d="M8 7h3M8 11h3M8 15h3"/>',
        store: '<path d="M3 9 5 4h14l2 5M4 9v11h16V9M3 9h18"/><path d="M10 20v-5h4v5"/>',
        layers: '<path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 13 9 5 9-5"/>',
        sort: '<path d="M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3"/>',
        coins: '<ellipse cx="9" cy="6" rx="6" ry="3"/><path d="M3 6v4c0 1.7 2.7 3 6 3s6-1.3 6-3V6"/><path d="M3 10v4c0 1.7 2.7 3 6 3 1 0 2-.1 2.8-.4"/><ellipse cx="17" cy="15" rx="4" ry="2"/><path d="M13 15v3c0 1.1 1.8 2 4 2s4-.9 4-2v-3"/>',
        users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.5c2.6.2 4.4 2 5 4.5"/>',
        table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>',
        check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
        trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
        "trend-down": '<path d="m3 7 6 6 4-4 8 8"/><path d="M14 17h7v-7"/>',
        card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
        cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v6M18 9v6"/>',
        transfer: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
        register: '<rect x="3" y="11" width="18" height="10" rx="2"/><path d="M6 11V5h8v6M14 7h4v4M7 16h4"/>',
        basket: '<path d="M3 10h18l-2 10H5Z"/><path d="m8 10 4-6 4 6M9 14v3M15 14v3"/>',
        scale: '<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0ZM19 7l-3 7a3 3 0 0 0 6 0Z"/>',
    };
    const icon = name => `<svg class="rr-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" focusable="false">${iconPaths[name]}</svg>`;
    const buttonIcons = [
        ["[data-full-report]", "file"],
        ['[data-download="pdf"]', "pdf"],
        ['[data-download="xlsx"]', "excel"],
        ["form button[type=submit]", "search"],
    ];
    const filterIcons = {
        company: "building", from_date: "calendar", to_date: "calendar", branch: "store",
        item_group: "layers", order_by: "sort", warehouse: "package", item_code: "box",
        operation: "receipt", preparation_display: "timer",
    };
    const optionalFilterPlaceholders = {
        branch: __("Todas"), item_group: __("Todos"), warehouse: __("Todos"), item_code: __("Todos"),
        preparation_display: __("Todas"),
    };
    const itemImages = new Map();
    const CATEGORY_COLORS = ["#2b7de9", "#7c4ddb", "#0ea5b7", "#f59e0b", "#ec4899", "#6366f1", "#2f8500", "#94a3b8"];
    const companyBrandings = new Map();

    frappe.pages["restaurant-reports"].on_page_load = wrapper => {
        const page = frappe.ui.make_app_page({ parent: wrapper, title: __("Reportes"), single_column: true });
        $(wrapper).addClass("restaurant-reports-page");
        const root = $(frappe.render_template("restaurant_reports")).appendTo(page.body)[0];
        renderIcons(root);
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

    function renderIcons(root) {
        root.querySelectorAll("[data-icon]").forEach(element => {
            element.innerHTML = icon(element.dataset.icon);
        });
        for (const [selector, name] of buttonIcons) {
            root.querySelectorAll(selector).forEach(button => button.insertAdjacentHTML("afterbegin", icon(name)));
        }
    }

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
            showItemImages(root);
        }, updateExport);
    }

    function initializeDetailedProducts(root) {
        let products = [];
        let colors = new Map();
        let sort = { field: "quantity", descending: true };
        const table = pagedTable(root.querySelector(".rr-detail-table"), row => detailRow(row, colors));
        const search = root.querySelector("[data-detail-search]");
        const showProducts = () => {
            const text = search.value.trim().toLowerCase();
            const value = row => row[sort.field] ?? -Infinity;
            table.show(products
                .filter(row => !text || `${row.item_name} ${row.item_code} ${row.item_group}`.toLowerCase().includes(text))
                .sort((first, second) => (sort.descending ? value(second) - value(first) : value(first) - value(second))));
        };
        search.addEventListener("input", showProducts);
        root.querySelector(".rr-detail-table thead").addEventListener("click", event => {
            const button = event.target.closest("[data-sort]");
            if (!button) return;
            sort = { field: button.dataset.sort, descending: sort.field === button.dataset.sort ? !sort.descending : true };
            showProducts();
        });
        const updateExport = initializeDownloads(root, {
            name: detailedReportName, filename: "ventas-por-producto-detallado", preparePdf: prepareDetailedPdf,
            orientation: "Landscape",
        });
        initializeReport(root, detailedReportName, [
            { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
            { fieldname: "item_group", label: __("Categoría"), fieldtype: "Link", options: "Item Group" },
        ], ({ rows, summary }) => {
            products = rows;
            colors = categoryColors(rows, []);
            renderDetailedCards(root, rows, summary);
            renderDetailedTop(root, rows);
            renderDetailedLow(root, rows);
            showProducts();
        }, updateExport);
    }

    function renderDetailedCards(root, rows, summary) {
        const entry = Object.fromEntries(summary.map(item => [item.key, item]));
        const currency = rows[0].currency;
        const leader = entry.leader?.detail;
        const marginChange = entry.margin?.value != null && entry.margin?.previous != null
            ? entry.margin.value - entry.margin.previous : null;
        renderFillCards(root, [
            ["is-blue", "basket", __("Unidades vendidas"), quantity(entry.quantity.value),
                stockChange(entry.quantity.value, entry.quantity.previous)],
            ["is-purple", "coins", __("Ingresos (ventas)"), amount({ amount: entry.amount.value, currency }),
                stockChange(entry.amount.value, entry.amount.previous)],
            ["is-amber", "trophy", __("Producto líder"), escape(entry.leader.value),
                leader ? escape(__("{0} unidades · {1}", [format_number(leader.quantity, null, 0), format_currency(leader.amount, currency)])) : ""],
            ["is-pink", "bars", __("Margen promedio"), entry.margin.value == null ? "—" : `${escape(format_number(entry.margin.value, null, 1))}%`,
                marginChange == null ? escape(__("Solo productos con costo registrado"))
                    : `<span class="rr-change">${marginChange >= 0 ? "↑ +" : "↓ "}${escape(format_number(marginChange, null, 1))} pp</span> ${escape(__("vs. período anterior"))}`],
        ]);
    }

    function productImage(row) {
        return `<span class="rr-thumb" aria-hidden="true">${row.image
            ? `<img src="${escape(encodeURI(row.image))}" alt="" loading="lazy">` : icon("utensils")}</span>`;
    }

    function renderDetailedTop(root, rows) {
        const top = rows.filter(row => row.quantity > 0).slice(0, 5);
        const maximum = top[0]?.quantity || 1;
        root.querySelector("[data-detail-top]").innerHTML = top.map((row, index) => `
            <li style="--rr-bar:${CATEGORY_COLORS[index % CATEGORY_COLORS.length]}">
                ${productImage(row)}
                <span class="rr-color-bar-label">${escape(row.item_name)}</span>
                <span class="rr-track" aria-hidden="true"><span style="left:0;width:${row.quantity * 100 / maximum}%"></span></span>
                <strong>${quantity(row.quantity)}</strong>
            </li>
        `).join("");
    }

    function renderDetailedLow(root, rows) {
        const low = rows.filter(row => row.quantity > 0).sort((first, second) => first.quantity - second.quantity
            || first.amount - second.amount).slice(0, 5);
        root.querySelector("[data-detail-low]").innerHTML = low.map(row => `
            <tr>
                <th scope="row"><span class="rr-item-cell">${productImage(row)}${escape(row.item_name)}</span></th>
                <td>${quantity(row.quantity)}</td>
                <td>${amount(row)}</td>
            </tr>
        `).join("");
    }

    function marginBadge(margin) {
        if (margin == null) return `<span class="rr-badge is-grey">${escape(__("Sin costo"))}</span>`;
        const tone = margin < 0 ? "is-red" : margin < 20 ? "is-amber" : margin < 40 ? "is-purple" : "is-blue";
        return `<span class="rr-badge ${tone}">${escape(format_number(margin, null, 1))}%</span>`;
    }

    function sparkline(points, trend) {
        const maximum = Math.max(...points, 1);
        const path = points.map((value, index) => `${index * 60 / (points.length - 1 || 1)},${20 - value * 18 / maximum}`).join(" ");
        const tone = trend == null ? "is-flat" : trend >= 0 ? "is-up" : "is-down";
        const text = trend == null ? escape(__("Nuevo")) : `${trend >= 0 ? "↗ +" : "↘ "}${escape(format_number(trend, null, 1))}%`;
        return `<span class="rr-spark ${tone}"><svg viewBox="0 0 60 22" aria-hidden="true" focusable="false">
            <polyline points="${path}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>
            <strong>${text}</strong></span>`;
    }

    function detailRow(row, colors) {
        return `
            <tr>
                <th scope="row"><span class="rr-item-cell">${productImage(row)}
                    <a href="/app/item/${encodeURIComponent(row.item_code)}">${escape(row.item_name)}</a></span></th>
                <td><span class="rr-badge is-group" style="--rr-group:${colors.get(row.item_group)}">${escape(row.item_group || "—")}</span></td>
                <td>${quantity(row.quantity)}</td>
                <td>${amount(row)}</td>
                <td>${row.cost == null ? "—" : amount({ amount: row.cost, currency: row.currency })}</td>
                <td>${marginBadge(row.margin)}</td>
                <td>${sparkline(row.trend_points || [], row.trend)}</td>
            </tr>
        `;
    }

    function initializePaymentSales(root) {
        let invoices = [];
        let methods = [];
        let chart;
        const table = pagedTable(root.querySelector(".rr-payments-table"), row => paymentRow(row, methods));
        const search = root.querySelector("[data-payments-search]");
        const showInvoices = () => {
            const text = search.value.trim().toLowerCase();
            table.show(invoices.filter(row => !text
                || `${row.invoice} ${row.account || ""} ${row.customer_name || ""}`.toLowerCase().includes(text)));
        };
        search.addEventListener("input", showInvoices);
        const updateExport = initializeDownloads(root, {
            name: paymentsReportName, filename: "ventas-por-metodo-de-pago", orientation: "Landscape",
            preparePdf: rows => preparePaymentsPdf(rows, methods),
        });
        initializeReport(root, paymentsReportName, [
            { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
            { fieldname: "pos_opening_shift", label: __("Turno"), fieldtype: "Link", options: "POS Opening Shift" },
        ], ({ rows, summary }) => {
            invoices = rows;
            methods = paymentMethods(summary);
            renderPaymentCards(root, summary, methods, rows[0].currency);
            renderPaymentShare(root, summary, methods, rows[0].currency);
            chart?.destroy();
            chart = renderPaymentTrend(root, rows, methods);
            root.querySelector("[data-payments-head]").innerHTML = `<tr>
                <th scope="col">${escape(__("Fecha"))}</th><th scope="col">${escape(__("Sucursal"))}</th>
                <th scope="col">${escape(__("Turno"))}</th><th scope="col">${escape(__("Factura"))}</th>
                <th scope="col">${escape(__("Mesa / cuenta"))}</th><th scope="col">${escape(__("Cliente"))}</th>
                ${methods.map(method => `<th scope="col">${escape(method.label)}</th>`).join("")}
                <th scope="col">${escape(__("Total"))}</th><th scope="col">${escape(__("Método de pago"))}</th></tr>`;
            showInvoices();
        }, updateExport);
    }

    function paymentMethods(summary) {
        // One entry per configured method; cash keeps amber, the rest take the next colors.
        let next = 0;
        return summary.filter(entry => entry.method_type).map(entry => ({
            ...entry,
            color: entry.method_type === "Cash" ? "#f59e0b" : PAYMENT_COLORS[next++ % PAYMENT_COLORS.length],
            icon: entry.method_type === "Cash" ? "cash"
                : /transfer|giro/i.test(entry.label) ? "transfer" : /tarjeta|card/i.test(entry.label) ? "card" : "receipt",
        }));
    }

    function renderPaymentCards(root, summary, methods, currency) {
        const total = summary.find(entry => entry.key === "total");
        const share = value => total.value ? __("{0}% del total", [format_number(value * 100 / total.value, null, 1)]) : "—";
        renderFillCards(root, [
            ["is-blue", "coins", __("Total recaudado"), amount({ amount: total.value, currency }), stockChange(total.value, total.previous)],
            ...methods.map(method => [
                "is-method", method.icon, method.label, amount({ amount: method.value, currency }), escape(share(method.value)),
            ]),
        ]);
        // Each method card takes its own color.
        root.querySelectorAll(".rr-fill-card.is-method").forEach((card, index) => card.style.setProperty("--rr-method", methods[index].color));
    }

    function renderPaymentShare(root, summary, methods, currency) {
        const total = summary.find(entry => entry.key === "total").value;
        const mixed = summary.find(entry => entry.key === "mixed");
        const used = methods.filter(method => method.value);
        root.querySelector("[data-payments-total]").textContent = format_currency(total, currency);
        root.querySelector("[data-payments-legend]").innerHTML = used.map(method => `
            <li style="--rr-dot:${method.color}"><span>${escape(method.label)}</span>
                <strong>${amount({ amount: method.value, currency })}</strong>
                <small>${escape(format_number(total ? method.value * 100 / total : 0, null, 1))}%</small></li>
        `).join("") + `<li class="rr-legend-total"><span>${escape(__("Total"))}</span><strong>${amount({ amount: total, currency })}</strong><small>100%</small></li>`;
        let start = 0;
        const slices = used.map(method => {
            const end = start + method.value * 100 / total;
            const slice = `${method.color} ${start}% ${end}%`;
            start = end;
            return slice;
        });
        root.querySelector("[data-payments-donut]").style.background = slices.length ? `conic-gradient(${slices.join(", ")})` : "var(--rr-line)";
        root.querySelector("[data-mixed-count]").textContent = quantity(mixed.value);
        root.querySelector("[data-mixed-amount]").innerHTML = amount({ amount: mixed.detail.amount, currency });
        root.querySelector("[data-mixed-share]").textContent = __("{0}% del total de ventas", [
            format_number(total ? mixed.detail.amount * 100 / total : 0, null, 1),
        ]);
    }

    function renderPaymentTrend(root, rows, methods) {
        const used = methods.filter(method => method.value);
        const days = [...new Set(rows.map(row => String(row.posting_date)))].sort();
        if (!days.length || !used.length) return null;
        const byDay = new Map(days.map(day => [day, {}]));
        for (const row of rows) {
            const totals = byDay.get(String(row.posting_date));
            for (const method of used) totals[method.key] = (totals[method.key] || 0) + Number(row[method.key] || 0);
        }
        return new frappe.Chart(root.querySelector("[data-payments-trend]"), {
            type: "line",
            height: 230,
            colors: used.map(method => method.color),
            data: {
                labels: days.map(day => frappe.datetime.str_to_user(day)),
                datasets: used.map(method => ({ name: method.label, values: days.map(day => byDay.get(day)[method.key] || 0) })),
            },
            axisOptions: { xAxisMode: "tick", xIsSeries: 1, numberFormatter: frappe.utils.format_chart_axis_number },
            lineOptions: { regionFill: 1, dotSize: 4 },
            tooltipOptions: { formatTooltipY: value => amount({ amount: value, currency: rows[0].currency }) },
        });
    }

    function paymentRow(row, methods) {
        const tone = row.method === "Mixto" ? "#db2777" : methods.find(method => method.label === row.method)?.color || "#64748b";
        return `
            <tr>
                <td>${escape(frappe.datetime.str_to_user(row.posting_date))} ${escape(row.posting_time || "")}</td>
                <td>${escape(row.branch || "—")}</td>
                <td>${escape(row.shift || "—")}</td>
                <th scope="row"><a href="/app/sales-invoice/${encodeURIComponent(row.invoice)}">${escape(row.invoice)}</a></th>
                <td>${escape(row.account || "—")}</td>
                <td>${escape(row.customer_name || "—")}</td>
                ${methods.map(method => `<td>${amount({ amount: row[method.key] || 0, currency: row.currency })}</td>`).join("")}
                <td><strong>${amount({ amount: row.total, currency: row.currency })}</strong></td>
                <td><span class="rr-badge is-group" style="--rr-group:${tone}">${escape(__(row.method))}</span></td>
            </tr>
        `;
    }

    function preparePaymentsPdf(rows, methods) {
        return {
            columns: [
                { fieldname: "posting_date", name: __("Fecha") },
                { fieldname: "invoice", name: __("Factura"), align: "left" },
                { fieldname: "account", name: __("Mesa / cuenta"), align: "left" },
                ...methods.filter(method => method.value).map(method => ({ fieldname: method.key, name: method.label })),
                { fieldname: "total", name: __("Total") },
                { fieldname: "method", name: __("Método"), align: "left" },
            ],
            data: rows.map((row, index) => ({
                _index: index, posting_date: escape(`${frappe.datetime.str_to_user(row.posting_date)} ${row.posting_time || ""}`),
                invoice: escape(row.invoice), account: escape(row.account || "—"), method: escape(__(row.method)),
                total: amount({ amount: row.total, currency: row.currency }),
                ...Object.fromEntries(methods.map(method => [method.key, amount({ amount: row[method.key] || 0, currency: row.currency })])),
            })),
            note: __("El vuelto se descuenta del efectivo. Mixto = factura pagada con dos o más métodos."),
            summary: [
                [__("Total recaudado"), amount({ amount: rows.reduce((sum, row) => sum + row.total, 0), currency: rows[0].currency })],
                ...methods.filter(method => method.value).map(method => [method.label, amount({ amount: method.value, currency: rows[0].currency })]),
            ],
        };
    }

    function initializeStaffSales(root) {
        let staff = [];
        const search = root.querySelector("[data-staff-search]");
        const draw = () => {
            const metric = root.querySelector('[name="rr-staff-metric"]:checked').value;
            const text = search.value.trim().toLowerCase();
            renderStaffBars(root, staff, metric);
            renderStaffRows(root, staff.filter(row => !text || row.employee_name.toLowerCase().includes(text)));
        };
        search.addEventListener("input", draw);
        root.querySelector(".rr-segmented").addEventListener("change", draw);
        const updateExport = initializeDownloads(root, {
            name: staffReportName, filename: "ventas-por-mesero-y-cajero", preparePdf: prepareStaffPdf,
        });
        initializeReport(root, staffReportName, [
            { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
            { fieldname: "role", label: __("Rol"), fieldtype: "Select", options: ["", "Mesero", "Cajero"] },
            { fieldname: "pos_opening_shift", label: __("Turno"), fieldtype: "Link", options: "POS Opening Shift" },
        ], ({ rows, summary }) => {
            staff = rows;
            renderStaffCards(root, rows, summary);
            draw();
        }, updateExport);
    }

    function renderStaffCards(root, rows, summary) {
        const entry = Object.fromEntries(summary.map(item => [item.key, item]));
        const currency = rows[0].currency;
        const roles = entry.staff.detail || {};
        renderFillCards(root, [
            ["is-navy", "register", __("Ventas totales"), amount({ amount: entry.amount.value, currency }),
                stockChange(entry.amount.value, entry.amount.previous)],
            ["is-purple", "users", __("Empleados activos"), quantity(entry.staff.value),
                escape(__("{0} meseros · {1} cajeros", [roles.Mesero || 0, roles.Cajero || 0]))],
            ["is-amber", "trophy", __("Mejor desempeño"), escape(entry.best.value),
                entry.best.detail ? escape(__("{0} en ventas", [format_currency(entry.best.detail.amount, currency)])) : ""],
            ["is-coral", "receipt", __("Ticket promedio"), entry.ticket.value == null ? "—" : amount({ amount: entry.ticket.value, currency }),
                stockChange(entry.ticket.value, entry.ticket.previous)],
        ]);
    }

    function axisScale(maximum, steps = 6) {
        // Round scale (1, 2, 2.5 or 5 x 10^n per line) so the axis reads like 0, 5,000, 10,000…
        const rough = Math.max(maximum, 1) / steps;
        const power = 10 ** Math.floor(Math.log10(rough));
        const step = [1, 2, 2.5, 5, 10].map(factor => factor * power).find(candidate => candidate >= rough);
        const top = step * Math.ceil(Math.max(maximum, 1) / step);
        return { top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step) };
    }

    function renderStaffBars(root, rows, metric) {
        const currency = rows[0]?.currency;
        const { top, ticks } = axisScale(Math.max(...rows.map(row => Number(row[metric])), 0));
        const label = value => metric === "amount" ? format_currency(value, currency, 0) : format_number(value, null, 0);
        const value = row => metric === "amount" ? amount(row) : quantity(row.order_count);
        root.querySelector("[data-staff-ticks]").innerHTML = ticks.map(tick =>
            `<span style="bottom:${tick * 100 / top}%">${escape(label(tick))}</span>`).join("");
        root.querySelector("[data-staff-grid]").innerHTML = ticks.map(tick =>
            `<span style="bottom:${tick * 100 / top}%"></span>`).join("");
        root.querySelector("[data-staff-bars]").innerHTML = rows.map(row => {
            const height = Number(row[metric]) * 100 / top;
            return `
                <li style="--rr-bar:${ROLE_COLORS[row.role]}" title="${escape(row.employee_name)}">
                    <strong style="bottom:calc(${height}% + 4px)">${value(row)}</strong>
                    <span class="rr-column-bar" style="height:${Math.max(height, 0.5)}%"></span>
                </li>
            `;
        }).join("");
        root.querySelector("[data-staff-names]").innerHTML = rows.map(row => `
            <li>${escape(row.employee_name)}<br>(${escape(__(row.role))})</li>
        `).join("");
        root.querySelector("[data-staff-legend]").innerHTML = Object.entries(ROLE_COLORS).map(([role, color]) => {
            const total = rows.filter(row => row.role === role).reduce((sum, row) => sum + row.amount, 0);
            return `<span style="--rr-dot:${color}">${escape(role === "Mesero" ? __("Meseros") : __("Cajeros"))}
                (${escape(format_currency(total, currency))})</span>`;
        }).join("");
    }

    function initials(name) {
        return String(name).split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0].toUpperCase()).join("");
    }

    function renderStaffRows(root, rows) {
        root.querySelector("[data-staff-rows]").innerHTML = rows.map(row => `
            <tr>
                <td>${row.rank <= 3 ? `<span class="rr-medal is-${row.rank}">${row.rank}</span>` : row.rank}</td>
                <th scope="row"><span class="rr-item-cell"><span class="rr-avatar" style="--rr-group:${ROLE_COLORS[row.role]}">${escape(initials(row.employee_name))}</span>
                    ${escape(row.employee_name)}</span></th>
                <td><span class="rr-badge is-group" style="--rr-group:${ROLE_COLORS[row.role]}">${escape(__(row.role))}</span></td>
                <td>${amount(row)}</td>
                <td>${quantity(row.order_count)}</td>
                <td>${ticketAverage(row)}</td>
                <td>${amount({ amount: row.tip_amount, currency: row.currency })}</td>
                <td><span class="rr-performance"><strong>${escape(format_number(row.performance, null, 1))}%</strong>
                    <span class="rr-track" aria-hidden="true"><span style="left:0;width:${row.performance}%;background:${ROLE_COLORS[row.role]}"></span></span></span></td>
            </tr>
        `).join("");
        const sum = field => rows.reduce((total, row) => total + Number(row[field]), 0);
        const currency = rows[0]?.currency;
        root.querySelector("[data-staff-totals]").innerHTML = rows.length ? `
            <tr>
                <th scope="row" colspan="3">${escape(__("Totales del período"))}</th>
                <td>${amount({ amount: sum("amount"), currency })}</td>
                <td>${quantity(sum("order_count"))}</td>
                <td>${sum("order_count") ? amount({ amount: sum("amount") / sum("order_count"), currency }) : "—"}</td>
                <td>${amount({ amount: sum("tip_amount"), currency })}</td>
                <td></td>
            </tr>` : "";
    }

    function prepareStaffPdf(rows) {
        return {
            columns: [
                { fieldname: "employee_name", name: __("Empleado") },
                { fieldname: "role", name: __("Rol"), align: "left" },
                { fieldname: "amount", name: __("Ventas") },
                { fieldname: "order_count", name: __("Órdenes") },
                { fieldname: "average_ticket", name: __("Ticket promedio") },
                { fieldname: "tip_amount", name: __("Propinas") },
                { fieldname: "performance", name: __("% Desempeño") },
            ],
            data: rows.map((row, index) => ({
                _index: index, employee_name: escape(row.employee_name), role: escape(__(row.role)), amount: amount(row),
                order_count: quantity(row.order_count), average_ticket: ticketAverage(row),
                tip_amount: amount({ amount: row.tip_amount, currency: row.currency }),
                performance: `${escape(format_number(row.performance, null, 1))}%`,
            })),
            note: __("Ventas con ISV. La venta es del mesero de la orden; sin mesero, del cajero que facturó."),
            summary: salesSummary(rows.map(row => ({ ...row, invoice_count: row.order_count }))),
        };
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
            {
                fieldname: "service_type", label: __("Modalidad"), fieldtype: "Select",
                options: ["", "Comer en el local", "Para llevar", "Entrega"],
            },
        ], ({ rows, filters }) => {
            renderSummary(root, dailySummary(rows), ["coins", "receipt", "users", "calendar", "trophy"]);
            renderDailyRows(root, rows);
            updateTrend(rows);
            renderTopDays(root, rows);
            renderWeekdays(root, rows);
            renderDayFacts(root, rows, filters);
        }, updateExport);
    }

    function bestDay(rows) {
        return rows.reduce((best, row) => (row.amount > (best?.amount ?? 0) ? row : best), null);
    }

    function longDate(value, options = { day: "numeric", month: "long" }) {
        return frappe.datetime.str_to_obj(value).toLocaleDateString(frappe.boot.lang || "es", options);
    }

    function dailySummary(rows) {
        const total = rows.reduce((sum, row) => sum + Number(row.amount), 0);
        const best = bestDay(rows);
        return [
            ...salesSummary(rows),
            [__("Promedio diario del período"), amount({ amount: rows.length ? total / rows.length : 0, currency: rows[0].currency })],
            [__("Día de mayor venta"), best ? escape(frappe.datetime.str_to_user(best.date)) : "—"],
        ];
    }

    function renderDailyRows(root, rows) {
        // Rows come one per calendar day, oldest first; the table shows the newest first.
        root.querySelector("[data-daily-rows]").innerHTML = rows.map((row, index) => {
            const previous = rows[index - 1];
            let variation = "—";
            if (previous && previous.amount > 0) {
                const change = (row.amount - previous.amount) * 100 / previous.amount;
                const tone = change >= 0 ? "is-up" : "is-down";
                variation = `<span class="rr-trend ${tone}">${change >= 0 ? "↑" : "↓"} ${escape(format_number(change, null, 2))}%</span>`;
            }
            return `
                <tr class="${row.invoice_count ? "" : "rr-empty-row"}">
                    <th scope="row">${escape(frappe.datetime.str_to_user(row.date))}</th>
                    <td>${amount(row)}</td>
                    <td>${quantity(row.invoice_count)}</td>
                    <td>${ticketAverage(row)}</td>
                    <td>${variation}</td>
                </tr>
            `;
        }).reverse().join("");
    }

    function renderTopDays(root, rows) {
        const top = rows.filter(row => row.amount > 0).sort((first, second) => second.amount - first.amount).slice(0, 5);
        const maximum = top[0]?.amount || 1;
        root.querySelector("[data-top-days]").innerHTML = top.map((row, index) => `
            <li>
                <span class="rr-rank">${index + 1}</span>
                <span class="rr-top-day"><strong>${escape(longDate(row.date))}</strong>
                    <small>${escape(row.invoice_count === 1 ? __("1 cuenta cobrada") : __("{0} cuentas cobradas", [row.invoice_count]))}</small></span>
                <span class="rr-track" aria-hidden="true"><span style="left:0;width:${row.amount * 100 / maximum}%"></span></span>
                <strong class="rr-top-amount">${amount(row)}</strong>
            </li>
        `).join("") || `<li class="rr-note">${escape(__("No hay ventas en el período."))}</li>`;
    }

    function renderWeekdays(root, rows) {
        const totals = [0, 0, 0, 0, 0, 0, 0];
        for (const row of rows) totals[(frappe.datetime.str_to_obj(row.date).getDay() + 6) % 7] += Number(row.amount);
        const maximum = Math.max(...totals);
        // 2024-01-01 was a Monday: it gives the weekday names in the user's language.
        const names = totals.map((_, index) => longDate(`2024-01-0${index + 1}`, { weekday: "long" }));
        root.querySelector("[data-weekdays]").innerHTML = totals.map((total, index) => {
            const share = maximum ? total * 100 / maximum : 0;
            return `
                <li class="${maximum && total === maximum ? "rr-best" : ""}" title="${escape(amount({ amount: total, currency: rows[0].currency }))}">
                    <strong>${maximum ? escape(format_number(share, null, 0)) + "%" : "—"}</strong>
                    <span class="rr-weekday-bar" style="height:${Math.max(share, 2)}%"></span>
                    <small>${escape(names[index].charAt(0).toUpperCase() + names[index].slice(1))}</small>
                </li>
            `;
        }).join("");
    }

    function renderDayFacts(root, rows, filters) {
        const withSales = rows.filter(row => row.invoice_count > 0).length;
        const facts = [
            ["check", __("Días con ventas"), quantity(withSales)],
            ["calendar", __("Días sin ventas"), quantity(rows.length - withSales)],
            ["calendar", __("Período del reporte"), escape(__("{0} a {1}", [
                frappe.datetime.str_to_user(filters.from_date), frappe.datetime.str_to_user(filters.to_date),
            ]))],
        ];
        root.querySelector("[data-days-facts]").innerHTML = facts.map(([iconName, label, value]) => `
            <div><span aria-hidden="true">${icon(iconName)}</span><dt>${escape(label)}</dt><dd>${value}</dd></div>
        `).join("");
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
        root.querySelector("[data-chart-type]")?.addEventListener("click", event => {
            const button = event.target.closest("[data-type]");
            if (!button) return;
            button.parentElement.querySelectorAll("[data-type]").forEach(option => {
                option.setAttribute("aria-pressed", String(option === button));
            });
            draw();
        });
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
        renderSummary(root, salesSummary(rows), ["coins", "receipt", "users"]);
        root.querySelector("tbody").innerHTML = rows.map(row => `
            <tr class="${row.invoice_count ? "" : "rr-empty-row"}">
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

    function renderSummary(root, entries, icons = []) {
        root.querySelector("[data-sales-summary]").innerHTML = entries.map(([label, value, detail], index) => `
            <div class="rr-card rr-summary-card">
                ${icons[index] ? `<span class="rr-summary-icon" aria-hidden="true">${icon(icons[index])}</span>` : ""}
                <div><dt>${escape(label)}</dt><dd>${value}${detail ? `<small>${escape(detail)}</small>` : ""}</dd></div>
            </div>
        `).join("");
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
        const table = pagedTable(root.querySelector(".rr-cash-table"), cashRow);
        const updateExport = initializeDownloads(root, {
            name: cashReportName, filename: "cuadre-de-caja-por-turno", doctype: "Restaurant Cash Count",
            preparePdf: prepareCashCountPdf, orientation: "Landscape",
        });
        initializeReport(root, cashReportName, [
            { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
            { fieldname: "cashier", label: __("Cajero"), fieldtype: "Link", options: "User" },
            {
                fieldname: "status", label: __("Resultado"), fieldtype: "Select",
                options: ["", "Con diferencia", "Cuadrado", "Sobrante", "Faltante", "Sin detalle"],
            },
        ], async ({ rows, filters }) => {
            const totals = cashResultTotals(rows);
            table.show(rows);
            renderCashComparison(root, rows, filters);
            const openShifts = await loadOpenShifts(filters);
            renderCashCards(root, rows, openShifts);
            renderCashResult(root, totals, openShifts.length);
        }, updateExport);
    }

    async function loadOpenShifts(filters) {
        try {
            const { message } = await frappe.call({
                method: "restaurant.restaurant.report.cuadre_de_caja_por_turno.cuadre_de_caja_por_turno.get_open_shifts",
                args: { filters },
            });
            return message || [];
        } catch {
            return [];
        }
    }

    function renderCashCards(root, rows, openShifts) {
        const currency = rows[0]?.currency;
        const expected = rows.reduce((total, row) => total + flt(row.expected), 0);
        const difference = rows.reduce((total, row) => total + flt(row.difference), 0);
        const differenceText = difference < 0 ? __("Faltante del período")
            : difference > 0 ? __("Sobrante del período") : __("Todo cuadró en el período");
        const cards = [
            ["is-navy", "wallet", __("Cajas abiertas"), quantity(openShifts.length), escape(__("Turnos abiertos ahora"))],
            ["is-green", "check", __("Cajas cerradas"), quantity(rows.length), escape(__("Cierres del período"))],
            ["is-blue", "coins", __("Efectivo esperado"), cashAmount(expected, currency), escape(__("Fondo + ventas + ingresos − egresos"))],
            [difference < 0 ? "is-amber" : "is-teal", "scale", __("Diferencia total"), cashAmount(difference, currency), escape(differenceText)],
        ];
        renderFillCards(root, cards);
    }

    function renderFillCards(root, cards) {
        root.querySelector("[data-fill-cards]").innerHTML = cards.map(([tone, iconName, label, value, detail]) => `
            <div class="rr-fill-card ${tone}">
                <span class="rr-fill-card-icon" aria-hidden="true">${icon(iconName)}</span>
                <div><dt>${escape(label)}</dt><dd>${value}<small>${detail}</small></dd></div>
            </div>
        `).join("");
    }

    function renderCashComparison(root, rows, filters) {
        root.querySelector("[data-cash-chart-period]").textContent = __("Cierres de caja del {0} al {1}.", [
            frappe.datetime.str_to_user(filters.from_date), frappe.datetime.str_to_user(filters.to_date),
        ]);
        const byDate = new Map();
        for (const row of [...rows].reverse()) {
            if (row.expected == null) continue;
            const date = frappe.datetime.str_to_user(String(row.posting_date).slice(0, 10));
            const total = byDate.get(date) || { expected: 0, counted: 0 };
            total.expected += flt(row.expected);
            total.counted += flt(row.counted);
            byDate.set(date, total);
        }
        const container = root.querySelector("[data-cash-comparison]");
        container.innerHTML = "";
        if (!byDate.size) {
            container.textContent = __("No hay cierres con detalle de efectivo para comparar.");
            return;
        }
        const totals = [...byDate.values()];
        new frappe.Chart(container, {
            type: "bar",
            height: 240,
            colors: ["#002456", "#2f8500"],
            data: {
                labels: [...byDate.keys()],
                datasets: [
                    { name: __("Efectivo esperado"), values: totals.map(total => total.expected) },
                    { name: __("Efectivo contado"), values: totals.map(total => total.counted) },
                ],
            },
            barOptions: { spaceRatio: 0.4 },
            valuesOverPoints: 1,
            axisOptions: { xAxisMode: "tick", numberFormatter: frappe.utils.format_chart_axis_number },
            tooltipOptions: { formatTooltipY: value => amount({ amount: value, currency: rows[0].currency }) },
        });
    }

    function renderCashResult(root, totals, openCount) {
        const closed = totals.Cuadrado + totals.Faltante + totals.Sobrante + totals["Sin detalle"];
        const parts = [
            ["is-green", __("Cierres cuadrados"), totals.Cuadrado, "#2f8500"],
            ["is-red", __("Con faltante"), totals.Faltante, "#dc2626"],
            ["is-blue", __("Con sobrante"), totals.Sobrante, "#2b7de9"],
            ["is-grey", __("Sin detalle de efectivo"), totals["Sin detalle"], "#94a3b8"],
        ].filter(([, , count], index) => index < 3 || count);
        root.querySelector("[data-cash-donut-total]").textContent = quantity(closed);
        root.querySelector("[data-cash-legend]").innerHTML = parts.map(([tone, label, count]) => `
            <li class="${tone}"><span>${escape(label)}</span><strong>${quantity(count)}</strong>
                <small>${closed ? escape(format_number(count * 100 / closed, null, 1)) + "%" : "—"}</small></li>
        `).join("") + `
            <li class="is-navy"><span>${escape(__("Cajas abiertas"))}</span><strong>${quantity(openCount)}</strong><small>—</small></li>
        `;
        // Ring drawn with a conic gradient: each result takes its share of the closed shifts.
        let start = 0;
        const slices = parts.filter(([, , count]) => count).map(([, , count, color]) => {
            const end = start + count * 100 / closed;
            const slice = `${color} ${start}% ${end}%`;
            start = end;
            return slice;
        });
        root.querySelector("[data-cash-donut]").style.background = slices.length
            ? `conic-gradient(${slices.join(", ")})` : "var(--rr-line)";
    }

    function pagedTable(section, renderRow) {
        const body = section.querySelector("[data-paged-rows]");
        const sizeSelect = section.querySelector("[data-page-size]");
        const pages = section.querySelector("[data-pages]");
        let rows = [];
        let page = 0;

        function pageButtons(pageCount) {
            // First, last and the pages around the current one; gaps become "…".
            const shown = [...new Set([0, page - 1, page, page + 1, pageCount - 1])]
                .filter(index => index >= 0 && index < pageCount).sort((first, second) => first - second);
            const buttons = [`<button type="button" data-page="${page - 1}" ${page ? "" : "disabled"}
                aria-label="${escape(__("Página anterior"))}">‹</button>`];
            shown.forEach((index, position) => {
                if (position && index - shown[position - 1] > 1) buttons.push('<span aria-hidden="true">…</span>');
                buttons.push(`<button type="button" data-page="${index}" class="${index === page ? "rr-current" : ""}"
                    ${index === page ? 'aria-current="page"' : ""}>${index + 1}</button>`);
            });
            buttons.push(`<button type="button" data-page="${page + 1}" ${page < pageCount - 1 ? "" : "disabled"}
                aria-label="${escape(__("Página siguiente"))}">›</button>`);
            return buttons.join("");
        }

        function draw() {
            const size = cint(sizeSelect.value);
            const pageCount = Math.max(1, Math.ceil(rows.length / size));
            page = Math.min(Math.max(page, 0), pageCount - 1);
            const visible = rows.slice(page * size, (page + 1) * size);
            body.innerHTML = visible.map((row, index) => renderRow(row, page * size + index)).join("");
            section.querySelector("[data-page-range]").textContent = __("Mostrando {0} a {1} de {2} registros", [
                rows.length ? page * size + 1 : 0, page * size + visible.length, rows.length,
            ]);
            pages.innerHTML = pageButtons(pageCount);
        }

        sizeSelect.addEventListener("change", () => { page = 0; draw(); });
        pages.addEventListener("click", event => {
            const button = event.target.closest("[data-page]");
            if (!button || button.disabled) return;
            page = cint(button.dataset.page);
            draw();
        });
        return { show(newRows) { rows = newRows; page = 0; draw(); } };
    }

    function cashRow(row) {
        const differenceClass = flt(row.difference) < 0 ? "rr-negative-amount" : flt(row.difference) > 0 ? "rr-positive-amount" : "";
        return `
            <tr>
                <th scope="row">${cashDate(row)}</th>
                <td>${escape(row.branch || "—")}</td>
                <td>${escape(row.shift)}<small>${escape(cashShiftStart(row))}</small></td>
                <td>${escape(row.cashier_name || "—")}</td>
                <td>${cashAmount(row.opening, row.currency)}</td>
                <td>${cashAmount(row.sales, row.currency)}</td>
                <td>${cashAmount(row.income, row.currency)}</td>
                <td>${cashAmount(row.expense, row.currency)}</td>
                <td>${cashAmount(row.expected, row.currency)}</td>
                <td>${cashAmount(row.counted, row.currency)}</td>
                <td class="${differenceClass}">${cashAmount(row.difference, row.currency)}</td>
                <td><span class="rr-badge ${cashBadge(row.status)}">${escape(cashStatusLabel(row.status))}</span></td>
                <td><a class="rr-row-link" href="/app/restaurant-cash-count/${encodeURIComponent(row.cash_count)}"
                    title="${escape(__("Abrir arqueo {0}", [row.cash_count]))}">${icon("file")}</a></td>
            </tr>
        `;
    }

    function cashShiftStart(row) {
        return row.shift_start ? __("Apertura {0}", [frappe.datetime.str_to_user(row.shift_start)]) : "";
    }

    function cashStatusLabel(status) {
        return { Cuadrado: __("Cuadra"), Faltante: __("Faltante"), Sobrante: __("Sobrante") }[status] || __("Sin detalle");
    }

    function cashBadge(status) {
        return { Cuadrado: "is-green", Faltante: "is-red", Sobrante: "is-blue" }[status] || "is-grey";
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
            [__("Diferencia total"), cashAmount(rows.reduce((total, row) => total + flt(row.difference), 0), rows[0]?.currency)],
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
        let orderDetails = [];
        const updateExport = initializeDownloads(root, {
            name: kitchenReportName, filename: "tiempos-de-cocina", doctype: "Restaurant Preparation Measurement",
            preparePdf: rows => prepareKitchenPdf(rows, orderDetails),
        });
        initializeReport(root, kitchenReportName, [
            { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
            { fieldname: "preparation_display", label: __("Pantalla"), fieldtype: "Link", options: "Restaurant Preparation Display" },
        ], async ({ rows, filters }) => {
            renderSummary(root, kitchenSummary(rows), ["receipt", "timer", "clock"]);
            root.querySelector(".rr-kitchen-table tbody").innerHTML = rows.map(row => `
                <tr>
                    <th scope="row">${escape(row.screen)}<small>${escape(row.branch || "")}</small></th>
                    <td>${quantity(row.completed_count)}</td>
                    <td>${minutes(row.average_minutes)}</td>
                    <td>${minutes(row.maximum_minutes)}</td>
                </tr>
            `).join("");
            renderBars(root.querySelector("[data-kitchen-chart]"), kitchenPoints(rows));
            orderDetails = await loadKitchenOrders(root, filters);
        }, updateExport);
    }

    async function loadKitchenOrders(root, filters) {
        const body = root.querySelector("[data-kitchen-orders]");
        body.innerHTML = `<tr><td colspan="5">${escape(__("Cargando pedidos…"))}</td></tr>`;
        try {
            const { message } = await frappe.call({
                method: "restaurant.restaurant.report.tiempos_de_cocina.tiempos_de_cocina.get_order_details",
                args: { filters },
            });
            body.innerHTML = message.map(row => `
                <tr>
                    <th scope="row">${escape(row.restaurant_order)}<small>${escape(kitchenOrderContext(row))}</small></th>
                    <td>${row.items.map(escape).join("<br>")}</td>
                    <td>${escape(frappe.datetime.str_to_user(row.started_at))}</td>
                    <td>${escape(frappe.datetime.str_to_user(row.completed_at))}</td>
                    <td>${minutes(row.minutes)}</td>
                </tr>
            `).join("");
            return message;
        } catch {
            body.innerHTML = `<tr><td colspan="5">${escape(__("No se pudo cargar el detalle por pedido."))}</td></tr>`;
            return [];
        }
    }

    function kitchenOrderContext(row) {
        return [row.service_type, row.table_label, row.waiter_name, row.screen].filter(Boolean).join(" · ");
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
        let items = [];
        let colors = new Map();
        let currency;
        const table = pagedTable(root.querySelector(".rr-stock-table"), (item, index) => stockRow(item, index, colors, currency));
        const search = root.querySelector("[data-stock-search]");
        const lowStock = root.querySelector("[data-low-stock]");
        const showItems = () => {
            const text = search.value.trim().toLowerCase();
            table.show(items.filter(item => (!lowStock.checked || item.status === "Bajo stock")
                && (!text || `${item.item_name} ${item.item_code} ${item.item_group}`.toLowerCase().includes(text))));
        };
        search.addEventListener("input", showItems);
        lowStock.addEventListener("change", showItems);
        const updateExport = initializeDownloads(root, {
            name: stockReportName, filename: stockReportSlug, doctype: stockLedgerDoctype,
            preparePdf: prepareStockPdf, orientation: "Landscape",
        });
        initializeReport(root, stockReportName, [
            { fieldname: "branch", label: __("Sucursal"), fieldtype: "Link", options: "Branch" },
            { fieldname: "warehouse", label: __("Almacén"), fieldtype: "Link", options: "Warehouse",
                get_query: () => ({ filters: { company: root.querySelector("[data-filter=company] input").value, is_group: 0 } }) },
            { fieldname: "item_group", label: __("Categoría"), fieldtype: "Link", options: "Item Group" },
        ], async ({ filters }) => {
            const overview = await loadInventory(filters);
            if (!overview) return;
            // Most consumed first, like the category charts.
            items = overview.items.sort((first, second) => second.consumed_amount - first.consumed_amount
                || first.item_name.localeCompare(second.item_name));
            currency = overview.currency;
            const groups = stockGroups(items);
            colors = categoryColors(items, groups);
            renderStockCards(root, overview, items);
            renderStockGroups(root, groups, overview.currency);
            showItems();
        }, updateExport);
    }

    async function loadInventory(filters) {
        try {
            const { message } = await frappe.call({
                method: "restaurant.restaurant.report.consumo_de_insumos.consumo_de_insumos.get_inventory_overview",
                args: { filters },
            });
            return message;
        } catch {
            return null;
        }
    }

    function stockChange(current, previous) {
        if (!previous) return escape(__("Sin datos del período anterior"));
        const change = (current - previous) * 100 / Math.abs(previous);
        return `<span class="rr-change">${change >= 0 ? "↑" : "↓"} ${escape(format_number(change, null, 1))}%</span> ${escape(__("vs. período anterior"))}`;
    }

    function renderStockCards(root, overview, items) {
        const currency = overview.currency;
        const low = items.filter(item => item.status === "Bajo stock").length;
        const withoutMinimum = items.filter(item => item.minimum_qty == null).length;
        renderFillCards(root, [
            ["is-blue", "box", __("Valor de inventario (costo)"), amount({ amount: overview.inventory_value, currency }),
                stockChange(overview.inventory_value, overview.previous_inventory_value)],
            ["is-purple", "utensils", __("Insumos consumidos"), amount({ amount: overview.consumed_amount, currency }),
                stockChange(overview.consumed_amount, overview.previous_consumed_amount)],
            ["is-amber", "info", __("Insumos bajo stock"), quantity(low),
                escape(low ? __("Reabastecimiento sugerido") : __("Ninguno por debajo del nivel mínimo"))],
            ["is-pink", "layers", __("Insumos sin nivel mínimo"), quantity(withoutMinimum),
                escape(__("Configúralo en Artículo → Reabastecimiento"))],
        ]);
    }

    function stockGroups(items) {
        const groups = new Map();
        for (const item of items) groups.set(item.item_group, (groups.get(item.item_group) || 0) + Number(item.consumed_amount));
        return [...groups].filter(([, total]) => total > 0).sort((first, second) => second[1] - first[1])
            .map(([name, total], index) => ({ name, total, color: CATEGORY_COLORS[index % CATEGORY_COLORS.length] }));
    }

    function renderStockGroups(root, groups, currency) {
        const total = groups.reduce((sum, group) => sum + group.total, 0);
        const maximum = groups[0]?.total || 1;
        root.querySelector("[data-stock-groups]").innerHTML = groups.map(group => `
            <li style="--rr-bar:${group.color}">
                <strong>${amount({ amount: group.total, currency })}</strong>
                <span class="rr-column-bar" style="height:${Math.max(group.total * 100 / maximum, 3)}%"></span>
                <small>${escape(group.name)}</small>
            </li>
        `).join("") || `<li class="rr-note">${escape(__("No hubo consumo de insumos en el período."))}</li>`;
        root.querySelector("[data-stock-share-note]").textContent = __("Distribución del costo consumido ({0}).", [
            format_currency(total, currency),
        ]);
        root.querySelector("[data-stock-donut-total]").textContent = format_currency(total, currency);
        root.querySelector("[data-stock-legend]").innerHTML = groups.map(group => `
            <li style="--rr-dot:${group.color}"><span>${escape(group.name)}</span>
                <small>${escape(format_number(group.total * 100 / total, null, 1))}%</small>
                <strong>${amount({ amount: group.total, currency })}</strong></li>
        `).join("");
        let start = 0;
        const slices = groups.map(group => {
            const end = start + group.total * 100 / total;
            const slice = `${group.color} ${start}% ${end}%`;
            start = end;
            return slice;
        });
        root.querySelector("[data-stock-donut]").style.background = slices.length
            ? `conic-gradient(${slices.join(", ")})` : "var(--rr-line)";
    }

    function categoryColors(items, groups) {
        // Categories with consumption keep their chart color; the rest take the next colors.
        const colors = new Map(groups.map(group => [group.name, group.color]));
        for (const item of items) {
            if (!colors.has(item.item_group)) colors.set(item.item_group, CATEGORY_COLORS[colors.size % CATEGORY_COLORS.length]);
        }
        return colors;
    }

    function stockRow(item, index, colors, currency) {
        const unit = escape(__(item.stock_uom || ""));
        const image = item.image
            ? `<img src="${escape(encodeURI(item.image))}" alt="" loading="lazy">` : icon("package");
        const badges = { "En stock": "is-blue", "Bajo stock": "is-amber", "Sin existencia": "is-red", "Sin nivel mínimo": "is-grey" };
        return `
            <tr>
                <td>${index + 1}</td>
                <th scope="row"><span class="rr-item-cell"><span class="rr-thumb" aria-hidden="true">${image}</span>
                    <a href="/app/item/${encodeURIComponent(item.item_code)}">${escape(item.item_name)}</a></span></th>
                <td><span class="rr-badge is-group" style="--rr-group:${colors.get(item.item_group)}">${escape(item.item_group)}</span></td>
                <td>${unit}</td>
                <td>${quantity(item.actual_qty)}</td>
                <td>${item.minimum_qty == null ? "—" : quantity(item.minimum_qty)}</td>
                <td>${quantity(item.consumed_qty)}</td>
                <td>${amount({ amount: item.stock_value, currency })}
                    ${item.unit_cost == null ? "" : `<small>${escape(__("{0} por unidad", [format_currency(item.unit_cost, currency)]))}</small>`}</td>
                <td><span class="rr-badge ${badges[item.status] || "is-grey"}">${escape(__(item.status))}</span></td>
            </tr>
        `;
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
        ].map(df => ({ placeholder: optionalFilterPlaceholders[df.fieldname], ...df }));
        const controls = fields.map(df => {
            const parent = form.querySelector(`[data-filter="${df.fieldname}"]`);
            const control = frappe.ui.form.make_control({ df, parent, render_input: true });
            const id = `rr-${root.dataset.reportView}-${df.fieldname}`;
            control.$input.attr("id", id);
            parent.querySelector("label").htmlFor = id;
            const filterIcon = filterIcons[df.fieldname];
            if (filterIcon) {
                parent.classList.add("rr-has-icon");
                control.$input.before(`<span class="rr-filter-icon" aria-hidden="true">${icon(filterIcon)}</span>`);
            }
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
                // report_summary: optional native summary some reports return (e.g. period comparison).
                const report = { filters, rows, summary: response.message.report_summary || [] };
                // Some views (e.g. inventory) still have content when the report itself has no rows.
                if (rows.length || root.dataset.alwaysRender) {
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
        const method = isPdf ? "frappe.utils.print_format.report_to_pdf" : "restaurant.restaurant.report.excel_export.export_report";
        const params = isPdf
            ? { html: reportPrintHtml(name, filters, preparePdf(rows, filters), await companyBranding(filters.company)), orientation }
            : { report_name: name, filters: JSON.stringify(filters) };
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
            summary: productTotals(rows),
        };
    }

    function productTotals(rows) {
        // Quantities in different UOMs (e.g. pieces and kilograms) are never added together.
        const soldByUom = new Map();
        let total = 0;
        for (const row of rows) {
            total += Number(row.amount);
            soldByUom.set(row.stock_uom, (soldByUom.get(row.stock_uom) || 0) + Number(row.quantity));
        }
        const soldText = soldByUom.size === 1
            ? quantity([...soldByUom.values()][0])
            : [...soldByUom].map(([uom, sold]) => `${quantity(sold)} <small>${escape(__(uom))}</small>`).join("<br>");
        return [
            [__("Productos"), quantity(rows.length)],
            [__("Unidades vendidas"), soldText],
            [__("Total vendido sin ISV"), amount({ amount: total, currency: rows[0].currency })],
        ];
    }

    function itemThumbnail(itemCode) {
        return `<span class="rr-thumb" data-item-code="${escape(itemCode)}" aria-hidden="true">${icon("utensils")}</span>`;
    }

    async function showItemImages(root) {
        const thumbnails = [...root.querySelectorAll(".rr-thumb[data-item-code]")];
        const missing = [...new Set(thumbnails.map(element => element.dataset.itemCode))]
            .filter(code => !itemImages.has(code));
        if (missing.length) {
            try {
                const items = await frappe.db.get_list("Item", {
                    fields: ["name", "image"], filters: [["name", "in", missing]], limit: missing.length,
                });
                missing.forEach(code => itemImages.set(code, ""));
                items.forEach(item => itemImages.set(item.name, item.image || ""));
            } catch {
                return; // Without Item read access the generic icon stays in place.
            }
        }
        for (const element of thumbnails) {
            const image = itemImages.get(element.dataset.itemCode);
            if (image) element.innerHTML = `<img src="${escape(encodeURI(image))}" alt="" loading="lazy">`;
        }
    }

    function prepareDetailedPdf(rows) {
        const withCost = rows.filter(row => row.cost != null);
        const revenue = withCost.reduce((total, row) => total + row.amount, 0);
        const cost = withCost.reduce((total, row) => total + row.cost, 0);
        return {
            columns: [
                { fieldname: "item_name", name: __("Producto") },
                { fieldname: "item_group", name: __("Categoría"), align: "left" },
                { fieldname: "quantity", name: __("Unidades") },
                { fieldname: "amount", name: __("Ingresos") },
                { fieldname: "cost", name: __("Costo") },
                { fieldname: "margin", name: __("Margen") },
                { fieldname: "trend", name: __("Tendencia") },
            ],
            data: rows.map((row, index) => ({
                _index: index, item_name: escape(row.item_name), item_group: escape(row.item_group || "—"),
                quantity: quantity(row.quantity), amount: amount(row),
                cost: row.cost == null ? escape(__("Sin costo")) : amount({ amount: row.cost, currency: row.currency }),
                margin: row.margin == null ? "—" : `${escape(format_number(row.margin, null, 1))}%`,
                trend: row.trend == null ? escape(__("Nuevo")) : `${escape(format_number(row.trend, null, 1))}%`,
            })),
            note: __("Ingresos sin ISV. Costo del inventario o de la receta del platillo; el margen promedio solo incluye productos con costo."),
            summary: [
                [__("Unidades vendidas"), quantity(rows.reduce((total, row) => total + row.quantity, 0))],
                [__("Ingresos (ventas)"), amount({ amount: rows.reduce((total, row) => total + row.amount, 0), currency: rows[0].currency })],
                [__("Margen promedio"), revenue ? `${escape(format_number((revenue - cost) * 100 / revenue, null, 1))}%` : "—"],
            ],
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
                { fieldname: "operation", name: __("Operación"), align: "left" },
                { fieldname: "invoice", name: __("Documento"), align: "left" },
                { fieldname: "branch", name: __("Sucursal"), align: "left" },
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
                [label, `${value}<br><small>${escape(detail)}</small>`]),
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
            summary: salesSummary(rows),
        };
    }

    function prepareCashCountPdf(rows) {
        const totals = cashResultTotals(rows);
        return {
            columns: [
                { fieldname: "posting_date", name: __("Cierre y turno") },
                { fieldname: "branch", name: __("Sucursal"), align: "left" },
                { fieldname: "cashier_name", name: __("Cajero"), align: "left" },
                { fieldname: "opening", name: __("Fondo inicial") },
                { fieldname: "sales", name: __("Ventas") },
                { fieldname: "income", name: __("Ingresos") },
                { fieldname: "expense", name: __("Egresos") },
                { fieldname: "expected", name: __("Efectivo esperado") },
                { fieldname: "counted", name: __("Efectivo contado") },
                { fieldname: "status", name: __("Resultado") },
            ],
            data: rows.map((row, index) => ({
                _index: index, posting_date: `${cashDate(row)}<br><small>${escape(row.shift)}</small>`,
                branch: escape(row.branch || "—"), cashier_name: escape(row.cashier_name || "—"),
                opening: cashAmount(row.opening, row.currency), sales: cashAmount(row.sales, row.currency),
                income: cashAmount(row.income, row.currency), expense: cashAmount(row.expense, row.currency),
                expected: cashAmount(row.expected, row.currency), counted: cashAmount(row.counted, row.currency),
                status: cashResult(row),
            })),
            note: __("Incluye los turnos con arqueo y cierre confirmados. Ventas, ingresos y egresos son solo en efectivo."),
            summary: cashSummary(rows, totals),
            charts: printBars(__("Resultado de los turnos"), cashResultPoints(totals)),
        };
    }

    function prepareKitchenPdf(rows, orders) {
        const orderRows = orders.map((row, index) => `
            <tr><td class="rp-index">${index + 1}</td>
                <td class="rp-left">${escape(row.restaurant_order)}<br><small>${escape(kitchenOrderContext(row))}</small></td>
                <td class="rp-left">${row.items.map(escape).join("<br>")}</td>
                <td class="rp-right">${escape(frappe.datetime.str_to_user(row.started_at))}</td>
                <td class="rp-right">${minutes(row.minutes)}</td></tr>
        `).join("");
        const orderTable = orders.length ? `
            <div class="rp-section"><h3>${escape(__("Detalle por pedido"))}</h3>
                <table class="rp-data">
                    <thead><tr><th class="rp-left">#</th><th class="rp-left">${escape(__("Pedido"))}</th>
                        <th class="rp-left">${escape(__("Productos del pedido"))}</th>
                        <th class="rp-right">${escape(__("Enviado a cocina"))}</th><th class="rp-right">${escape(__("Minutos"))}</th></tr></thead>
                    <tbody>${orderRows}</tbody>
                </table>
            </div>` : "";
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
            summary: kitchenSummary(rows),
            charts: printBars(__("Tiempo promedio por pantalla"), kitchenPoints(rows)) + orderTable,
            screen: rows[0].screen,
        };
    }

    function prepareStockPdf(rows) {
        return {
            columns: [
                { fieldname: "item", name: __("Insumo y almacén") },
                { fieldname: "stock_uom", name: __("Unidad"), align: "left" },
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
            summary: stockSummary(rows),
            charts: printBars(__("Costo neto por insumo"), stockPoints(rows)),
        };
    }

    function printBars(title, points) {
        const values = points.map(point => point.value);
        const min = Math.min(0, ...values);
        const max = Math.max(0, ...values);
        const scale = 100 / (max - min || 1);
        const rows = points.map(point => `
            <tr>
                <td class="rp-bar-label">${escape(point.label)}</td>
                <td class="rp-bar-cell">
                    <div class="rp-bar-track"><div class="${point.value < 0 ? "rp-bar-negative" : ""}"
                        style="margin-left:${(Math.min(0, point.value) - min) * scale}%;width:${Math.abs(point.value) * scale}%"></div></div>
                </td>
                <td class="rp-bar-value">${point.text}</td>
            </tr>
        `).join("");
        return `<div class="rp-section"><h3>${escape(title)}</h3><table class="rp-bars">${rows}</table></div>`;
    }

    async function companyBranding(company) {
        if (!companyBrandings.has(company)) {
            let branding = {};
            try {
                const { message } = await frappe.db.get_value("Company", company, ["company_logo", "default_letter_head"]);
                branding = {
                    letterHead: frappe.boot.letter_heads?.[message?.default_letter_head]?.header || "",
                    logo: message?.company_logo || "",
                };
            } catch {
                // Without access to the company the PDF shows only its name.
            }
            companyBrandings.set(company, branding);
        }
        return companyBrandings.get(company);
    }

    function appliedFilters(filters, screen) {
        const orderLabels = { quantity: __("Unidades vendidas"), amount: __("Total vendido sin ISV") };
        return [
            [__("Sucursal"), filters.branch],
            [__("Grupo de productos"), filters.item_group],
            [__("Almacén"), filters.warehouse],
            [__("Producto"), filters.item_code],
            [__("Estado"), filters.status],
            [__("Operación"), invoiceOperations.find(operation => operation.value === filters.operation)?.label],
            [__("Pantalla"), filters.preparation_display && screen],
            [__("Ordenado por"), orderLabels[filters.order_by]],
        ].filter(([, value]) => value);
    }

    function reportPrintHtml(name, filters, { columns, data, note, summary = [], charts = "", screen }, branding = {}) {
        const title = __(name);
        const period = __("{0} a {1}", [frappe.datetime.str_to_user(filters.from_date), frappe.datetime.str_to_user(filters.to_date)]);
        const logo = branding.logo
            ? `<img class="rp-logo" src="${escape(encodeURI(branding.logo))}" alt="Logo de la empresa">`
            : `<div class="rp-company-name">${escape(filters.company)}</div>`;
        const header = branding.letterHead
            ? `<div class="rp-letter-head">${branding.letterHead}</div>`
            : `<td class="rp-brand">${logo}</td>`;
        const filterCells = appliedFilters(filters, screen).map(([label, value]) =>
            `<td><span>${escape(label)}</span>${escape(value)}</td>`).join("");
        // wkhtmltopdf ignores negative margins, so spacer cells separate the summary boxes.
        const summaryCells = summary.map(([label, value]) =>
            `<td class="rp-box"><div class="rp-box-label">${escape(label)}</div><div class="rp-box-value">${value}</div></td>`)
            .join('<td class="rp-gap"></td>');
        const meta = branding.logo || branding.letterHead ? `${filters.company} · ${period}` : period;
        const align = (column, index) => column.align || (index ? "right" : "left");
        const head = columns.map((column, index) => `<th class="rp-${align(column, index)}">${escape(column.name)}</th>`).join("");
        const body = data.map(row => `<tr><td class="rp-index">${row._index + 1}</td>${columns.map((column, index) =>
            `<td class="rp-${align(column, index)}">${row[column.fieldname] ?? ""}</td>`).join("")}</tr>`).join("");
        const generated = __("Generado el {0} por {1} · LEAF ERP", [
            frappe.datetime.str_to_user(frappe.datetime.now_datetime()), frappe.session.user_fullname,
        ]);
        return `<!doctype html>
            <html lang="${escape(frappe.boot.lang)}">
            <head><meta charset="utf-8"><title>${escape(title)}</title>
                <style>
                    .print-format { page-size: Letter; margin-top: 12mm; margin-bottom: 22mm; margin-left: 12mm; margin-right: 12mm; }
                    body { color: #1f2933; font-family: "Inter", "Helvetica Neue", Arial, sans-serif; font-size: 9.5pt; margin: 0; }
                    table { width: 100%; border-collapse: collapse; }
                    h3 { margin: 0 0 6px; color: #1d5207; font-size: 11pt; }
                    small { color: #6b7280; font-size: 7.5pt; font-weight: 400; }
                    .rp-letter-head { margin-bottom: 10px; }
                    .rp-header { border-bottom: 3px solid #2f8500; margin-bottom: 12px; }
                    .rp-header td { padding: 0 0 10px; vertical-align: middle; }
                    .rp-brand { width: 45%; }
                    .rp-logo { max-height: 64px; max-width: 220px; }
                    .rp-company-name { color: #002456; font-size: 15pt; font-weight: 700; }
                    .rp-title { padding-right: 3px !important; text-align: right; }
                    .rp-kicker { color: #2f8500; font-size: 7.5pt; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; }
                    .rp-title h1 { margin: 2px 0 4px; color: #002456; font-size: 19pt; }
                    .rp-meta { color: #4b5563; }
                    .rp-filters { margin-bottom: 12px; background: #f3f8ef; border: 1px solid #d6e8c9; }
                    .rp-filters td { padding: 6px 10px; font-weight: 600; }
                    .rp-filters span { display: block; color: #6b7280; font-size: 7.5pt; font-weight: 400; }
                    .rp-summary { margin-bottom: 10px; }
                    .rp-gap { width: 8px; }
                    .rp-box { padding: 8px 12px; border: 1px solid #d6e8c9; border-left: 4px solid #2f8500; border-radius: 4px; vertical-align: top; }
                    .rp-box-label { color: #6b7280; font-size: 7.5pt; text-transform: uppercase; letter-spacing: .5px; }
                    .rp-box-value { margin-top: 3px; color: #002456; font-size: 13pt; font-weight: 700; }
                    .rp-data thead { display: table-header-group; }
                    .rp-data th { padding: 7px 8px; background: #1d5207; color: #fff; font-size: 8.5pt; }
                    .rp-data td { padding: 6px 8px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
                    .rp-data tbody tr:nth-child(even) td { background: #f7f9f6; }
                    .rp-data tr { page-break-inside: avoid; }
                    .rp-index { width: 24px; color: #9ca3af; }
                    .rp-left { text-align: left; }
                    .rp-right { text-align: right; white-space: nowrap; }
                    .rp-section { margin-top: 16px; page-break-inside: avoid; }
                    .rp-bars td { padding: 3px 0; }
                    .rp-bar-label { width: 35%; padding-right: 8px !important; }
                    .rp-bar-value { width: 18%; text-align: right; font-weight: 700; white-space: nowrap; }
                    .rp-bar-track { height: 8px; background: #eef2ec; border-radius: 4px; }
                    .rp-bar-track div { height: 8px; background: #2f8500; border-radius: 4px; }
                    .rp-bar-track .rp-bar-negative { background: #b45309; }
                    .rp-note { margin-bottom: 12px; padding: 6px 10px; border-left: 3px solid #2f8500; background: #f9fafb; color: #4b5563; font-size: 8.5pt; }
                </style>
            </head>
            <body>
                <div id="footer-html">
                    <table class="letter-head-footer" style="width:100%;border-top:1px solid #d1d5db;font-size:7.5pt;color:#6b7280;font-family:Arial,sans-serif">
                        <tr>
                            <td style="padding-top:4px">${escape(generated)}</td>
                            <td style="padding-top:4px;text-align:right">${escape(__("Página"))} <span class="page"></span> ${escape(__("de"))} <span class="topage"></span></td>
                        </tr>
                    </table>
                </div>
                ${branding.letterHead ? header : ""}
                <table class="rp-header"><tr>
                    ${branding.letterHead ? "" : header}
                    <td class="rp-title">
                        <div class="rp-kicker">${escape(__("Reporte del Restaurante"))}</div>
                        <h1>${escape(title)}</h1>
                        <div class="rp-meta">${escape(meta)}</div>
                    </td>
                </tr></table>
                ${filterCells ? `<table class="rp-filters"><tr>${filterCells}</tr></table>` : ""}
                ${summaryCells ? `<table class="rp-summary"><tr>${summaryCells}</tr></table>` : ""}
                ${note ? `<div class="rp-note">${escape(note)}</div>` : ""}
                <table class="rp-data">
                    <thead><tr><th class="rp-left">#</th>${head}</tr></thead>
                    <tbody>${body}</tbody>
                </table>
                ${charts}
            </body>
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
            <div class="rr-least-item">
                ${itemThumbnail(product.item_code)}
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
        const [products, units, total] = productTotals(rows);
        root.querySelector("[data-total-label]").textContent = __("Total · {0} productos", [products[1]]);
        root.querySelector("[data-total-quantity]").innerHTML = units[1];
        root.querySelector("[data-total-amount]").innerHTML = total[1];

        root.querySelector("[data-chart-metric]").textContent = metric === "amount"
            ? __("Por total vendido sin ISV") : __("Por unidades vendidas");
        renderBars(root.querySelector("[data-chart]"), rows.slice(0, 5).map(row => ({
            label: row.item_name,
            value: Number(row[metric]),
            text: metric === "amount" ? amount(row) : quantity(row.quantity),
            itemCode: row.item_code,
        })));
    }

    function renderSalesTrend(root, rows, group) {
        const metric = root.querySelector(".rr-metrics input:checked").value;
        const isAmount = metric !== "invoice_count";
        const isDaily = group === "date";
        const type = root.querySelector('[data-chart-type] [aria-pressed="true"]')?.dataset.type || "line";
        const values = rows.map(row => Number(row[metric] ?? 0));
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
        const peak = root.querySelector("[data-sales-peak]");
        if (peak) peak.textContent = peakText;
        const names = {
            amount: __("Total cobrado con ISV"), invoice_count: __("Cuentas cobradas"), average_ticket: __("Promedio por cuenta"),
        };
        const data = { labels, datasets: [{ name: names[metric], values }] };
        const chart = new frappe.Chart(root.querySelector("[data-sales-line]"), {
            type,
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
        container.innerHTML = points.map(({ label, value, text, itemCode }) => {
            const offset = (Math.min(0, value) - min) * scale;
            const width = Math.abs(value) * scale;
            return `
                <li class="${itemCode ? "rr-with-thumb" : ""}">
                    ${itemCode ? itemThumbnail(itemCode) : ""}
                    <div class="rr-bar">
                        <div class="rr-chart-label">
                            <span>${escape(label)}</span>
                            <strong>${text}</strong>
                        </div>
                        <div class="rr-track" style="--rr-zero:${zero}%" aria-hidden="true">
                            <span class="${value < 0 ? "rr-negative" : ""}" style="left:${offset}%;width:${width}%"></span>
                        </div>
                    </div>
                </li>
            `;
        }).join("");
    }
})();
