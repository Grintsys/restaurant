/* Restaurant POS, part of restaurant_pos.bundle.js: clicks, number pad, realtime updates and saving the order. */
globalThis.LeafPosParts.push((Base) => class extends Base {

    bindEvents() {
        this.shell.querySelectorAll("[data-nav]").forEach(btn => {
            btn.addEventListener("click", () => {
                if (this.operationBusy) return;
                this.closeSplitView(false);
                this.activeTab = btn.dataset.nav;
                this.ticketOpen = false;
                if (this.activeTab === "Órdenes") {
                    this.selectedOrderPreviewName = "";
                }
                this.render();
            });
        });

        const prodSearch = this.shell.querySelector(".rpos-prod-search");
        if (prodSearch) {
            prodSearch.addEventListener("input", e => {
                this.productSearch = e.target.value;
                this.render();
                const input = this.shell.querySelector(".rpos-prod-search");
                if (input) {
                    input.focus();
                    input.setSelectionRange(input.value.length, input.value.length);
                }
            });
        }

        const catSearch = this.shell.querySelector("[data-category-search]");
        if (catSearch) {
            catSearch.addEventListener("input", e => {
                this.categorySearch = e.target.value;
                this.render();
                const input = this.shell.querySelector("[data-category-search]");
                if (input) {
                    input.focus();
                    input.setSelectionRange(input.value.length, input.value.length);
                }
            });
        }

        const ordSearch = this.shell.querySelector(".rpos-order-search");
        if (ordSearch) {
            ordSearch.addEventListener("input", e => {
                this.orderSearch = e.target.value;
                this.orderPage = 1;
                this.render();
                const input = this.shell.querySelector(".rpos-order-search");
                if (input) {
                    input.focus();
                    input.setSelectionRange(input.value.length, input.value.length);
                }
            });
        }

        const ordStatusSelect = this.shell.querySelector(".rpos-order-status-select");
        if (ordStatusSelect) {
            ordStatusSelect.addEventListener("change", e => {
                this.orderStatusFilter = e.target.value;
                this.orderPage = 1;
                this.render();
            });
        }

        this.shell.querySelectorAll("[data-ord-srv]").forEach(btn => {
            btn.addEventListener("click", () => {
                const targetSrv = btn.dataset.ordSrv;
                this.orderServiceFilter = this.orderServiceFilter === targetSrv ? "ALL" : targetSrv;
                this.orderPage = 1;
                this.render();
            });
        });

        this.shell.querySelectorAll("[data-ord-page]").forEach(btn => {
            btn.addEventListener("click", () => {
                if (btn.disabled) return;
                const dir = btn.dataset.ordPage;
                this.orderPage = Math.max(1, (this.orderPage || 1) + (dir === "next" ? 1 : -1));
                this.render();
            });
        });

        this.shell.querySelectorAll("[data-order-row]").forEach(row => {
            row.addEventListener("click", e => {
                if (e.target.closest("[data-action]")) return;
                this.selectedOrderPreviewName = row.dataset.orderRow;
                this.render();
            });
            row.addEventListener("dblclick", e => {
                if (e.target.closest("[data-action]")) return;
                const rowId = row.dataset.orderRow;
                if (rowId === "__DRAFT__") {
                    this.activeTab = "Caja";
                    this.render();
                    return;
                }
                const ord = (this.bootstrap?.orders || []).find(o => o.name === rowId);
                if (ord) this.loadOrderIntoCaja(ord);
            });
        });

        this.shell.querySelectorAll("[data-area]").forEach(btn => {
            btn.addEventListener("click", () => {
                this.selectedAreaName = btn.dataset.area;
                this.render();
            });
        });

        const posAreaSelect = this.shell.querySelector('[data-role="pos-area-select"]');
        if (posAreaSelect) {
            posAreaSelect.addEventListener("change", e => {
                this.selectedAreaName = e.target.value;
                this.render();
            });
        }

        this.shell.querySelectorAll("[data-cat]").forEach(btn => {
            btn.addEventListener("click", () => {
                this.selectedCategory = btn.dataset.cat;
                this.render();
            });
        });

        const bindActivate = (el, handler) => {
            el.addEventListener("click", handler);
            if (el.getAttribute("role") === "button") {
                el.addEventListener("keydown", e => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handler(e);
                    }
                });
            }
        };

        this.shell.querySelectorAll("[data-item-code]").forEach(card => {
            bindActivate(card, () => {
                const itemCode = card.dataset.itemCode;
                const item = (this.bootstrap?.items || []).find(i => i.item_code === itemCode);
                if (item) this.handleProductClick(item);
            });
        });

        this.shell.querySelectorAll("[data-line-idx]").forEach(lineEl => {
            bindActivate(lineEl, () => {
                this.selectedLineIndex = Number(lineEl.dataset.lineIdx);
                this.numpadBuffer = "";
                this.render();
            });
        });

        this.shell.querySelectorAll("[data-mode]").forEach(btn => {
            btn.addEventListener("click", () => {
                this.numpadMode = btn.dataset.mode;
                this.numpadBuffer = "";
                this.render();
            });
        });

        this.shell.querySelectorAll("[data-key]").forEach(btn => {
            btn.addEventListener("click", () => {
                this.handleNumpadKey(btn.dataset.key);
            });
        });

        this.shell.querySelectorAll("[data-action]").forEach(el => {
            const trigger = e => {
                e.stopPropagation();
                this.handleAction(el.dataset.action, el);
            };
            el.addEventListener("click", trigger);
            if (el.getAttribute("role") === "button") {
                el.addEventListener("keydown", e => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        trigger(e);
                    }
                });
            }
        });
    }

    handleAction(action, el) {
        if (action.startsWith("split-")) {
            if (this.operationBusy) return;
            if (action === "split-back") return this.closeSplitView();
            if (action === "split-retry") return this.refreshSplitQuote();
            if (action === "split-pay") return this.performSplit(true);
            if (action === "split-create") return this.performSplit(false);
            if (action === "split-transfer") return this.openTransferTableModal(true);
            if (action === "split-toggle") {
                const item = this.currentOrder.items.find(row => row.name === el.dataset.itemName);
                if (!item) return;
                const selected = this.splitSelection.get(item.name) || 0;
                return this.setSplitQuantity(item.name, selected >= Number(item.qty) ? 0 : Math.min(Number(item.qty), selected + 1));
            }
        }
        if (action === "new-order-modal") return this.openNewAccountModal();
        if (action === "assign-account") return this.openNewAccountModal({ editCurrent: true });
        if (action === "open-order-name-modal") return this.openOrderNameModal();
        if (action === "open-schedule-modal") return this.openScheduleModal();
        if (action === "apply-combo-suggestion") return this.applyDetectedCombo();
        if (action.startsWith("pay-screen-")) return this.handlePaymentScreenAction(action, el);
        if (action === "assign-table") {
            this.activeTab = "Mesas";
            this.render();
            return;
        }
        if (action === "toggle-ticket") {
            this.ticketOpen = !this.ticketOpen;
            this.render();
            return;
        }
        if (action === "open-preset") return this.openPresetModal();
        if (action === "open-customer-modal") return this.openCustomerModal();
        if (action === "open-note-modal") return this.openNoteModal();
        if (action === "open-tip-modal") return this.openTipModal();
        if (action === "open-actions-modal") return this.openActionsModal();
        if (action === "exit-current-order") return this.resetCajaForNextOrder();
        if (action === "open-precuenta") return this.openPrecuentaModal();
        if (action === "open-payment-modal") return this.openPaymentModal();
        if (action === "clear-current-order") return this.clearCurrentOrderContents();
        if (action === "open-command-modal") return this.openCommandModal();
        if (action === "send-kds") return this.sendToKdsOnly();
        if (action === "open-kds") {
            frappe.set_route("restaurant-kds");
            return;
        }
        if (action === "open-map-designer") {
            frappe.route_options = { area_name: this.selectedAreaName };
            frappe.set_route("restaurant-table-map");
            return;
        }
        if (action === "quick-table-number") return this.openQuickTableNumberModal();
        if (action === "shift-info" || action === "pos-menu") return this.openPosMenuModal();
        if (action === "click-map-table") {
            const tableName = el.dataset.table;
            if (!tableName) return;
            this.handleTableClick(tableName);
            return;
        }
        if (action === "load-selected-order") {
            const ordName = el.dataset.order;
            if (ordName === "__DRAFT__") {
                this.activeTab = "Caja";
                this.render();
                return;
            }
            const ord = (this.bootstrap?.orders || []).find(o => o.name === ordName);
            if (ord) this.loadOrderIntoCaja(ord);
            return;
        }
        if (action === "reset-draft-order") {
            const resetDraft = () => {
                this.currentOrder = this.createBlankOrder();
                this.selectedLineIndex = -1;
                this.selectedOrderPreviewName = "";
                this.render();
            };
            if ((this.currentOrder?.items || []).length > 0) {
                frappe.confirm("¿Deseas descartar los productos de la orden en borrador?", resetDraft);
            } else {
                resetDraft();
            }
            return;
        }
        if (action === "order-info") {
            const ordName = el.dataset.order;
            const ord = ordName === "__DRAFT__"
                ? this.currentOrder
                : (this.bootstrap?.orders || []).find(o => o.name === ordName);
            if (ord) this.openOrderInfoModal(ord);
            return;
        }
        if (action === "preview-precuenta") {
            const ordName = el.dataset.order;
            if (ordName) this.openPrecuentaModal(ordName);
            return;
        }
        if (action === "reprint-sar-invoice") {
            const invName = el.dataset.invoice;
            const ordName = el.dataset.order;
            const ord = (this.bootstrap?.orders || []).find(o => o.name === ordName) || { order_name: ordName };
            if (invName) {
                this.showInvoiceReceiptModal(
                    {
                        name: invName,
                        print_format: this.getActivePosProfileObj().print_format || "Ticket",
                    },
                    ord
                );
            }
            return;
        }
        if (action === "cancel-order-row") {
            const ordName = el.dataset.order;
            if (ordName) this.cancelOrderById(ordName);
        }
    }

    handleTableClick(tableName) {
        const currentArea = (this.bootstrap?.areas || []).find(a => a.name === this.selectedAreaName);
        const table = (currentArea?.tables || []).find(t => t.name === tableName);
        if (!table) return;

        if (table.active_order?.order_id) {
            const existing = (this.bootstrap?.orders || []).find(o => o.name === table.active_order.order_id);
            if (existing) {
                this.loadOrderIntoCaja(existing);
                return;
            }
        }
        this.openNewAccountModal({
            preselectedTable: table.name,
            preselectedTableLabel: table.table_number,
            preselectedArea: currentArea.name,
        });
    }

    async loadOrderIntoCaja(orderData) {
        if (orderData?.requires_pin_unlock) {
            const unlocked = await this.requestWaiterPinModal(orderData);
            if (!unlocked) return;
            orderData = unlocked;
        }
        this.closeSplitView(false);
        this.currentOrder = JSON.parse(JSON.stringify(orderData));
        this.syncTaxInclusive(this.currentOrder?.pos_profile);
        this.selectedLineIndex = (this.currentOrder.items?.length || 0) - 1;
        this.activeTab = "Caja";
        this.render();
    }

    handleProductClick(item) {
        if (this.canInvoice() && !this.bootstrap?.opening_shift) {
            this.openShiftDialog();
            return;
        }
        if (item.restaurant_options_enabled && item.option_groups?.length) {
            this.openDishOptionsModal(item);
            return;
        }
        this.addItemToCurrentOrder(item, []);
    }

    async addItemToCurrentOrder(item, selectedOptions = []) {
        const optKey = JSON.stringify(selectedOptions.map(o => o.option_label).sort());
        const existingIdx = (this.currentOrder.items || []).findIndex(
            row => row.item_code === item.item_code &&
                (row.kds_status || "Pendiente") === "Pendiente" &&
                JSON.stringify((row.selected_options || []).map(o => o.option_label).sort()) === optKey &&
                !row.note
        );
        const optionsRate = selectedOptions.reduce((sum, o) => sum + Number(o.additional_amount || 0), 0);
        const optionsSummary = selectedOptions
            .map(o => Number(o.additional_amount) > 0 ? `${o.option_label} (+${this.formatMoney(o.additional_amount)})` : o.option_label)
            .join(", ");

        if (existingIdx >= 0) {
            this.currentOrder.items[existingIdx].qty += 1;
            this.selectedLineIndex = existingIdx;
        } else {
            this.currentOrder.items.push({
                item_code: item.item_code,
                item_name: item.item_name,
                item_group: item.item_group,
                qty: 1,
                uom: item.uom || "Unidad",
                base_rate: Number(item.price || 0),
                options_rate: Number(optionsRate.toFixed(2)),
                discount_percentage: 0,
                rate: Number((Number(item.price || 0) + optionsRate).toFixed(2)),
                amount: Number((Number(item.price || 0) + optionsRate).toFixed(2)),
                tax_rate: Number(item.tax_rate ?? 15),
                selected_options: selectedOptions,
                options_summary: optionsSummary,
                note: "",
                command_station: item.command_station || "Cocina General",
                kds_status: "Pendiente",
            });
            this.selectedLineIndex = this.currentOrder.items.length - 1;
        }
        this.numpadBuffer = "";
        this.render();
        if (!(await this.persistCurrentOrderSilently())) return;
    }

    async requestCancelSentItem(lineIdx, cancelQty = null) {
        const line = this.currentOrder.items[lineIdx];
        if (!line || !this.currentOrder.name || !line.name) return;
        const qtyToCancel = cancelQty === null ? Number(line.qty) : Number(cancelQty);
        if (!Number.isFinite(qtyToCancel) || qtyToCancel <= 0) return;

        const itemLabel = `${qtyToCancel} x ${line.item_name || line.item_code} (Estado: ${line.kds_status})`;
        const orderLabel = this.currentOrder.order_name || this.currentOrder.name;
        const warningText = (line.kds_status === "Listo" || line.kds_status === "Entregado")
            ? `Atención: este platillo ya figura como "${line.kds_status}" en cocina.`
            : "";

        let payload = null;
        if (this.requiresSupervisorAuth()) {
            payload = await this.requestSupervisorAuthModal(
                "Cancelar producto enviado a cocina",
                "restaurant.pos.cancel_sent_order_item",
                {
                    order_name: this.currentOrder.name,
                    item_row_name: line.name,
                    cancel_qty: qtyToCancel,
                    expected_modified: this.currentOrder.modified || "",
                },
                {
                    orderLabel,
                    itemLabel,
                    warningText,
                    requireReason: true,
                }
            );
            if (!payload) return;
        } else {
            const reason = await new Promise(resolve => {
                frappe.prompt(
                    [{ fieldname: "reason", fieldtype: "Small Text", label: "Motivo de cancelación", reqd: 1 }],
                    vals => resolve((vals.reason || "").trim()),
                    `Cancelar producto (${this.escape(itemLabel)})`,
                    "Confirmar cancelación"
                );
            });
            if (!reason) return;
            const res = await frappe.call({
                method: "restaurant.pos.cancel_sent_order_item",
                type: "POST",
                args: {
                    order_name: this.currentOrder.name,
                    item_row_name: line.name,
                    cancel_qty: qtyToCancel,
                    reason,
                    expected_modified: this.currentOrder.modified || "",
                },
                freeze: true,
                freeze_message: "Cancelando producto...",
            });
            payload = res.message;
        }

        if (payload?.order) {
            this.currentOrder = payload.order;
            this.upsertOrderInBootstrap(payload.order);
        }
        if (payload?.areas) {
            this.bootstrap.areas = payload.areas;
        }
        this.numpadBuffer = "";
        this.recalculateLocalTotals();
        this.render();
        frappe.show_alert({
            message: "Producto cancelado y avisado a cocina (quedó anotado en la bitácora).",
            indicator: "orange",
        });
    }

    handleNumpadKey(key) {
        if (this.selectedLineIndex < 0 || !this.currentOrder.items[this.selectedLineIndex]) return;
        const line = this.currentOrder.items[this.selectedLineIndex];
        if (line.is_cancelled || line.kds_status === "Cancelado") {
            frappe.show_alert({ message: "Este producto ya fue cancelado.", indicator: "orange" });
            return;
        }
        const isSent = this.isSentToKitchenLine(line);

        if (key === "BACK") {
            this.numpadBuffer = this.numpadBuffer.slice(0, -1);
            if (!this.numpadBuffer) {
                if (this.numpadMode === "qty") {
                    if (isSent) {
                        this.requestCancelSentItem(this.selectedLineIndex);
                        return;
                    }
                    this.currentOrder.items.splice(this.selectedLineIndex, 1);
                    this.selectedLineIndex = Math.min(this.selectedLineIndex, this.currentOrder.items.length - 1);
                } else if (this.numpadMode === "disc") {
                    line.discount_percentage = 0;
                }
                this.render();
                this.persistCurrentOrderSilently();
                return;
            }
        } else if (key === "+/-") {
            return;
        } else {
            this.numpadBuffer += key;
        }

        const val = Number(this.numpadBuffer);
        if (!Number.isFinite(val)) return;

        if (this.numpadMode === "qty") {
            if (isSent && val > 0) {
                const currentQty = Number(line.qty);
                this.numpadBuffer = "";
                if (val < currentQty - 0.001) {
                    this.requestCancelSentItem(this.selectedLineIndex, Number((currentQty - val).toFixed(3)));
                } else if (val > currentQty + 0.001) {
                    frappe.show_alert({
                        message: "Platillo ya enviado a cocina. Agrega una nueva línea para unidades adicionales.",
                        indicator: "orange",
                    });
                }
                return;
            }
            if (val > 0) line.qty = val;
        } else if (this.numpadMode === "disc") {
            if (this.getRposConfig().allow_line_discount === 0 || !this.canInvoice()) {
                frappe.show_alert({ message: "Tu rol no tiene permiso para aplicar descuentos por línea.", indicator: "orange" });
                this.numpadMode = "qty";
                this.numpadBuffer = "";
                return;
            }
            line.discount_percentage = Math.min(100, Math.max(0, val));
        } else if (this.numpadMode === "price") {
            line.base_rate = Math.max(0, val);
        }
        this.render();
        this.persistCurrentOrderSilently();
    }

    bindRealtime() {
        if (this._realtimeBound || !window.frappe?.realtime?.on) return;
        this._onRealtimePosUpdate = (data) => {
            if (frappe.get_route()[0] !== "restaurant-pos") {
                this.unbindRealtime();
                return;
            }
            const activeBranch = this.bootstrap?.active_branch || "";
            if (activeBranch && data?.branch && data.branch !== activeBranch) {
                return;
            }
            if (this.realtimeDebounceTimer) {
                window.clearTimeout(this.realtimeDebounceTimer);
            }
            this.realtimeDebounceTimer = window.setTimeout(() => {
                this.realtimeDebounceTimer = null;
                this.handleRealtimeSync(data);
            }, 350);
        };
        frappe.realtime.on("restaurant_kds_update", this._onRealtimePosUpdate);
        this._realtimeBound = true;
    }

    unbindRealtime() {
        if (this.realtimeDebounceTimer) {
            window.clearTimeout(this.realtimeDebounceTimer);
            this.realtimeDebounceTimer = null;
        }
        if (this._realtimeBound && this._onRealtimePosUpdate && window.frappe?.realtime?.off) {
            frappe.realtime.off("restaurant_kds_update", this._onRealtimePosUpdate);
        }
        this._realtimeBound = false;
    }

    async handleRealtimeSync(data) {
        if (frappe.get_route()[0] !== "restaurant-pos") return;
        if (this.loading || this.operationBusy || this.bootstrapRefreshing) return;
        if (document.querySelector(".rpos-modal-backdrop")) return;
        const viewingOverview = this.activeTab === "Mesas" || this.activeTab === "Órdenes";
        const orderName = this.currentOrder?.name;
        const matchesCurrentOrder = Boolean(orderName && (!data?.order_name || data.order_name === orderName));
        if (!viewingOverview && !matchesCurrentOrder) return;
        this.bootstrapRefreshing = true;
        try {
            await this.loadBootstrap(false);
            if (frappe.get_route()[0] !== "restaurant-pos") return;
            if (matchesCurrentOrder && this.currentOrder?.name === orderName) {
                const updated = (this.bootstrap?.orders || []).find(o => o.name === orderName);
                if (updated) {
                    const hasLocalPending = (this.currentOrder.items || []).some(
                        it => !it.name && (it.kds_status || "Pendiente") === "Pendiente"
                    );
                    if (updated.status === "Facturada" || updated.status === "Cancelada") {
                        this.resetCajaForNextOrder();
                    } else if (!hasLocalPending && this.activeTab === "Caja") {
                        this.currentOrder = updated;
                    }
                }
            }
            if (viewingOverview || (matchesCurrentOrder && this.activeTab === "Caja")) {
                this.render();
            }
        } catch (e) {
            // Transient sync error is safely retried on next event or user action.
        } finally {
            this.bootstrapRefreshing = false;
        }
    }

    // Saves run one at a time. A change made while a save is in flight is kept on screen and sent
    // right after it with the new version token, so quick taps never collide or lose a product.
    persistCurrentOrderSilently() {
        if (!this.currentOrder.order_name && !this.currentOrder.items.length) return Promise.resolve(true);
        this.orderSavePending = true;
        if (!this.orderSaveRunning) this.orderSaveRunning = this.drainOrderSaves();
        return this.orderSaveRunning;
    }

    async drainOrderSaves() {
        let saved = true;
        try {
            while (this.orderSavePending && saved) {
                this.orderSavePending = false;
                saved = await this.saveCurrentOrderOnce();
            }
            return saved;
        } finally {
            this.orderSaveRunning = null;
        }
    }

    async saveCurrentOrderOnce() {
        const openingShift = this.bootstrap?.opening_shift?.name;
        const localOrder = this.currentOrder;
        const sentNames = new Set(localOrder.items.map(row => row.name).filter(Boolean));
        const unsavedRows = localOrder.items.filter(row => !row.name);
        try {
            const res = await frappe.call({
                method: "restaurant.pos.save_pos_order",
                args: { order: localOrder },
            });
            const saved = res.message?.order;
            if (!saved) return false;
            if (this.bootstrap?.opening_shift?.name !== openingShift
                || (saved.company && saved.company !== this.bootstrap?.company?.name)) {
                return false;
            }
            this.bootstrap.areas = res.message.areas || this.bootstrap.areas;
            this.upsertOrderInBootstrap(saved);
            if (this.currentOrder !== localOrder) return true;
            if (this.orderSavePending) {
                // Keep the newer local edits; take only the server identity they need for the next save.
                const { items: savedItems = [], ...header } = saved;
                savedItems.filter(row => !sentNames.has(row.name))
                    .forEach((row, index) => { if (unsavedRows[index]) unsavedRows[index].name = row.name; });
                Object.assign(localOrder, { name: header.name, modified: header.modified, order_name: header.order_name });
                return true;
            }
            this.currentOrder = saved;
            this.render();
            return true;
        } catch (e) {
            frappe.show_alert({
                message: "No se pudo guardar la cuenta en el servidor. Recarga o revisa tu conexión.",
                indicator: "orange",
            });
            return false;
        }
    }

    upsertOrderInBootstrap(orderObj) {
        if (!this.bootstrap) return;
        const list = this.bootstrap.orders || [];
        const idx = list.findIndex(o => o.name === orderObj.name);
        if (idx >= 0) list[idx] = orderObj;
        else list.unshift(orderObj);
        this.bootstrap.orders = list;
    }
});
