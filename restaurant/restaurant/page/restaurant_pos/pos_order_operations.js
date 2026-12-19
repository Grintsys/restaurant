/* Restaurant POS, part of restaurant_pos.bundle.js: split, transfer, notes, price list, order and product info, cancel. */
globalThis.LeafPosParts.push((Base) => class extends Base {

    /* Extra actions: split, transfer, customer note, cancel, POS menu */
    async openSplitOrderModal() {
        if (this.operationBusy) return;
        if (this.currentOrder.status !== "En curso" || !this.currentOrder.items?.length) {
            frappe.msgprint("Selecciona una cuenta en curso con platillos.");
            return;
        }
        this.operationBusy = true;
        try {
            if (!this.currentOrder.name) {
                if (!(await this.persistCurrentOrderSilently())) return;
            }
            this.operationContext = {
                order: this.currentOrder,
                can_split: true,
                can_transfer: true,
                tables: [],
                orders: []
            };
            this.splitSelection = new Map();
            this.splitAccountName = "";
            this.splitQuote = this.calculateLocalSplitQuote();
            this.splitQuoteError = false;
            this.operationMode = "split";
            this.activeTab = "Órdenes";
            this.render();
        } catch (error) {
            frappe.show_alert({ message: "No se pudo abrir la división. Actualiza la cuenta y vuelve a intentarlo.", indicator: "red" });
        } finally { this.operationBusy = false; }
    }

    calculateLocalSplitQuote() {
        const items = this.selectedSplitItems();
        const total = Number(this.operationContext?.order?.grand_total ?? this.currentOrder.grand_total ?? 0);
        if (!items.length) {
            return {
                selected_total: 0,
                original_total: total,
                remaining_total: total,
                selected_qty: 0,
                selected_lines: 0,
                can_split: false,
                all_selected: false,
                rounding_difference: 0
            };
        }
        let selected_total = 0;
        let selected_qty = 0;
        let all_selected = true;
        const orderItems = this.currentOrder.items || [];
        for (const row of orderItems) {
            const sel = this.splitSelection.get(row.name) || 0;
            selected_qty += sel;
            if (sel > 0) {
                const ratio = Number(row.qty) > 0 ? (sel / Number(row.qty)) : 0;
                selected_total += Number(row.amount || 0) * ratio;
            }
            if (sel < Number(row.qty)) {
                all_selected = false;
            }
        }
        selected_total = Math.round(selected_total * 100) / 100;
        const remaining_total = Math.max(0, Math.round((total - selected_total) * 100) / 100);
        return {
            selected_total,
            original_total: total,
            remaining_total,
            selected_qty,
            selected_lines: items.length,
            can_split: !all_selected && selected_qty > 0,
            all_selected,
            rounding_difference: 0
        };
    }

    closeSplitView(render = true) {
        this.operationMode = null;
        this.splitQuoteSequence++;
        clearTimeout(this.splitQuoteTimer);
        this.splitSelection = new Map();
        this.splitQuote = null;
        if (render) { this.activeTab = "Caja"; this.render(); }
    }

    selectedSplitItems() {
        return [...this.splitSelection].filter(([, qty]) => qty > 0).map(([item_name, qty]) => ({ item_name, qty }));
    }

    renderSplitView() {
        return `<section class="rpos-split-view" aria-label="Dividir la cuenta">
            <header class="rpos-split-header">
                <button type="button" class="rpos-btn-secondary" data-action="split-back">‹ Volver</button>
                <h2>Dividir la cuenta</h2><span></span>
            </header>
            <div class="rpos-split-columns">
                <div class="rpos-split-items">
                    ${(this.currentOrder.items || []).map(item => {
            const selected = this.splitSelection.get(item.name) || 0;
            return `<div class="rpos-split-item ${selected ? "is-selected" : ""}">
                            <button type="button" class="rpos-split-item-select" data-action="split-toggle" data-item-name="${this.escape(item.name)}" aria-pressed="${selected > 0}">
                                <span class="rpos-split-item-heading"><span><strong>${selected ? `${selected} / ` : ""}${this.escape(item.qty)}</strong> ${this.escape(item.item_name)}</span><strong>${this.formatMoney(item.amount)}</strong></span>
                                ${item.options_summary ? `<span class="rpos-split-item-option">${this.escape(item.options_summary)}</span>` : ""}
                                ${item.note ? `<span class="rpos-split-item-note">${this.escape(item.note)}</span>` : ""}
                            </button>
                        </div>`;
        }).join("")}
                </div>
                <aside class="rpos-split-panel">
                    <div class="rpos-split-summary">${this.renderSplitSummary()}</div>
                    <label class="rpos-split-account-name">Nombre de la nueva cuenta <input type="text" maxlength="140" value="${this.escape(this.splitAccountName)}" placeholder="Nombre de la persona o número de orden" data-split-account-name></label>
                    <div class="rpos-split-actions">${this.renderSplitActions()}</div>
                </aside>
            </div>
        </section>`;
    }

    renderSplitSummary() {
        const quote = this.splitQuote || this.calculateLocalSplitQuote();
        const total = Number(quote?.original_total ?? this.operationContext?.order?.grand_total ?? this.currentOrder.grand_total ?? 0);
        const selected = quote ? this.formatMoney(quote.selected_total) : this.formatMoney(0);
        return `<div class="rpos-split-amount" aria-live="polite">${this.escape(selected)}<small>/ ${this.formatMoney(total)}</small></div>
            <div class="rpos-split-count">${this.splitQuoteError ? 'No se pudo calcular la selección. <button type="button" class="rpos-split-retry" data-action="split-retry">Reintentar</button>' : `${Number(quote?.selected_qty || 0)} producto(s) seleccionado(s)`}</div>
            ${quote ? `<p class="rpos-split-remaining">Quedará en la cuenta original: ${this.formatMoney(quote.remaining_total)}</p>` : ""}
            ${quote && Number(quote.rounding_difference) ? `<p class="rpos-split-remaining">Diferencia por redondeo al separar: ${this.formatMoney(quote.rounding_difference)}</p>` : ""}`;
    }

    renderSplitActions() {
        const quote = this.splitQuote || this.calculateLocalSplitQuote();
        const ready = Boolean(quote && this.selectedSplitItems().length && !this.operationBusy);
        // Only roles that can invoice see Pago; the server also rejects anyone else.
        const payButton = this.canInvoice()
            ? `<button type="button" class="rpos-split-pay" data-action="split-pay" ${ready && (quote.can_split || quote.all_selected) ? "" : "disabled"}>Pago</button>`
            : "";
        return `${payButton}
            <div class="rpos-split-secondary-actions">
                <button type="button" data-action="split-create" ${ready && quote.can_split ? "" : "disabled"}>Dividir orden</button>
                <button type="button" data-action="split-transfer" ${ready ? "" : "disabled"}>Transferir</button>
            </div>`;
    }

    bindSplitEvents() {
        this.shell.querySelectorAll("[data-split-quantity]").forEach(input => input.addEventListener("change", () => this.setSplitQuantity(input.dataset.splitQuantity, Number(input.value))));
        this.shell.querySelector("[data-split-account-name]")?.addEventListener("input", event => { this.splitAccountName = event.target.value; });
    }

    setSplitQuantity(itemName, quantity) {
        if (this.operationBusy) return;
        const item = this.currentOrder.items.find(row => row.name === itemName);
        if (!item || !Number.isFinite(quantity) || quantity < 0 || quantity > Number(item.qty)) {
            frappe.msgprint("La cantidad debe estar entre cero y la cantidad disponible del platillo.");
            this.render(); return;
        }
        if (quantity) this.splitSelection.set(itemName, quantity);
        else this.splitSelection.delete(itemName);
        this.splitQuote = this.calculateLocalSplitQuote();
        this.splitQuoteError = false;
        this.splitQuoteSequence++;
        this.render();
    }

    async refreshSplitQuote() {
        this.splitQuote = this.calculateLocalSplitQuote();
        this.splitQuoteError = false;
        if (this.operationMode === "split") this.render();
    }

    async performSplit(pay = false) {
        if (this.operationBusy || !this.selectedSplitItems().length) return;
        const quote = this.splitQuote || this.calculateLocalSplitQuote();
        if (quote.all_selected && pay) {
            this.closeSplitView();
            await this.openPaymentModal();
            return;
        }
        if (!quote.can_split) return;
        this.operationBusy = true;
        clearTimeout(this.splitQuoteTimer);
        this.render();
        try {
            const expected_modified = this.currentOrder.modified || this.operationContext?.order?.modified || null;
            const response = await frappe.call({
                method: "restaurant.pos.split_order", type: "POST", args: {
                    order_name: this.currentOrder.name, split_items: this.selectedSplitItems(),
                    new_order_name: this.splitAccountName.trim() || null, expected_modified: expected_modified,
                }, freeze: true, freeze_message: "Separando la cuenta…"
            });
            const payload = response.message;
            this.upsertOrderInBootstrap(payload.original_order);
            this.upsertOrderInBootstrap(payload.new_order);
            this.bootstrap.areas = payload.areas || this.bootstrap.areas;
            this.currentOrder = payload.new_order;
            this.closeSplitView(false);
            this.activeTab = "Caja";
            this.render();
            frappe.show_alert({ message: `Se creó la cuenta ${this.escape(payload.new_order.order_name)}.`, indicator: "green" });
            if (pay) await this.openPaymentModal();
        } catch (error) {
            frappe.show_alert({ message: "No se pudo dividir la cuenta. La selección se conserva para volver a intentarlo.", indicator: "red" });
        } finally { this.operationBusy = false; if (this.operationMode === "split") this.render(); }
    }

    async openTransferTableModal(selectedOnly = false) {
        if (this.operationBusy) return;
        if (selectedOnly && !this.selectedSplitItems().length) return;
        this.operationBusy = true;
        try {
            const res = await frappe.call({ method: "restaurant.pos.get_order_operation_context", args: { order_name: this.currentOrder.name } });
            this.operationContext = res.message;
            const context = this.operationContext;
            const rawTables = context.tables || [];
            // Filter only active tables in POS (active and not disabled)
            const activeTables = rawTables.filter(t => t.disabled !== 1 && t.active !== 0);
            // Filter only active orders in current session (status "En curso" and not current order)
            const activeOrders = (context.orders || []).filter(o => (!o.status || o.status === "En curso") && o.name !== context.order.name);
            const defaultNewName = `${context.order.order_name || "Cuenta"} (Nueva)`;

            const backdrop = this.createModal(
                "Transferir / Fusionar",
                `
                    <p class="rpos-transfer-description">${selectedOnly ? "Transfiere los platillos seleccionados" : "Transfiere la cuenta completa"} a una mesa activa, fusiónala con otra cuenta activa o crea una nueva cuenta independiente.</p>
                    <div class="rpos-transfer-tabs">
                        <button type="button" class="is-active" data-transfer-tab="tables">Mesas activas (${activeTables.length})</button>
                        <button type="button" data-transfer-tab="orders">Cuentas activas (${activeOrders.length})</button>
                        <button type="button" data-transfer-tab="new-account">+ Nueva cuenta / orden</button>
                    </div>
                    <div data-transfer-search-wrap>
                        <label class="rpos-field"><span>Buscar destino</span><input type="search" data-transfer-search placeholder="Mesa, área, nombre o número de orden"></label>
                    </div>
                    <div class="rpos-transfer-destinations" data-transfer-destinations></div>
                    <div class="rpos-transfer-new-account-wrap" data-transfer-new-wrap style="display:none;">
                        <div style="background:var(--rpos-soft, #f8fafc);border:1px solid var(--rpos-line, #cbd5e1);border-radius:8px;padding:16px;">
                            <label class="rpos-field" style="margin-bottom:10px;">
                                <span style="font-weight:700;">Nombre de la nueva cuenta u orden *</span>
                                <input type="text" data-transfer-new-name placeholder="Ej: Barra 1, Cliente Juan, Cuenta 2..." value="${this.escape(defaultNewName)}" style="font-size:15px;padding:10px;">
                            </label>
                            <p class="text-muted" style="font-size:13px;margin:0;">
                                ${selectedOnly ? "Se creará una nueva cuenta activa independiente con los platillos seleccionados." : "Se creará una nueva orden activa independiente con toda la cuenta."}
                            </p>
                        </div>
                    </div>
                    <p class="rpos-transfer-selection" data-transfer-selection>Selecciona una mesa o cuenta activa.</p>
                `,
                `<button type="button" class="rpos-btn-secondary" data-modal-close>Volver</button><button type="button" class="rpos-btn-primary" data-transfer-confirm disabled>Transferir</button>`,
                "820px"
            );

            let activeTab = "tables";
            let chosen = null;

            const renderDestinations = () => {
                const searchWrap = backdrop.querySelector("[data-transfer-search-wrap]");
                const destinationsContainer = backdrop.querySelector("[data-transfer-destinations]");
                const newWrap = backdrop.querySelector("[data-transfer-new-wrap]");
                const confirmBtn = backdrop.querySelector("[data-transfer-confirm]");
                const selectionLabel = backdrop.querySelector("[data-transfer-selection]");

                if (activeTab === "new-account") {
                    searchWrap.style.display = "none";
                    destinationsContainer.style.display = "none";
                    newWrap.style.display = "block";
                    chosen = { type: "new-account" };
                    confirmBtn.disabled = false;
                    confirmBtn.textContent = selectedOnly ? "Separar en nueva cuenta" : "Transferir a nueva cuenta";
                    selectionLabel.textContent = "Destino: Nueva cuenta independiente";
                    return;
                }

                searchWrap.style.display = "block";
                destinationsContainer.style.display = "grid";
                newWrap.style.display = "none";

                const search = (backdrop.querySelector("[data-transfer-search]").value || "").trim().toLocaleLowerCase();
                let destinations = [];

                if (activeTab === "orders") {
                    destinations = activeOrders.map(order => ({
                        type: "order",
                        name: order.name,
                        title: order.order_name,
                        subtitle: `${order.table_label ? `Mesa ${order.table_label}` : "Sin mesa"} · ${this.formatMoney(order.grand_total || 0)}`,
                        badge: "Activa (En curso)",
                        modified: order.modified
                    }));
                } else {
                    destinations = activeTables.map(table => {
                        const tableOrders = (table.orders || []).filter(o => !o.status || o.status === "En curso");
                        const isCurrent = table.name === context.order.restaurant_table;
                        const occupied = tableOrders.length > 0;
                        const subtitle = occupied
                            ? `${table.area_name || "Área principal"} · Ocupada (${tableOrders.map(o => o.order_name).join(", ")})`
                            : `${table.area_name || "Área principal"} · Disponible`;
                        return {
                            type: occupied ? "order" : "table",
                            name: occupied ? tableOrders[0].name : table.name,
                            tableName: table.name,
                            title: `Mesa ${table.table_number}`,
                            subtitle,
                            badge: occupied ? "Activa" : "Disponible",
                            isOccupied: occupied,
                            isCurrent,
                            modified: occupied ? tableOrders[0].modified : null,
                            disabled: isCurrent && (!occupied || (tableOrders.length === 1 && tableOrders[0].name === context.order.name))
                        };
                    });
                }

                const shown = destinations.filter(d => `${d.title} ${d.subtitle}`.toLocaleLowerCase().includes(search));
                destinationsContainer.innerHTML = shown.map((d, index) => `
                    <button type="button" class="rpos-transfer-destination ${chosen?.type === d.type && chosen?.name === d.name ? "is-selected" : ""}" data-destination-index="${index}" ${d.disabled ? "disabled" : ""}>
                        <div style="display:flex;justify-content:space-between;align-items:center;">
                            <strong>${this.escape(d.title)}</strong>
                            <span class="rpos-table-status-pill ${d.badge.includes("Activa") || d.badge.includes("curso") ? "is-active" : "is-free"}">${d.badge}</span>
                        </div>
                        <span>${this.escape(d.subtitle)}${d.isCurrent ? " (Mesa actual)" : ""}</span>
                    </button>
                `).join("") || '<p class="rpos-transfer-empty" style="grid-column:span 2;padding:20px;text-align:center;color:var(--rpos-muted, #64748b);">No hay destinos activos con esta búsqueda.</p>';

                destinationsContainer.querySelectorAll("[data-destination-index]").forEach(button => button.addEventListener("click", () => {
                    chosen = shown[Number(button.dataset.destinationIndex)];
                    confirmBtn.disabled = false;
                    confirmBtn.textContent = chosen.type === "order" ? "Fusionar con cuenta" : "Transferir a mesa";
                    selectionLabel.textContent = `Destino: ${chosen.title}`;
                    renderDestinations();
                }));
            };

            backdrop.querySelectorAll("[data-transfer-tab]").forEach(button => button.addEventListener("click", () => {
                activeTab = button.dataset.transferTab;
                backdrop.querySelectorAll("[data-transfer-tab]").forEach(tab => tab.classList.toggle("is-active", tab === button));
                if (activeTab !== "new-account") chosen = null;
                renderDestinations();
            }));

            backdrop.querySelector("[data-transfer-search]").addEventListener("input", renderDestinations);

            backdrop.querySelector("[data-transfer-confirm]").addEventListener("click", async () => {
                if (!chosen || this.operationBusy) return;
                this.operationBusy = true;
                const confirmBtn = backdrop.querySelector("[data-transfer-confirm]");
                confirmBtn.disabled = true;

                try {
                    if (chosen.type === "new-account") {
                        const newName = (backdrop.querySelector("[data-transfer-new-name]").value || "").trim() || "Nueva cuenta";
                        if (selectedOnly) {
                            const response = await frappe.call({
                                method: "restaurant.pos.split_order",
                                type: "POST",
                                args: {
                                    order_name: context.order.name,
                                    split_items: this.selectedSplitItems(),
                                    new_order_name: newName,
                                    expected_modified: context.order.modified
                                },
                                freeze: true,
                                freeze_message: "Creando nueva cuenta…"
                            });
                            const payload = response.message;
                            backdrop.remove();
                            if (payload.original_order) this.upsertOrderInBootstrap(payload.original_order);
                            this.upsertOrderInBootstrap(payload.new_order);
                            this.currentOrder = payload.new_order;
                            this.closeSplitView(false);
                            this.activeTab = "Caja";
                            await this.loadBootstrap();
                            this.render();
                            frappe.show_alert({ message: `Se transfirieron los platillos a la nueva cuenta ${this.escape(payload.new_order.order_name)}.`, indicator: "green" });
                            return;
                        } else {
                            const response = await frappe.call({
                                method: "restaurant.pos.transfer_order_table",
                                type: "POST",
                                args: {
                                    order_name: context.order.name,
                                    new_order_name: newName,
                                    expected_modified: context.order.modified
                                },
                                freeze: true,
                                freeze_message: "Transfiriendo a nueva cuenta…"
                            });
                            const payload = response.message;
                            backdrop.remove();
                            this.upsertOrderInBootstrap(payload.order);
                            this.currentOrder = payload.order;
                            this.closeSplitView(false);
                            this.activeTab = "Caja";
                            await this.loadBootstrap();
                            this.render();
                            frappe.show_alert({ message: `La cuenta se transfirió como ${this.escape(payload.order.order_name)}.`, indicator: "green" });
                            return;
                        }
                    }

                    const args = { order_name: context.order.name, expected_modified: context.order.modified };
                    if (chosen.type === "table") args.target_table = chosen.name;
                    else {
                        args.target_order = chosen.name;
                        if (chosen.modified) args.target_modified = chosen.modified;
                    }
                    if (selectedOnly) {
                        args.split_items = this.selectedSplitItems();
                        if (this.splitAccountName.trim()) args.new_order_name = this.splitAccountName.trim();
                    }
                    const response = await frappe.call({
                        method: "restaurant.pos.transfer_order_table",
                        type: "POST",
                        args,
                        freeze: true,
                        freeze_message: "Transfiriendo la cuenta…"
                    });
                    const payload = response.message;
                    backdrop.remove();
                    if (payload.original_order) this.upsertOrderInBootstrap(payload.original_order);
                    this.upsertOrderInBootstrap(payload.order);
                    this.currentOrder = payload.order;
                    this.bootstrap.areas = payload.areas || this.bootstrap.areas;
                    this.closeSplitView(false);
                    this.activeTab = "Caja";
                    await this.loadBootstrap();
                    this.render();
                    frappe.show_alert({ message: payload.merged ? "Las cuentas se fusionaron correctamente." : "La cuenta se transfirió correctamente.", indicator: "green" });
                } catch (error) {
                    frappe.show_alert({ message: "No se pudo transferir. Revisa que las mesas o cuentas sigan activas y disponibles.", indicator: "red" });
                } finally {
                    this.operationBusy = false;
                    if (backdrop.isConnected) confirmBtn.disabled = false;
                }
            });

            renderDestinations();
        } catch (error) {
            frappe.show_alert({ message: "No se pudieron cargar los destinos. Actualiza la cuenta y vuelve a intentarlo.", indicator: "red" });
        } finally {
            this.operationBusy = false;
        }
    }
    openCustomerNoteModal() {
        const backdrop = this.createModal(
            "Nota general para el cliente / factura",
            `
                <div class="rpos-field">
                    <label for="rpos-cust-note">Observación general de la cuenta</label>
                    <textarea id="rpos-cust-note" rows="3" data-cust-note-txt>${this.escape(this.currentOrder.customer_note || "")}</textarea>
                </div>
            `,
            `
                <button type="button" class="rpos-btn-secondary" data-modal-close>Cancelar</button>
                <button type="button" class="rpos-btn-primary" data-cust-note-save>Guardar</button>
            `,
            "480px"
        );
        backdrop.querySelector("[data-cust-note-save]").addEventListener("click", async () => {
            this.currentOrder.customer_note = backdrop.querySelector("[data-cust-note-txt]").value.trim();
            backdrop.remove();
            if (!(await this.persistCurrentOrderSilently())) return;
        });
    }

    openPriceListModal() {
        const lists = this.bootstrap?.price_lists || [{ name: "Venta estándar" }];
        const backdrop = this.createModal(
            "Seleccionar Lista de Precios",
            `
                <div class="rpos-field">
                    <label for="rpos-pl-select">Lista de precios activa</label>
                    <select id="rpos-pl-select" data-pl-select>
                        ${lists.map(pl => `<option value="${this.escape(pl.name)}" ${this.currentOrder.selling_price_list === pl.name ? "selected" : ""}>${this.escape(pl.name)}</option>`).join("")}
                    </select>
                </div>
            `,
            `
                <button type="button" class="rpos-btn-secondary" data-modal-close>Cancelar</button>
                <button type="button" class="rpos-btn-primary" data-pl-save>Aplicar</button>
            `,
            "440px"
        );
        backdrop.querySelector("[data-pl-save]").addEventListener("click", async () => {
            this.currentOrder.selling_price_list = backdrop.querySelector("[data-pl-select]").value;
            backdrop.remove();
            if (!(await this.persistCurrentOrderSilently())) return;
        });
    }

    formatOrderTimestamp(creationStr) {
        // Frappe's own date and time format, as in the order form.
        return creationStr ? frappe.datetime.str_to_user(String(creationStr).trim()) : "Sin guardar";
    }

    openOrderInfoModal(order = this.currentOrder) {
        const titles = this.formatOrderRowTitles(order);
        const stage = order.kds_status || "Sin enviar";
        const field = (label, value) => `
            <div class="rpos-info-field">
                <div class="rpos-info-label">${label}</div>
                <div class="rpos-info-value">${this.escape(value)}</div>
            </div>
        `;
        this.createModal(
            `Detalles de la orden: ${this.escape(titles.title)}`,
            `
                <section class="rpos-info-card">
                    <header class="rpos-info-card-head">
                        <span class="rpos-info-card-title">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11h14l-1.5 9h-11z"/><path d="M9 11l3-7 3 7"/></svg>
                            Información de la orden
                        </span>
                        <span class="rpos-info-pill" data-stage="${this.escape(stage)}">${this.escape(stage)}</span>
                    </header>
                    <div class="rpos-info-grid">
                        ${field("Sesión", order.pos_opening_shift || this.bootstrap?.opening_shift?.name || "Sin turno")}
                        ${field("Referencia de la orden", order.reference_note || "—")}
                        ${field("Número de recibo", order.name || "Sin guardar")}
                        ${field("Atendido por", order.waiter_name || "Sin asignar")}
                        ${field("Hora de orden", this.formatOrderTimestamp(order.creation))}
                        ${field("Comensales", String(Number(order.guests) || 1))}
                    </div>
                </section>
            `,
            `<button type="button" class="rpos-btn-secondary" data-modal-close>Cerrar</button>`,
            "620px"
        );
    }

    // Unit price split into net and ISV, mirroring recalculateLocalTotals; the invoice recalculates on the server.
    unitTaxBreakdown(line) {
        const rate = Number(line.rate ?? line.base_rate ?? 0);
        const taxRate = Number(line.tax_rate ?? 0);
        if (this.taxInclusive === true) {
            const net = this.roundMoney(rate / (1 + taxRate / 100));
            return { net, tax: this.roundMoney(rate - net), gross: rate, taxRate };
        }
        const tax = this.roundMoney(rate * taxRate / 100);
        return { net: rate, tax, gross: this.roundMoney(rate + tax), taxRate };
    }

    async productStockHtml(item) {
        if (!item?.is_stock_item) {
            return item?.restaurant_recipe_enabled
                ? "Sin inventario propio: al facturar se descuentan los componentes de su receta."
                : "Este producto no lleva control de inventario.";
        }
        const warehouse = this.getActivePosProfileObj()?.warehouse;
        if (!warehouse) return "El perfil del punto de venta no tiene almacén asignado.";
        try {
            const res = await frappe.call({
                method: "erpnext.stock.get_item_details.get_bin_details",
                args: { item_code: item.item_code, warehouse },
            });
            const qty = Number(res.message?.actual_qty || 0);
            return `<span class="rpos-stock-dot ${qty > 0 ? "" : "is-empty"}" aria-hidden="true"></span>A la mano: <strong>${this.escape(qty.toLocaleString("es-HN"))}</strong> ${this.escape(item.uom || "")}`;
        } catch (error) {
            return "No fue posible consultar las existencias.";
        }
    }

    async openProductInfoModal(line) {
        if (!line) {
            frappe.msgprint("Selecciona un producto de la cuenta para ver su información.");
            return;
        }
        const item = (this.bootstrap?.items || []).find(row => row.item_code === line.item_code) || { item_code: line.item_code, uom: line.uom };
        const unit = this.unitTaxBreakdown(line);
        const order = this.currentOrder;
        const orderTax = Number(order.tax_amount || 0);
        const orderGross = this.roundMoney(Number(order.grand_total || 0) - Number(order.tip_amount || 0));
        const canEdit = frappe.model.can_write("Item");
        const backdrop = this.createModal(
            `${this.escape(line.item_name || line.item_code)} | ${this.formatMoney(unit.gross)}`,
            `
                <section class="rpos-info-card">
                    <header class="rpos-info-card-head"><span class="rpos-info-card-title">Inventario</span></header>
                    <div data-product-stock>Consultando existencias…</div>
                </section>
                <div class="rpos-info-grid" style="margin-top:12px;">
                    <section class="rpos-info-card" style="margin:0;">
                        <header class="rpos-info-card-head"><span class="rpos-info-card-title">Finanzas</span></header>
                        <dl class="rpos-info-rows">
                            <dt>Precio sin impuestos:</dt><dd>${this.formatMoney(unit.net)}</dd>
                            <dt>Impuesto ${this.escape(unit.taxRate ? `${unit.taxRate}%` : "exento")}:</dt><dd>${this.formatMoney(unit.tax)}</dd>
                            <dt>Precio con impuestos:</dt><dd>${this.formatMoney(unit.gross)}</dd>
                        </dl>
                    </section>
                    <section class="rpos-info-card" style="margin:0;">
                        <header class="rpos-info-card-head"><span class="rpos-info-card-title">Orden</span></header>
                        <dl class="rpos-info-rows">
                            <dt>Precio total sin impuestos:</dt><dd>${this.formatMoney(this.roundMoney(orderGross - orderTax))}</dd>
                            <dt>Total de impuestos:</dt><dd>${this.formatMoney(orderTax)}</dd>
                            <dt>Precio total con impuestos:</dt><dd>${this.formatMoney(orderGross)}</dd>
                        </dl>
                    </section>
                </div>
            `,
            `
                <button type="button" class="rpos-btn-primary rpos-info-footer-btn" data-modal-close>Cerrar</button>
                ${canEdit ? `<button type="button" class="rpos-btn-secondary rpos-info-footer-btn" data-product-edit>Editar</button>` : ""}
            `,
            "760px"
        );
        backdrop.querySelector("[data-product-edit]")?.addEventListener("click", () => {
            window.open(frappe.utils.get_form_link("Item", item.item_code), "_blank", "noopener");
        });
        const stockBox = backdrop.querySelector("[data-product-stock]");
        const stockHtml = await this.productStockHtml(item);
        if (stockBox?.isConnected) stockBox.innerHTML = stockHtml;
    }

    async cancelCurrentOrder() {
        if (!this.currentOrder.name) {
            const hasDraftItems = Boolean((this.currentOrder.items || []).length);
            if (hasDraftItems) {
                const confirmed = await new Promise(resolve => {
                    frappe.confirm(
                        "¿Deseas descartar los productos agregados a esta cuenta sin guardar?",
                        () => resolve(true),
                        () => resolve(false)
                    );
                });
                if (!confirmed) return;
            }
            this.currentOrder = this.createBlankOrder();
            this.selectedLineIndex = -1;
            this.render();
            return;
        }
        await this.cancelOrderById(this.currentOrder.name);
    }

    async cancelOrderById(orderName) {
        let payload = null;
        if (this.requiresSupervisorAuth()) {
            payload = await this.requestSupervisorAuthModal(
                "Cancelar orden completa / Anular cuenta",
                "restaurant.pos.cancel_pos_order",
                { order_name: orderName },
                { orderLabel: this.currentOrder?.name === orderName ? (this.currentOrder.order_name || orderName) : orderName, requireReason: true }
            );
            if (!payload) return;
        } else {
            const reason = await new Promise(resolve => {
                frappe.prompt(
                    [{ fieldname: "reason", fieldtype: "Small Text", label: "Motivo de cancelación", reqd: 1 }],
                    vals => resolve((vals.reason || "").trim()),
                    "Cancelar orden completa",
                    "Confirmar cancelación"
                );
            });
            if (!reason) return;
            const res = await frappe.call({
                method: "restaurant.pos.cancel_pos_order",
                type: "POST",
                args: { order_name: orderName, reason },
                freeze: true,
                freeze_message: "Cancelando orden...",
            });
            payload = res.message;
        }
        if (this.currentOrder.name === orderName) {
            this.currentOrder = this.createBlankOrder();
            this.selectedLineIndex = -1;
        }
        this.bootstrap.areas = payload.areas || this.bootstrap.areas;
        this.upsertOrderInBootstrap(payload.order);
        this.render();
        frappe.show_alert({ message: "Orden cancelada y mesa liberada", indicator: "orange" });
    }

    openQuickTableNumberModal() {
        const allTables = [];
        for (const area of (this.bootstrap?.areas || [])) {
            for (const tbl of (area.tables || [])) {
                if (tbl.status === "Inactiva") continue;
                allTables.push({
                    name: tbl.name,
                    table_number: String(tbl.table_number || ""),
                    area_name: area.area_name || area.name,
                    area_id: area.name,
                    status: tbl.status || "Disponible",
                });
            }
        }
        const backdrop = this.createModal(
            "Ir a Mesa",
            `
                <div class="rpos-field">
                    <label for="rpos-quick-tbl-input">Selecciona o escribe el número de la mesa</label>
                    <input id="rpos-quick-tbl-input" type="text" list="rpos-quick-tbl-list" data-quick-tbl-num placeholder="Ej. 1, 4, Terraza 2...">
                    <datalist id="rpos-quick-tbl-list">
                        ${allTables.map(t => `<option value="${this.escape(t.table_number)}">${this.escape(t.area_name)} · ${this.escape(t.status)}</option>`).join("")}
                    </datalist>
                </div>
                ${allTables.length ? `
                <div style="margin-top:10px;">
                    <div style="font-size:12px;color:var(--rpos-muted, #475569);margin-bottom:6px;font-weight:600;">Mesas disponibles y en atención:</div>
                    <div style="display:flex;flex-wrap:wrap;gap:6px;max-height:180px;overflow-y:auto;">
                        ${allTables.map(t => `
                            <button type="button" class="rpos-btn-secondary" data-quick-tbl-pick="${this.escape(t.name)}" data-quick-tbl-area="${this.escape(t.area_id)}" style="padding:5px 10px;font-size:12px;">
                                Mesa ${this.escape(t.table_number)} · ${this.escape(t.area_name)}
                            </button>
                        `).join("")}
                    </div>
                </div>
                ` : ""}
            `,
            `
                <button type="button" class="rpos-btn-secondary" data-modal-close>Cancelar</button>
                <button type="button" class="rpos-btn-primary" data-quick-tbl-go>Abrir mesa</button>
            `,
            "460px"
        );
        backdrop.querySelectorAll("[data-quick-tbl-pick]").forEach(btn => {
            btn.addEventListener("click", () => {
                this.selectedAreaName = btn.dataset.quickTblArea;
                const tableName = btn.dataset.quickTblPick;
                backdrop.remove();
                this.handleTableClick(tableName);
            });
        });
        backdrop.querySelector("[data-quick-tbl-go]").addEventListener("click", () => {
            const code = backdrop.querySelector("[data-quick-tbl-num]").value.trim().toLowerCase();
            if (!code) {
                frappe.msgprint("Selecciona una mesa de la lista o escribe su número para abrirla.");
                return;
            }
            for (const area of (this.bootstrap?.areas || [])) {
                const found = (area.tables || []).find(t => String(t.table_number).toLowerCase() === code);
                if (found) {
                    this.selectedAreaName = area.name;
                    backdrop.remove();
                    this.handleTableClick(found.name);
                    return;
                }
            }
            frappe.msgprint("No encontramos una mesa con ese número. Elige una de las mesas mostradas arriba o ábrela desde la pestaña Plano.");
        });
    }
});
