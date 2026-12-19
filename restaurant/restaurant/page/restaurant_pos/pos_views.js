/* Restaurant POS, part of restaurant_pos.bundle.js: drawing the Mesas, Caja and Órdenes views. */
globalThis.LeafPosParts.push((Base) => class extends Base {

    render() {
        if (!this.operationMode) this.recalculateLocalTotals();
        this.shell.classList.toggle("is-splitting", this.operationMode === "split");
        this.shell.classList.toggle("is-large-scrollbars", Boolean(this.getRposConfig().large_scrollbars));
        const cashierName = this.bootstrap?.cashier?.full_name || frappe.session.user;
        const avatarChar = (cashierName || "C").trim().charAt(0).toUpperCase();
        const shiftBadge = this.bootstrap?.opening_shift
            ? `Turno: ${this.escape(this.bootstrap.opening_shift.pos_profile)}`
            : "Sin turno abierto";
        const pillLabel = this.currentOrder.table_label
            ? `Mesa ${this.escape(this.currentOrder.table_label)} · ${this.escape(this.currentOrder.order_name || "En curso")}`
            : (this.currentOrder.order_name
                ? `${this.escape(this.currentOrder.order_name)}`
                : "Venta directa");
        const presetCfg = this.currentPresetConfig();
        const showClockPill = this.activeTab === "Caja" && (Boolean(presetCfg.enable_scheduling) || Boolean(this.currentOrder.scheduled_time));
        const clockLabel = this.formatTopbarScheduleLabel();

        const perms = this.getPermissions();
        if (!perms.can_manage_tables && this.activeTab === "Mesas") {
            this.activeTab = "Caja";
        }
        const restoreScroll = this.keepScroll();
        this.shell.innerHTML = `
            <header class="rpos-topbar">
                <div class="rpos-topbar-left">
                    <nav class="rpos-nav-tabs" aria-label="Navegación POS">
                        ${perms.can_manage_tables ? `<button type="button" class="rpos-nav-tab ${this.activeTab === "Mesas" ? "is-active" : ""}" data-nav="Mesas">Mesas</button>` : ""}
                        <button type="button" class="rpos-nav-tab ${this.activeTab === "Caja" ? "is-active" : ""}" data-nav="Caja">Caja</button>
                        <button type="button" class="rpos-nav-tab ${this.activeTab === "Órdenes" ? "is-active" : ""}" data-nav="Órdenes">Órdenes</button>
                    </nav>
                    ${this.activeTab !== "Mesas" ? `
                        <button type="button" class="rpos-service-pill" data-service="${this.escape(this.currentOrder.service_type)}" data-action="open-order-name-modal" title="Definir o cambiar nombre de la orden" ${this.operationMode ? "disabled" : ""}>
                            <span>${pillLabel}</span>
                        </button>
                    ` : ""}
                    ${showClockPill ? `
                        <button type="button" class="rpos-schedule-top-pill" data-action="open-schedule-modal" title="Programar fecha y hora (${this.escape(this.currentOrder.service_type)})" style="display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;border:1px solid var(--rpos-line, #cbd5e1);background:var(--rpos-soft, #f1f5f9);color:var(--rpos-text, #1e293b);font-size:12.5px;font-weight:700;cursor:pointer;">
                            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                            <span>${this.escape(clockLabel)}</span>
                        </button>
                    ` : ""}
                </div>

                <div class="rpos-brand">
                    <span class="rpos-brand-leaf" aria-hidden="true">
                        ${this.brandLeafLogoHtml()}
                    </span>
                    <span class="rpos-brand-text">
                        <span class="rpos-brand-title">LEAF RESTAURANT</span>
                        <span class="rpos-brand-place" title="${this.escape(this.formatWorkplace())}">${this.escape(this.formatWorkplace())}</span>
                    </span>
                </div>

                <div class="rpos-topbar-right">
                    ${this.activeTab === "Caja" ? `
                        <div class="rpos-search-box">
                            <span class="rpos-search-icon">
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                            </span>
                            <input type="search" class="rpos-prod-search" aria-label="Buscar producto" placeholder="Buscar producto..." value="${this.escape(this.productSearch)}">
                        </div>
                    ` : ""}
                    <button type="button" class="rpos-icon-btn is-borderless" data-action="open-kds" title="Cocina KDS / Pantalla">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
                            <line x1="3" y1="6" x2="21" y2="6"/>
                            <path d="M16 10a4 4 0 0 1-8 0"/>
                        </svg>
                    </button>
                    <button type="button" class="rpos-cashier-chip" data-action="shift-info" title="${this.escape(shiftBadge)}">
                        <span class="rpos-cashier-avatar">${this.escape(avatarChar)}</span>
                        <span>${this.escape(cashierName)}</span>
                    </button>
                    <button type="button" class="rpos-icon-btn" data-action="pos-menu" title="Opciones del Punto de Venta">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
                            <line x1="4" y1="7" x2="20" y2="7"/>
                            <line x1="4" y1="12" x2="20" y2="12"/>
                            <line x1="4" y1="17" x2="20" y2="17"/>
                        </svg>
                    </button>
                </div>
            </header>
            ${this.renderActiveView()}
        `;

        this.bindEvents();
        this.bindSplitEvents();
        restoreScroll();
        this.fitOrderPageToScreen();
    }

    // Drawing again starts every list at the top: put the products and the account back where the
    // user left them, unless the list itself changed.
    keepScroll() {
        const view = [this.activeTab, this.selectedAreaName, this.ticketOpen, this.selectedCategory, this.productSearch].join("|");
        const isSameView = view === this.drawnView;
        this.drawnView = view;
        if (!isSameView) return () => {};
        const positions = [".rpos-products-grid", ".rpos-categories-bar", ".rpos-ticket-lines", ".rpos-floor-wrap"].map(selector => {
            const list = this.shell.querySelector(selector);
            return { selector, top: list?.scrollTop || 0, left: list?.scrollLeft || 0 };
        });
        return () => positions.forEach(({ selector, top, left }) => {
            const list = this.shell.querySelector(selector);
            if (list) Object.assign(list, { scrollTop: top, scrollLeft: left });
        });
    }

    // Branch and till the session works in, as the server resolved them.
    formatWorkplace() {
        const branch = this.bootstrap?.active_branch || "Todas las sucursales";
        const till = this.bootstrap?.opening_shift?.pos_profile || (this.canInvoice() ? "Sin turno abierto" : "");
        return till ? `${branch} · ${till}` : branch;
    }

    // Show as many orders per page as the screen can hold, so the list has no empty space below.
    fitOrderPageToScreen() {
        if (!this.orderPageResizeBound) {
            this.orderPageResizeBound = true;
            window.addEventListener("resize", frappe.utils.debounce(() => {
                if (this.activeTab === "Órdenes") this.fitOrderPageToScreen();
            }, 200));
        }
        const list = this.shell.querySelector(".rpos-orders-list");
        const row = list?.querySelector(".rpos-order-row");
        // A phone hides the list while an order is open; there is nothing to measure then.
        if (!row?.offsetHeight) return;
        const fitting = Math.max(5, Math.floor(list.clientHeight / row.offsetHeight));
        if (fitting === this.orderPageSize) return;
        const firstShown = ((this.orderPage || 1) - 1) * (this.orderPageSize || 14);
        this.orderPageSize = fitting;
        this.orderPage = Math.floor(firstShown / fitting) + 1;
        this.render();
    }

    renderActiveView() {
        this.syncCustomerDisplayLive();
        if (this.operationMode === "split") return this.renderSplitView();
        if (this.paymentScreenState) return this.renderPaymentScreenView();
        if (this.activeTab === "Mesas") return this.renderMesasView();
        if (this.activeTab === "Órdenes") return this.renderOrdenesView();
        return this.renderCajaView();
    }

    shapeToTableSubtype(shape) {
        if (shape === "Redonda") return "table_round_wood";
        if (shape === "Rectangular") return "table_rect_wood";
        if (shape === "Ovalada") return "table_oval_wood";
        return "table_square_wood";
    }

    renderTableMapOverlay(tbl, fallbackLabel = "M") {
        if (!tbl || !tbl.name) {
            // Only supervisors open the map designer; others just see the decoration.
            if (!this.getPermissions().is_supervisor) return "";
            return `
                <button type="button" class="rtm-assign-btn" data-action="open-map-designer">
                    ASIGNAR MESA
                </button>
            `;
        }
        const status = tbl.status || "Disponible";
        const seats = Number(tbl.seats) || 4;
        const live = tbl.active_order;
        const liveDetail = live ? ` · ${this.formatMoney(live.grand_total).replace(/ /g, "&nbsp;")}` : "";
        return `
            <button type="button"
                class="rtm-assign-btn is-assigned status-${this.escape(status)}"
                data-action="click-map-table"
                data-table="${this.escape(tbl.name)}"
                data-status="${this.escape(status)}">
                MESA ${this.escape(tbl.table_number || fallbackLabel)}
                <small><span class="rtm-seats">${seats} asientos · </span>${this.escape(status)}${liveDetail}</small>
            </button>
        `;
    }

    areaOccupancyBadge(area) {
        const capacity = Number(area?.capacity) || 0;
        if (!capacity) {
            return "";
        }
        const occupied = Number(area.occupied_guests) || 0;
        const level = ["free", "high", "full"].includes(area.occupancy_level) ? area.occupancy_level : "free";
        return `<span class="rpos-area-occupancy is-${level}">${occupied}/${capacity}</span>`;
    }

    areaOccupancyTitle(area) {
        const capacity = Number(area?.capacity) || 0;
        if (!capacity) {
            return area?.area_name || "";
        }
        const occupied = Number(area.occupied_guests) || 0;
        const labels = { free: "con espacio", high: "casi llena", full: "llena" };
        const label = labels[area.occupancy_level] || labels.free;
        return `${area.area_name}: ${occupied} de ${capacity} personas (${label})`;
    }

    renderMesasView() {
        const allAreas = this.bootstrap?.areas || [];
        const activeAreas = allAreas.filter(
            a => (Array.isArray(a.elements) && a.elements.length > 0) || (Array.isArray(a.tables) && a.tables.length > 0)
        );
        const areas = activeAreas.length ? activeAreas : allAreas;
        const currentArea = areas.find(a => a.name === this.selectedAreaName) || areas[0] || null;
        if (currentArea && currentArea.name !== this.selectedAreaName) {
            this.selectedAreaName = currentArea.name;
        }
        const areaTables = currentArea?.tables || [];
        const tablesByName = {};
        areaTables.forEach(t => {
            tablesByName[t.name] = t;
        });

        const elements = currentArea?.elements || [];
        let floorItemsHtml = "";
        let floorWidth = 960;
        let floorHeight = 540;
        let tablesWidth = 960;
        // A phone has no room for the empty side of a plan: draw only as wide as its furthest element.
        const minFloorWidth = window.matchMedia("(max-width: 760px)").matches ? 320 : 960;

        if (elements.length) {
            const refW = Math.max(minFloorWidth, ...elements.map(e => (Number(e.x) || 0) + (Number(e.width) || 90) + 40));
            floorWidth = refW;
            const refH = Math.max(540, ...elements.map(e => (Number(e.y) || 0) + (Number(e.height) || 90) + 40));
            floorHeight = refH;
            // Up to the last table; under 400 the few tables of a small plan would look oversized.
            tablesWidth = Math.max(400, ...elements.filter(e => e.category === "tables").map(e => (Number(e.x) || 0) + (Number(e.width) || 90) + 16));
            floorItemsHtml = elements.map(el => {
                const isTable = el.category === "tables";
                const tbl = isTable && el.table_name ? tablesByName[el.table_name] : null;
                const overlayHtml = isTable ? this.renderTableMapOverlay(tbl, el.label || "?") : "";
                const clickAttrs = (isTable && tbl?.name)
                    ? `data-action="click-map-table" data-table="${this.escape(tbl.name)}" data-status="${this.escape(tbl.status || "Disponible")}"`
                    : "";
                const leftPct = (((Number(el.x) || 0) / refW) * 100).toFixed(2);
                const topPct = (((Number(el.y) || 0) / refH) * 100).toFixed(2);
                const widthPct = (((Number(el.width) || 90) / refW) * 100).toFixed(2);
                const heightPct = (((Number(el.height) || 90) / refH) * 100).toFixed(2);
                return `
                    <div class="rtm-element ${isTable ? "is-table-el" : "is-decor-el"}"
                         data-element-id="${this.escape(el.id || "")}"
                         ${clickAttrs}
                         style="left:${leftPct}%;top:${topPct}%;width:${widthPct}%;height:${heightPct}%;">
                        <div class="rtm-element-art" style="transform:rotate(${Number(el.rotation) || 0}deg)">
                            ${frappe.restaurant_floor.artwork(el.subtype, el.label)}
                        </div>
                        ${overlayHtml}
                    </div>
                `;
            }).join("");
        } else if (areaTables.length) {
            const refW = 960;
            const refH = 540;
            floorItemsHtml = areaTables.map((tbl, idx) => {
                const col = idx % 4;
                const row = Math.floor(idx / 4);
                const x = Number(tbl.pos_x) > 0 ? Number(tbl.pos_x) : (70 + col * 210);
                const y = Number(tbl.pos_y) > 0 ? Number(tbl.pos_y) : (70 + row * 170);
                const w = Number(tbl.width) > 0 ? Number(tbl.width) : (tbl.shape === "Rectangular" || tbl.shape === "Ovalada" ? 136 : 98);
                const h = Number(tbl.height) > 0 ? Number(tbl.height) : 94;
                const subtype = this.shapeToTableSubtype(tbl.shape);
                const leftPct = ((x / refW) * 100).toFixed(2);
                const topPct = ((y / refH) * 100).toFixed(2);
                const widthPct = ((w / refW) * 100).toFixed(2);
                const heightPct = ((h / refH) * 100).toFixed(2);
                return `
                    <div class="rtm-element is-table-el"
                         data-action="click-map-table"
                         data-table="${this.escape(tbl.name)}"
                         data-status="${this.escape(tbl.status || "Disponible")}"
                         style="left:${leftPct}%;top:${topPct}%;width:${widthPct}%;height:${heightPct}%;">
                        <div class="rtm-element-art" style="transform:rotate(${Number(tbl.rotation) || 0}deg)">
                            ${frappe.restaurant_floor.artwork(subtype, tbl.table_number)}
                        </div>
                        ${this.renderTableMapOverlay(tbl, tbl.table_number)}
                    </div>
                `;
            }).join("");
        } else {
            floorItemsHtml = `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--rpos-text, #1e293b);font-weight:700;font-size:16px;">Esta área aún no tiene mesas registradas en el Mapa de Mesas.</div>`;
        }

        const bgClass = frappe.restaurant_floor.cssClass(currentArea?.floor_background);

        return `
            <div class="rpos-subbar">
                <div class="rpos-subbar-left">
                    <button type="button" class="rpos-btn-new-order" data-action="new-order-modal">
                        <span>+ Nueva orden</span>
                    </button>
                </div>
                <div class="rpos-area-tabs" role="tablist" aria-label="Áreas en uso">
                    ${areas.map(a => `
                        <button type="button" class="rpos-area-tab ${a.name === currentArea?.name ? "is-active" : ""}" data-area="${this.escape(a.name)}" title="${this.escape(this.areaOccupancyTitle(a))}">
                            ${this.escape(a.area_name)}
                            ${this.areaOccupancyBadge(a)}
                        </button>
                    `).join("")}
                </div>
                <div class="rpos-subbar-right">
                    ${this.getPermissions().is_supervisor ? `<button type="button" class="rpos-area-tab rpos-subbar-icon-btn" data-action="open-map-designer" title="Editar Mapa de Mesas">✎</button>` : ""}
                    <button type="button" class="rpos-area-tab rpos-subbar-icon-btn" data-action="quick-table-number" title="Buscar mesa por número">#</button>
                </div>
            </div>
            <div class="rpos-floor-wrap">
                <div class="rtm-canvas ${bgClass}" style="--floor-width:${floorWidth}px;--floor-height:${floorHeight}px;--floor-fit:${((floorWidth / tablesWidth) * 100).toFixed(1)}%;${frappe.restaurant_floor.imageStyle(currentArea?.floor_background, currentArea?.floor_image)}" data-role="canvas" data-bg="${this.escape(currentArea?.floor_background || frappe.restaurant_floor.DEFAULT)}">
                    ${floorItemsHtml}
                </div>
            </div>
        `;
    }

    renderCajaView() {
        const categories = this.bootstrap?.categories || [];
        const allItems = this.bootstrap?.items || [];
        const search = (this.productSearch || "").trim().toLowerCase();

        const filteredItems = allItems.filter(it => {
            if (this.selectedCategory !== "ALL" && it.item_group !== this.selectedCategory) {
                return false;
            }
            if (search) {
                const hay = `${it.item_name} ${it.item_code} ${it.description || ""}`.toLowerCase();
                return hay.includes(search);
            }
            return true;
        });

        const qtyByItem = {};
        (this.currentOrder.items || []).forEach(line => {
            qtyByItem[line.item_code] = (qtyByItem[line.item_code] || 0) + Number(line.qty || 0);
        });

        const presetClass =
            this.currentOrder.service_type === "Para llevar"
                ? "is-preset-takeout"
                : this.currentOrder.service_type === "Entrega"
                    ? "is-preset-delivery"
                    : "is-preset-local";
        const presetLabel =
            this.currentOrder.service_type === "Para llevar"
                ? "Para llevar"
                : this.currentOrder.service_type === "Entrega"
                    ? "Entrega"
                    : "Comer en el local";

        const rawCustName = (this.currentOrder.customer_name || "").trim();
        const customerBtnLabel = (!rawCustName || rawCustName.toUpperCase() === "CONSUMIDOR FINAL")
            ? "Cliente"
            : rawCustName;
        const activeOrderLines = (this.currentOrder.items || []).filter(
            row => !row.is_cancelled && row.kds_status !== "Cancelado"
        );
        const hasActiveLines = activeOrderLines.length > 0;
        const pendingLines = activeOrderLines.filter(
            row => (row.kds_status || "Pendiente") === "Pendiente"
        );
        const pendingByGroup = {};
        pendingLines.forEach(row => {
            const grp = row.item_group || row.command_station || "Cocina";
            pendingByGroup[grp] = (pendingByGroup[grp] || 0) + Number(row.qty || 1);
        });
        const pendingGroupEntries = Object.entries(pendingByGroup);
        // The button fits two rows: with more groups, show the first one and add up the rest.
        const pendingGroupRows = pendingGroupEntries.length <= 2 ? pendingGroupEntries : [
            pendingGroupEntries[0],
            [`+${pendingGroupEntries.length - 1} más`, pendingGroupEntries.slice(1).reduce((sum, [, count]) => sum + count, 0)],
        ];
        const applicableCombo = this.detectApplicableCombo();
        const productCount = activeOrderLines.reduce((sum, row) => sum + Number(row.qty || 0), 0);

        return `
            <div class="rpos-caja-body ${this.ticketOpen ? "is-ticket-open" : ""}">
                <!-- Left Ticket & Controls -->
                <aside class="rpos-ticket-pane">
                    <div class="rpos-ticket-header">
                        <div>
                            <strong>${this.escape(this.currentOrder.order_name || "Venta directa")}</strong>
                            ${this.currentOrder.reference_note ? `<span> · Ref: ${this.escape(this.currentOrder.reference_note)}</span>` : ""}
                        </div>
                        <div style="display:flex;align-items:center;gap:8px;">
                            ${this.currentOrder.waiter_name ? `<span>Mesero: ${this.escape(this.currentOrder.waiter_name)}</span>` : `<span>Sin mesero</span>`}
                            ${this.currentOrder.name ? `<button type="button" data-action="exit-current-order" title="Salir de esta cuenta sin modificarla y dejar Caja lista para nueva orden" style="border:1px solid var(--rpos-line, #CBD5E1);background:var(--rpos-surface, #FFFFFF);color:var(--rpos-text, #334155);border-radius:6px;padding:2px 8px;font-size:11.5px;font-weight:600;cursor:pointer;">+ Nueva</button>` : ""}
                        </div>
                    </div>

                    <div class="rpos-ticket-lines">
                        ${this.currentOrder.items.length ? this.currentOrder.items.map((line, idx) => {
            const isCancelled = Boolean(line.is_cancelled) || line.kds_status === "Cancelado";
            const isSent = this.isSentToKitchenLine(line);
            return `
                            <div class="rpos-line ${idx === this.selectedLineIndex ? "is-selected" : ""} ${isCancelled ? "is-cancelled" : ""}" role="button" tabindex="0" data-line-idx="${idx}" ${isCancelled ? `style="opacity:0.65;"` : ""}>
                                <div class="rpos-line-main" ${isCancelled ? `style="text-decoration:line-through;color:var(--rpos-ink-red, #b91c1c);"` : ""}>
                                    <span class="rpos-line-qty">${Number(line.qty).toLocaleString("es-HN")}</span>
                                    <span class="rpos-line-name">
                                        ${this.escape(line.item_name)}
                                        ${isCancelled ? `<span style="margin-left:6px;padding:1px 6px;border-radius:4px;background:var(--rpos-tint-red, #fee2e2);color:var(--rpos-ink-red, #b91c1c);font-size:10px;font-weight:700;text-decoration:none;display:inline-block;">CANCELADO</span>` : (isSent ? `<span style="margin-left:6px;padding:1px 6px;border-radius:4px;background:var(--rpos-tint-green, #dcfce7);color:var(--rpos-ink-green, #166534);font-size:10px;font-weight:600;display:inline-block;">${this.escape(line.kds_status)}</span>` : "")}
                                    </span>
                                    <span class="rpos-line-amount">${isCancelled ? this.formatMoney(0) : this.formatMoney(line.amount)}</span>
                                </div>
                                ${isCancelled && line.cancellation_reason ? `<div class="rpos-line-sub" style="color:var(--rpos-ink-red, #b91c1c);">Cancelado (${this.escape(line.cancellation_reason)})</div>` : ""}
                                ${line.discount_percentage > 0 ? `<div class="rpos-line-sub">Descuento: ${line.discount_percentage}%</div>` : ""}
                                ${(line.selected_options || []).map(opt => `
                                    <div class="rpos-line-sub">- ${this.escape(opt.option_label)}${Number(opt.additional_amount) > 0 ? ` (+${this.formatMoney(opt.additional_amount)})` : ""}</div>
                                `).join("")}
                                ${(!line.selected_options?.length && line.options_summary) ? `<div class="rpos-line-sub">- ${this.escape(line.options_summary)}</div>` : ""}
                                ${line.note ? `<div class="rpos-line-note">${this.escape(line.note)}</div>` : ""}
                            </div>
                        `;
        }).join("") : `
                            <div class="rpos-ticket-empty">
                                <div style="font-size:28px;margin-bottom:8px;">🍽️</div>
                                <div>Selecciona platillos o bebidas para agregarlos a la cuenta.</div>
                            </div>
                        `}
                    </div>

                    <div class="rpos-totals-box">
                        <div class="rpos-totals-row">
                            <span>Subtotal</span>
                            <span>${this.formatMoney(this.currentOrder.subtotal)}</span>
                        </div>
                        <div class="rpos-totals-row">
                            <span>Impuestos</span>
                            <span>${this.formatMoney(this.currentOrder.tax_amount)}</span>
                        </div>
                        ${this.getRposConfig().tips_enabled !== 0 ? `
                            <div class="rpos-totals-row is-tip" role="button" tabindex="0" data-action="open-tip-modal" title="Clic para configurar Servicio sugerido o Propina">
                                <span>Servicio sugerido / Propina ${this.currentOrder.tip_percentage > 0 ? `(${this.currentOrder.tip_percentage}%)` : ""} ✎</span>
                                <span>${this.formatMoney(this.currentOrder.tip_amount)}</span>
                            </div>
                        ` : ""}
                        <div class="rpos-totals-row is-grand">
                            <span>Total</span>
                            <span>${this.formatMoney(this.currentOrder.grand_total)}</span>
                        </div>
                    </div>

                    ${applicableCombo ? `
                        <div class="rpos-combo-banner" style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;background:var(--rpos-tint-green, #effbe9);border-top:1px solid #a4ce87;font-size:12.5px;color:var(--rpos-ink-green, #1e5a00);">
                            <span>1 ${this.escape(applicableCombo.combo.item_name)}</span>
                            <button type="button" data-action="apply-combo-suggestion" style="background:#2F8500;color:#fff;border:none;border-radius:5px;padding:4px 12px;font-weight:700;font-size:12px;cursor:pointer;">Aplicar</button>
                        </div>
                    ` : ""}

                    <div class="rpos-controls-grid">
                        <button type="button" class="rpos-ctrl-btn" data-action="open-customer-modal" title="Cliente: ${this.escape(this.currentOrder.customer_name)} (RTN: ${this.escape(this.currentOrder.tax_id || "N/A")})" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                            ${this.escape(customerBtnLabel)}
                        </button>
                        <button type="button" class="rpos-ctrl-btn" data-action="open-note-modal" ${hasActiveLines ? "" : "disabled"} title="${hasActiveLines ? "Agregar comentario o nota al platillo seleccionado" : "Agrega primero un platillo a la cuenta para escribir una nota"}">
                            Nota
                        </button>
                        <button type="button" class="rpos-ctrl-btn ${presetClass}" data-action="open-preset" title="Seleccionar modalidad de servicio" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                            ${this.escape(presetLabel)}
                        </button>
                        <button type="button" class="rpos-ctrl-btn" data-action="clear-current-order" ${(hasActiveLines || this.currentOrder.name) ? "" : "disabled"} title="${(hasActiveLines || this.currentOrder.name) ? "Vaciar los productos de la cuenta actual" : "La cuenta ya está vacía"}">
                            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
                        </button>
                        <button type="button" class="rpos-ctrl-btn is-command ${pendingLines.length ? "has-pending" : ""}" data-action="open-command-modal" ${hasActiveLines ? "" : "disabled"} title="${hasActiveLines ? "Comandar: imprimir comandas de cocina o barra por estación" : "Agrega platillos a la cuenta antes de comandar"}">
                            🖨 Comandar${pendingLines.length ? ` (${pendingLines.length})` : ""}
                        </button>
                        <button type="button" class="rpos-ctrl-btn" data-action="open-actions-modal" title="Más acciones de la orden">
                            ⋮
                        </button>
                    </div>

                    <div class="rpos-numpad">
                        <button type="button" class="rpos-key" data-key="1">1</button>
                        <button type="button" class="rpos-key" data-key="2">2</button>
                        <button type="button" class="rpos-key" data-key="3">3</button>
                        <button type="button" class="rpos-key ${this.numpadMode === "qty" ? "is-mode-active" : ""}" data-mode="qty">Cant.</button>
                        <button type="button" class="rpos-key" data-key="4">4</button>
                        <button type="button" class="rpos-key" data-key="5">5</button>
                        <button type="button" class="rpos-key" data-key="6">6</button>
                        <button type="button" class="rpos-key ${this.numpadMode === "disc" ? "is-mode-active" : ""}" data-mode="disc" ${(this.getRposConfig().allow_line_discount === 0 || !this.canInvoice()) ? 'disabled style="opacity:0.4;cursor:not-allowed;" title="Descuento por línea no habilitado para este rol"' : ""}>%</button>
                        <button type="button" class="rpos-key" data-key="7">7</button>
                        <button type="button" class="rpos-key" data-key="8">8</button>
                        <button type="button" class="rpos-key" data-key="9">9</button>
                        <button type="button" class="rpos-key ${this.numpadMode === "price" ? "is-mode-active" : ""}" data-mode="price" ${this.canInvoice() ? "" : 'disabled style="opacity:0.4;cursor:not-allowed;" title="Cambio de precio no habilitado para este rol"'}>Precio</button>
                        <button type="button" class="rpos-key is-sign" data-key="+/-">+/-</button>
                        <button type="button" class="rpos-key" data-key="0">0</button>
                        <button type="button" class="rpos-key is-decimal" data-key=".">,</button>
                        <button type="button" class="rpos-key is-back" data-key="BACK">⌫</button>
                    </div>

                    <div class="rpos-bottom-actions">
                        ${pendingGroupEntries.length ? `
                            <button type="button" class="rpos-bottom-btn is-plum" data-action="send-kds" style="grid-column:span 2;flex-direction:row;justify-content:space-between;padding:8px 14px;background:#2F8500;border-color:#236600;">
                                <span style="font-size:15px;font-weight:800;">Enviar</span>
                                <span class="rpos-send-groups">
                                    ${pendingGroupRows.map(([grpName, grpCnt]) => `
                                        <span class="rpos-send-group" title="${this.escape(grpName)}">
                                            <span>${this.escape(grpName)}</span>
                                            <strong>${grpCnt}</strong>
                                        </span>
                                    `).join("")}
                                </span>
                            </button>
                        ` : (this.getPermissions().can_manage_tables ? `
                            <button type="button" class="rpos-bottom-btn is-plum" data-action="assign-table">
                                <span>Asignar</span>
                                <span>mesa</span>
                            </button>
                            <button type="button" class="rpos-bottom-btn is-plum" data-action="assign-account">
                                <span>Asignar</span>
                                <span>cuenta</span>
                            </button>
                        ` : "")}
                        ${this.canInvoice() ? `
                        <button type="button" class="rpos-bottom-btn is-pay ${hasActiveLines ? "has-items" : ""}" data-action="open-payment-modal" ${hasActiveLines ? "" : 'disabled title="Agrega al menos un platillo a la cuenta antes de cobrar"'}>
                            <span>Pago</span>
                        </button>
                        ` : ""}
                    </div>
                </aside>

                <!-- Right Categories & Products -->
                <section class="rpos-catalog-pane">
                    ${(() => {
                const rposCfg = this.getRposConfig();
                const showCatImgs = rposCfg.show_category_images !== 0;
                const showProdImgs = rposCfg.show_product_images !== 0;
                const allowCatSearch = rposCfg.allow_category_search !== 0;
                const catTerm = (this.categorySearch || "").trim().toLowerCase();
                const visibleCats = allowCatSearch && catTerm
                    ? categories.filter(c => (c.label || c.name || "").toLowerCase().includes(catTerm))
                    : categories;
                const renderItemCard = (item) => {
                    const inCartQty = qtyByItem[item.item_code] || 0;
                    const hasPhoto = showProdImgs && Boolean(item.image);
                    const priceTxt = this.formatDisplayItemPrice(item);
                    return `
                                <div class="rpos-prod-card ${hasPhoto ? "has-photo" : ""}" role="button" tabindex="0"
                                     data-item-code="${this.escape(item.item_code)}"
                                     style="border-bottom-color:${this.escape(item.color || "#EC4899")};">
                                    ${hasPhoto ? `
                                        <div class="rpos-prod-photo-frame">
                                            <img class="rpos-prod-photo" src="${this.escape(item.image)}" alt="${this.escape(item.item_name)}">
                                        </div>
                                        <div class="rpos-prod-photo-overlay">
                                            <div class="rpos-prod-title">${this.escape(item.item_name)}</div>
                                            <div class="rpos-prod-price">${priceTxt}</div>
                                        </div>
                                    ` : `
                                        <div class="rpos-prod-title">${this.escape(item.item_name)}</div>
                                        <div class="rpos-prod-price">${priceTxt}</div>
                                    `}
                                    ${inCartQty > 0 ? `<span class="rpos-prod-qty-badge">${Number(inCartQty).toLocaleString("es-HN")}</span>` : ""}
                                </div>
                            `;
                };

                let productsHtml = "";
                if (rposCfg.group_by_category && this.selectedCategory === "ALL" && filteredItems.length) {
                    const grouped = {};
                    filteredItems.forEach(it => {
                        const grp = it.item_group || "Otros";
                        (grouped[grp] = grouped[grp] || []).push(it);
                    });
                    productsHtml = Object.entries(grouped).map(([grpName, grpItems]) => `
                                <div class="rpos-cat-group-block" style="grid-column:1 / -1;">
                                    <div style="font-size:13px;font-weight:800;color:var(--rpos-ink-blue, #002456);padding:6px 4px;border-bottom:2px solid #a4ce87;margin-bottom:8px;">${this.escape(grpName)}</div>
                                    <div class="rpos-products-grid" style="padding:0;">
                                        ${grpItems.map(renderItemCard).join("")}
                                    </div>
                                </div>
                            `).join("");
                } else {
                    productsHtml = filteredItems.map(renderItemCard).join("");
                }

                return `
                            <div class="rpos-categories-bar">
                                ${allowCatSearch ? `
                                    <input type="search"
                                           class="rpos-cat-search-input"
                                           data-category-search
                                           aria-label="Buscar categoría"
                                           placeholder="Buscar categoría..."
                                           value="${this.escape(this.categorySearch || "")}"
                                           style="min-width:140px;max-width:170px;height:40px;padding:0 10px;border:1px solid var(--rpos-line, #cbd5e1);border-radius:8px;font-size:12.5px;background:var(--rpos-surface, #ffffff);color:var(--rpos-text, #0f172a);">
                                ` : ""}
                                <button type="button"
                                        class="rpos-cat-card ${this.selectedCategory === "ALL" ? "is-active" : ""}"
                                        data-cat="ALL"
                                        style="background:var(--rpos-fill, #e2e8f0);color:var(--rpos-text, #0f172a);">
                                    <span>Todos</span>
                                </button>
                                ${visibleCats.map(cat => `
                                    <button type="button"
                                            class="rpos-cat-card ${this.selectedCategory === cat.name ? "is-active" : ""}"
                                            data-cat="${this.escape(cat.name)}"
                                            style="background:${this.escape(cat.color || "#2F8500")};">
                                        ${showCatImgs && cat.image ? `<img class="rpos-cat-photo" src="${this.escape(cat.image)}" alt="${this.escape(cat.label)}">` : ""}
                                        <span>${this.escape(cat.label)}</span>
                                    </button>
                                `).join("")}
                            </div>

                            <div class="rpos-products-grid">
                                ${productsHtml}
                            </div>
                        `;
            })()}
                </section>

                <!-- Phone only: switch between the products and the account -->
                <button type="button" class="rpos-ticket-toggle" data-action="toggle-ticket">
                    <span>${this.ticketOpen ? "‹ Seguir agregando" : `Ver cuenta (${productCount.toLocaleString("es-HN")})`}</span>
                    <strong>${this.formatMoney(this.currentOrder.grand_total)}</strong>
                </button>
            </div>
        `;
    }

    formatOrderDateTime(creationStr) {
        // Frappe's own date format and "today", as in every Desk list.
        if (!creationStr) return { dateLabel: "Hoy", timeLabel: frappe.datetime.now_time().slice(0, 5) };
        const [datePart, timePart = ""] = String(creationStr).trim().split(" ");
        const dateLabel = datePart === frappe.datetime.get_today() ? "Hoy" : frappe.datetime.str_to_user(datePart);
        return { dateLabel, timeLabel: timePart.slice(0, 5) };
    }

    formatScheduledRowInfo(schedStr) {
        const raw = String(schedStr || "").trim();
        if (!raw) return { dateLine: "", timeLine: "", remainingLabel: "" };
        if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(raw)) {
            const [datePart, timePart] = raw.split(/\s+/);
            const [y, m, d] = datePart.split("-").map(Number);
            const [hh, mm] = timePart.split(":").map(Number);
            const target = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0);
            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const targetDay = new Date(y, (m || 1) - 1, d || 1);
            const diffDays = Math.round((targetDay - today) / 86400000);
            const diffMins = Math.round((target - now) / 60000);
            let remainingLabel = "";
            if (diffDays === 1) {
                remainingLabel = "Queda 1 día";
            } else if (diffDays > 1) {
                remainingLabel = `Quedan ${diffDays} días`;
            } else if (diffMins > 60) {
                remainingLabel = `En ${Math.round(diffMins / 60)} h`;
            } else if (diffMins > 0) {
                remainingLabel = `En ${diffMins} min`;
            }
            return {
                dateLine: `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`,
                timeLine: timePart.slice(0, 5),
                remainingLabel,
            };
        }
        return { dateLine: "", timeLine: raw, remainingLabel: "" };
    }

    formatOrderRowTitles(ord) {
        if (ord.is_draft_row) {
            return {
                title: ord.order_name || "Venta directa",
                sub: ord.reference_note || "En caja activa",
            };
        }
        const rawName = String(ord.name || "");
        // The same number the server gives an unnamed account (ORD-00210 -> 00210), as on the KDS and the ticket.
        const shortTicketNum = (rawName.match(/(\d+)$/) || [])[1] || rawName;
        const rawOrderName = String(ord.order_name || "").trim();
        const isGenericMesa = ord.table_label && (
            !rawOrderName ||
            rawOrderName.toLowerCase() === `mesa ${String(ord.table_label).toLowerCase()}` ||
            /^orden\s+\d+$/i.test(rawOrderName)
        );
        const isGenericOrder = !ord.table_label && /^orden\s+\d+$/i.test(rawOrderName);
        const title = isGenericMesa
            ? `T ${ord.table_label} - ${shortTicketNum}`
            : (isGenericOrder ? shortTicketNum : (rawOrderName || "Venta directa"));
        const sub = ord.reference_note || rawName;
        return { title, sub };
    }

    renderOrdenesView() {
        const rawOrders = [...(this.bootstrap?.orders || [])].sort((a, b) => {
            const ca = String(a.creation || "");
            const cb = String(b.creation || "");
            return ca.localeCompare(cb);
        });

        const hasSavedCurrent = Boolean(
            this.currentOrder?.name && rawOrders.some(o => o.name === this.currentOrder.name)
        );
        if (!hasSavedCurrent) {
            rawOrders.push({
                ...this.currentOrder,
                name: this.currentOrder?.name || "__DRAFT__",
                order_name: this.currentOrder?.order_name || "Venta directa",
                status: this.currentOrder?.status || "En curso",
                service_type: this.currentOrder?.service_type || this.defaultServiceType(),
                grand_total: this.currentOrder?.grand_total || 0,
                is_draft_row: !this.currentOrder?.name,
            });
        }

        const q = (this.orderSearch || "").trim().toLowerCase();

        const filtered = rawOrders.filter(ord => {
            if (this.orderStatusFilter !== "ALL" && ord.status !== this.orderStatusFilter) {
                return false;
            }
            if (this.orderServiceFilter !== "ALL" && ord.service_type !== this.orderServiceFilter) {
                return false;
            }
            if (q) {
                const titles = this.formatOrderRowTitles(ord);
                const hay = `${ord.name} ${ord.order_name} ${titles.title} ${titles.sub} ${ord.reference_note} ${ord.customer_name} ${ord.waiter_name} ${ord.table_label}`.toLowerCase();
                return hay.includes(q);
            }
            return true;
        });

        const selectedOrd = this.selectedOrderPreviewName
            ? (filtered.find(o => o.name === this.selectedOrderPreviewName) || null)
            : null;
        if (!selectedOrd && this.selectedOrderPreviewName) {
            this.selectedOrderPreviewName = "";
        }

        const totalFiltered = filtered.length;
        const pageSize = this.orderPageSize || 14;
        const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
        if (!this.orderPage || this.orderPage > totalPages) {
            this.orderPage = totalPages;
        }
        if (this.orderPage < 1) {
            this.orderPage = 1;
        }
        const startIdx = (this.orderPage - 1) * pageSize;
        const endIdx = Math.min(startIdx + pageSize, totalFiltered);
        const pageRows = filtered.slice(startIdx, endIdx);
        const rangeLabel = totalFiltered ? `${startIdx + 1}-${endIdx} / ${totalFiltered}` : `0-0 / 0`;
        const activeOrderKey = this.selectedOrderPreviewName || (this.currentOrder?.name || "__DRAFT__");

        return `
            <div class="rpos-orders-view ${selectedOrd ? "" : "is-list-only"}">
                <div class="rpos-orders-main">
                    <div class="rpos-orders-toolbar">
                        <div class="rpos-orders-search-group">
                            <span class="rpos-orders-search-icon" aria-hidden="true">
                                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                            </span>
                            <input type="search" class="form-control rpos-order-search" aria-label="Buscar órdenes" placeholder="Buscar órdenes..." value="${this.escape(this.orderSearch)}">
                            <select class="form-control rpos-order-status-select" aria-label="Estado de orden">
                                <option value="En curso" ${this.orderStatusFilter === "En curso" ? "selected" : ""}>Activo</option>
                                <option value="Facturada" ${this.orderStatusFilter === "Facturada" ? "selected" : ""}>Facturadas</option>
                                <option value="Cancelada" ${this.orderStatusFilter === "Cancelada" ? "selected" : ""}>Canceladas</option>
                                <option value="ALL" ${this.orderStatusFilter === "ALL" ? "selected" : ""}>Todas</option>
                            </select>
                        </div>
                        <div class="rpos-orders-toolbar-right">
                            <div class="rpos-orders-srv-tabs" role="group" aria-label="Filtrar por modalidad">
                                <button type="button" class="rpos-area-tab ${this.orderServiceFilter === "Comer en el local" ? "is-active" : ""}" data-ord-srv="Comer en el local">Comer en el local</button>
                                <button type="button" class="rpos-area-tab ${this.orderServiceFilter === "Para llevar" ? "is-active" : ""}" data-ord-srv="Para llevar">Para llevar</button>
                                <button type="button" class="rpos-area-tab ${this.orderServiceFilter === "Entrega" ? "is-active" : ""}" data-ord-srv="Entrega">Entrega</button>
                            </div>
                            <div class="rpos-orders-pager">
                                <span class="rpos-orders-count">${rangeLabel}</span>
                                <div class="rpos-orders-pager-btns">
                                    <button type="button" class="rpos-pager-btn" data-ord-page="prev" ${this.orderPage <= 1 ? "disabled" : ""} aria-label="Página anterior">
                                        <svg viewBox="0 0 12 12" width="10" height="10" fill="currentColor"><path d="M8 2L3.5 6 8 10V2z"/></svg>
                                    </button>
                                    <button type="button" class="rpos-pager-btn" data-ord-page="next" ${this.orderPage >= totalPages ? "disabled" : ""} aria-label="Página siguiente">
                                        <svg viewBox="0 0 12 12" width="10" height="10" fill="currentColor"><path d="M4 2l4.5 4L4 10V2z"/></svg>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="rpos-orders-list">
                        ${pageRows.length ? pageRows.map(ord => {
            const dt = this.formatOrderDateTime(ord.creation);
            const titles = this.formatOrderRowTitles(ord);
            const custUpper = (ord.customer_name || "").trim().toUpperCase();
            const showCustName = Boolean(ord.customer_name && custUpper !== "CONSUMIDOR FINAL");
            const isHighlighted = activeOrderKey === ord.name;
            const showTakeoutProgress = ord.service_type === "Para llevar" || Boolean(ord.scheduled_time);
            const schedInfo = this.formatScheduledRowInfo(ord.scheduled_time);
            const custObj = (this.bootstrap?.customers || []).find(c => c.name === ord.customer);
            const custAddr = custObj?.address || "";
            return `
                                <div class="rpos-order-row ${isHighlighted ? "is-selected" : ""}" data-order-row="${this.escape(ord.name)}">
                                    <div class="rpos-ord-col-date">
                                        <div class="rpos-ord-date">${this.escape(dt.dateLabel)}</div>
                                        <div class="rpos-ord-time">${this.escape(dt.timeLabel)}</div>
                                    </div>
                                    <div class="rpos-ord-col-name">
                                        <div class="rpos-ord-title">${this.escape(titles.title)}</div>
                                        <div class="rpos-ord-sub">${this.escape(titles.sub)}</div>
                                    </div>
                                    <div class="rpos-ord-col-meta">
                                        ${showCustName ? `<div class="rpos-ord-cust">${this.escape(ord.customer_name)}</div>` : ""}
                                        <div class="rpos-ord-badges">
                                            <span class="rpos-service-pill" data-service="${this.escape(ord.service_type)}">${this.escape(ord.service_type)}</span>
                                            ${ord.table_label ? `<span class="rpos-table-badge">Mesa ${this.escape(ord.table_label)}</span>` : ""}
                                            ${(!ord.table_label && custAddr) ? `<span class="rpos-ord-address">${this.escape(custAddr)}</span>` : ""}
                                        </div>
                                    </div>
                                    <div class="rpos-ord-col-extra">
                                        ${ord.scheduled_time ? `
                                            <div style="font-size:11.5px;font-weight:700;color:var(--rpos-text, #0f172a);line-height:1.25;text-align:left;">
                                                ${schedInfo.dateLine ? `<div>${this.escape(schedInfo.dateLine)}</div>` : ""}
                                                <div>${this.escape(schedInfo.timeLine)}</div>
                                            </div>
                                        ` : ""}
                                        ${showTakeoutProgress ? `
                                            <div class="rpos-ord-takeout-ind" title="Estado de preparación / entrega" style="display:flex;flex-direction:column;align-items:center;min-width:90px;">
                                                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                                    <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
                                                    <line x1="3" y1="6" x2="21" y2="6"/>
                                                    <path d="M16 10a4 4 0 0 1-8 0"/>
                                                </svg>
                                                <span class="rpos-ord-takeout-bar" style="width:80px;height:4px;border-radius:999px;background:${schedInfo.remainingLabel ? "#e2e8f0" : "#2F8500"};margin-top:3px;"></span>
                                                ${schedInfo.remainingLabel ? `<span style="font-size:10.5px;font-weight:700;color:var(--rpos-ink-red, #9f1239);margin-top:2px;">${this.escape(schedInfo.remainingLabel)}</span>` : ""}
                                            </div>
                                        ` : ""}
                                    </div>
                                    <div class="rpos-ord-col-total">
                                        ${this.formatMoney(ord.grand_total)}
                                    </div>
                                    <div class="rpos-ord-col-status">
                                        <span class="rpos-ord-status-pill" data-status="${this.escape(ord.status)}">
                                            ${this.escape(ord.status)}
                                        </span>
                                    </div>
                                    <div class="rpos-ord-col-actions">
                                        ${!ord.is_draft_row ? `
                                            <button type="button" class="rpos-ord-act-btn is-info" data-action="order-info" data-order="${this.escape(ord.name)}" title="Detalles de la orden">i</button>
                                            ${ord.status === "En curso" ? `
                                                <button type="button" class="rpos-ord-act-btn is-trash" data-action="cancel-order-row" data-order="${this.escape(ord.name)}" title="Cancelar orden">
                                                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M9 3a1 1 0 0 0-1 1v1H4a1 1 0 1 0 0 2h1v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7h1a1 1 0 1 0 0-2h-4V4a1 1 0 0 0-1-1H9zm1 2h4v1h-4V5zm-1 5a1 1 0 1 1 2 0v7a1 1 0 1 1-2 0v-7zm4 0a1 1 0 1 1 2 0v7a1 1 0 1 1-2 0v-7z"/></svg>
                                                </button>
                                            ` : ""}
                                        ` : `
                                            <button type="button" class="rpos-ord-act-btn is-info" data-action="order-info" data-order="__DRAFT__" title="Detalles de la orden">i</button>
                                            <button type="button" class="rpos-ord-act-btn is-trash" data-action="reset-draft-order" title="Limpiar orden actual">
                                                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M9 3a1 1 0 0 0-1 1v1H4a1 1 0 1 0 0 2h1v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7h1a1 1 0 1 0 0-2h-4V4a1 1 0 0 0-1-1H9zm1 2h4v1h-4V5zm-1 5a1 1 0 1 1 2 0v7a1 1 0 1 1-2 0v-7zm4 0a1 1 0 1 1 2 0v7a1 1 0 1 1-2 0v-7z"/></svg>
                                            </button>
                                        `}
                                    </div>
                                </div>
                            `;
        }).join("") : `
                            <div style="padding:48px;text-align:center;color:var(--rpos-muted, #64748b);">No se encontraron órdenes con los filtros seleccionados.</div>
                        `}
                    </div>
                </div>

                ${selectedOrd ? `
                <aside class="rpos-ticket-pane">
                        <div class="rpos-ticket-header">
                            <button type="button" class="rpos-orders-back" data-nav="Órdenes">‹ Ver órdenes</button>
                            <div><strong>${this.escape(selectedOrd.order_name || "Venta directa")}</strong> ${!selectedOrd.is_draft_row ? `(${this.escape(selectedOrd.name)})` : ""}</div>
                            <div>${this.escape(selectedOrd.status)}</div>
                        </div>
                        <div class="rpos-ticket-lines">
                            ${(selectedOrd.items || []).length ? (selectedOrd.items || []).map(line => `
                                <div class="rpos-line">
                                    <div class="rpos-line-main">
                                        <span class="rpos-line-qty">${line.qty}</span>
                                        <span class="rpos-line-name">${this.escape(line.item_name)}</span>
                                        <span class="rpos-line-amount">${this.formatMoney(line.amount)}</span>
                                    </div>
                                    ${line.options_summary ? `<div class="rpos-line-sub">- ${this.escape(line.options_summary)}</div>` : ""}
                                    ${line.note ? `<div class="rpos-line-note">${this.escape(line.note)}</div>` : ""}
                                </div>
                            `).join("") : `
                                <div style="padding:36px 20px;text-align:center;color:var(--rpos-muted, #64748b);font-size:13px;">Esta orden aún no tiene platillos agregados.</div>
                            `}
                        </div>
                        <div class="rpos-totals-box">
                            <div class="rpos-totals-row"><span>Cliente</span><span>${this.escape(selectedOrd.customer_name)} ${selectedOrd.tax_id ? `(${this.escape(selectedOrd.tax_id)})` : ""}</span></div>
                            <div class="rpos-totals-row"><span>Subtotal</span><span>${this.formatMoney(selectedOrd.subtotal)}</span></div>
                            <div class="rpos-totals-row"><span>Impuestos (ISV)</span><span>${this.formatMoney(selectedOrd.tax_amount)}</span></div>
                            <div class="rpos-totals-row"><span>Servicio / Propina</span><span>${this.formatMoney(selectedOrd.tip_amount)}</span></div>
                            <div class="rpos-totals-row is-grand"><span>Total</span><span>${this.formatMoney(selectedOrd.grand_total)}</span></div>
                            ${selectedOrd.sales_invoice ? `<div class="rpos-totals-row" style="margin-top:6px;color:var(--rpos-ink-green, #16a34a);"><span>Factura SAR</span><span>${this.escape(selectedOrd.sales_invoice)}</span></div>` : ""}
                        </div>
                        <div style="padding:10px;display:grid;grid-template-columns:${selectedOrd.sales_invoice ? "1fr 1fr 1fr" : "1fr 1fr"};gap:8px;background:var(--rpos-soft, #f8fafc);border-top:1px solid var(--rpos-line, #e2e8f0);">
                            <button type="button" class="rpos-btn-secondary" data-action="${selectedOrd.is_draft_row ? "open-precuenta" : "preview-precuenta"}" data-order="${this.escape(selectedOrd.name)}">Ver Precuenta</button>
                            ${selectedOrd.sales_invoice ? `<button type="button" class="rpos-btn-green" data-action="reprint-sar-invoice" data-invoice="${this.escape(selectedOrd.sales_invoice)}" data-order="${this.escape(selectedOrd.name)}">🖨 Factura SAR</button>` : ""}
                            <button type="button" class="rpos-btn-primary" data-action="load-selected-order" data-order="${this.escape(selectedOrd.name)}">Cargar orden</button>
                        </div>
                </aside>
                ` : ""}
            </div>
        `;
    }
});
