/* Restaurant POS, part of restaurant_pos.bundle.js: sending to the kitchen and printing commands. */
globalThis.LeafPosParts.push((Base) => class extends Base {

    async sendToKdsOnly() {
        if (this.kdsSendBusy) return;
        if (!this.currentOrder.items.length) {
            frappe.msgprint("Agrega platillos o bebidas antes de enviar al Monitor de Cocina (KDS).");
            return;
        }
        this.kdsSendBusy = true;
        try {
            const saved = await this.persistCurrentOrderSilently();
            if (!saved) return;

            const hasPending = (this.currentOrder.items || []).some(row => (row.kds_status || "Pendiente") === "Pendiente");
            if (!hasPending && this.requiresSupervisorAuth()) {
                // Nothing pending means a reprint, which the server only accepts with supervisor approval.
                const auth = await this.requestSupervisorAuthModal(
                    "Reimprimir comandas",
                    "restaurant.pos.authorize_reprint_command",
                    { order_name: this.currentOrder.name }
                );
                if (!auth) return;
            }
            const res = await frappe.call({
                method: "restaurant.pos.send_order_to_kitchen",
                args: {
                    order_name: this.currentOrder.name,
                    station: "ALL",
                    include_sent: hasPending ? 0 : 1,
                },
                freeze: true,
                freeze_message: "Enviando orden al Monitor de Cocina (KDS)...",
            });
            const sentOrder = res.message.order;
            if (res.message.areas) {
                this.bootstrap.areas = res.message.areas;
            }
            this.upsertOrderInBootstrap(sentOrder);
            this.resetCajaForNextOrder();
            frappe.show_alert({
                message: `Orden "${this.escape(sentOrder.order_name)}" enviada al Monitor de Cocina (KDS). Punto de venta listo para nuevo pedido.`,
                indicator: "green",
            });
        } finally {
            this.kdsSendBusy = false;
        }
    }

    async openCommandModal() {
        if (!this.currentOrder.items.length) {
            frappe.msgprint("Agrega platillos antes de comandar.");
            return;
        }
        if (!(await this.persistCurrentOrderSilently())) return;

        const pendingByStation = {};
        let pendingTotal = 0;
        (this.currentOrder.items || []).forEach(row => {
            if ((row.kds_status || "Pendiente") !== "Pendiente") return;
            pendingTotal += 1;
            String(row.command_station || "Cocina General").split(",").map(s => s.trim()).filter(Boolean)
                .forEach(st => { pendingByStation[st] = (pendingByStation[st] || 0) + 1; });
        });
        // Only the stations of the order's branch; an order without branch is routed against every branch.
        const branch = this.currentOrder.branch || "";
        const branchStations = (this.bootstrap?.command_stations || [])
            .filter(st => !branch || st.branch === branch).map(st => st.name);
        const stations = [...new Set([...branchStations, ...Object.keys(pendingByStation)])];

        const printerSvg = `<svg viewBox="0 0 24 24" width="44" height="44" fill="currentColor" aria-hidden="true"><path d="M6 3h12v5H6z" opacity=".85"/><path d="M4 9h16a2 2 0 0 1 2 2v6h-4v4H6v-4H2v-6a2 2 0 0 1 2-2Zm4 8v2h8v-4H8Zm10-5.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg>`;
        const tile = (station, label, count) => `
            <button type="button" class="rpos-command-tile" data-cmd-station="${this.escape(station)}" ${count ? "" : "data-empty=\"1\""}>
                <span class="rpos-command-icon">${printerSvg}</span>
                <span class="rpos-command-label">${this.escape(label)}</span>
                <span class="rpos-command-count">${count ? `${count} pendiente(s)` : "Sin pendientes"}</span>
            </button>`;

        const backdrop = this.createModal(
            `Comandar · ${this.escape(this.currentOrder.order_name || "Orden")}`,
            `
                <p style="color:var(--rpos-muted, #475569);font-size:13px;margin-top:0;">
                    Selecciona la estación de impresión de comandas. Marca «Reimprimir» para enviar una copia de platillos ya comandados.
                </p>
                <div class="rpos-command-grid">
                    ${stations.map(st => tile(st, st, pendingByStation[st] || 0)).join("")}
                    ${tile("ALL", "Comandar todo", pendingTotal)}
                </div>
                <label style="display:flex;align-items:center;gap:8px;margin-top:14px;font-size:12.5px;color:var(--rpos-text, #334155);">
                    <input type="checkbox" data-cmd-reprint ${pendingTotal === 0 ? "checked" : ""}> Reimprimir también platillos ya comandados
                </label>
            `,
            `<button type="button" class="rpos-btn-secondary" data-modal-close>Cerrar</button>`,
            "620px"
        );

        backdrop.querySelectorAll("[data-cmd-station]").forEach(btn => {
            btn.addEventListener("click", async () => {
                if (this.cmdPrintBusy || btn.disabled) return;
                const reprint = backdrop.querySelector("[data-cmd-reprint]").checked;
                if (btn.dataset.empty && !reprint) {
                    frappe.msgprint("No hay platillos pendientes para este destino. Marca «Reimprimir» si necesitas otra copia.");
                    return;
                }
                if (reprint && this.requiresSupervisorAuth() && this.currentOrder?.name) {
                    const auth = await this.requestSupervisorAuthModal(
                        "Reimprimir comandas",
                        "restaurant.pos.authorize_reprint_command",
                        { order_name: this.currentOrder.name }
                    );
                    if (!auth) return;
                }
                this.cmdPrintBusy = true;
                btn.disabled = true;
                try {
                    const res = await frappe.call({
                        method: "restaurant.pos.send_order_to_kitchen",
                        args: {
                            order_name: this.currentOrder.name,
                            station: btn.dataset.cmdStation,
                            include_sent: reprint ? 1 : 0,
                        },
                        freeze: true,
                        freeze_message: "Enviando comanda a impresora...",
                    });
                    backdrop.remove();
                    const sentOrder = res.message.order;
                    if (res.message.areas) {
                        this.bootstrap.areas = res.message.areas;
                    }
                    this.upsertOrderInBootstrap(sentOrder);
                    this.printCommandTickets(res.message, sentOrder);
                    this.resetCajaForNextOrder();
                    frappe.show_alert({
                        message: `Comanda "${this.escape(sentOrder.order_name)}" enviada (${this.escape(Object.keys(res.message.stations || {}).join(", "))}). Punto de venta listo para nuevo pedido.`,
                        indicator: "green",
                    });
                } finally {
                    this.cmdPrintBusy = false;
                    if (btn.isConnected) btn.disabled = false;
                }
            });
        });
    }

    printCommandTickets(result, order) {
        // The server decides per station: network printers were already sent; "screen only" never prints here.
        const jobs = result.print_jobs || {};
        const sentAt = result.sent_at;
        Object.values(jobs).filter(job => job.warning).forEach(job => frappe.show_alert({
            message: `No se pudo imprimir en la impresora de red de ${this.escape(job.station)}; se abre la impresión de esta computadora.`,
            indicator: "orange",
        }, 8));
        const stations = Object.entries(result.stations || {}).filter(([station]) => jobs[station]?.browser_print);
        if (!stations.length) return;
        const tickets = stations.map(([station, lines]) => `
            <section style="page-break-after:always;font-family:monospace;font-size:13px;width:${jobs[station].paper_width_mm === "58mm" ? 200 : 280}px;">
                ${jobs[station].logo_url ? `<div style="text-align:center;margin-bottom:6px;"><img src="${this.escape(new URL(jobs[station].logo_url, window.location.origin).href)}" alt="Logo de ${this.escape(station)}" style="max-width:70%;max-height:90px;filter:grayscale(1) contrast(1.4);"></div>` : ""}
                <h3 style="text-align:center;margin:0 0 4px;">COMANDA N° ${this.escape(jobs[station].ticket_number)}</h3>
                <div style="text-align:center;font-weight:bold;margin-bottom:4px;">${this.escape(station).toUpperCase()}</div>
                <div>Orden: ${this.escape(order.name)} · Envío ${this.escape(result.send_number)}${result.reprint ? " (REIMPRESIÓN)" : ""}</div>
                <div>Cuenta: ${this.escape(order.order_name)}</div>
                <div>Mesa: ${this.escape(order.table_label || order.service_type)}</div>
                <div>Mesero: ${this.escape(order.waiter_name || "General")}</div>
                <div>Hora: ${this.escape(sentAt || "")}</div>
                <hr style="border-top:1px dashed #000;">
                ${lines.map(l => `
                    <div style="font-size:15px;font-weight:bold;">${l.qty} x ${this.escape(l.item_name)}</div>
                    ${l.options_summary ? `<div style="padding-left:12px;">- ${this.escape(l.options_summary)}</div>` : ""}
                    ${(l.components || []).map(c => `<div style="padding-left:20px;font-size:12px;">· ${this.escape(c.qty)} ${this.escape(c.uom)} ${this.escape(c.item_name)}</div>`).join("")}
                    ${l.note ? `<div style="padding-left:12px;">** ${this.escape(l.note)} **</div>` : ""}
                `).join("")}
                <hr style="border-top:1px dashed #000;">
            </section>`).join("");
        const win = window.open("", "_blank", "width=360,height=600");
        if (!win) return;
        win.document.write(`<html><head><title>Comanda ${this.escape(order.order_name)}</title></head><body>${tickets}</body></html>`);
        win.document.close();
        win.focus();
        // Wait for the logo (if any) so it is not missing from the printed ticket.
        const images = [...win.document.images];
        Promise.all(images.map(img => img.complete ? null : new Promise(done => { img.onload = img.onerror = done; })))
            .then(() => win.print());
    }
});
