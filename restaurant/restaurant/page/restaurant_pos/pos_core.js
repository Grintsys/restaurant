/* Restaurant POS, part of restaurant_pos.bundle.js: state, configuration, permissions, totals and startup. */
globalThis.LeafPosParts = [];

globalThis.LeafRestaurantPOSBase = class LeafRestaurantPOSBase {
    constructor(wrapper) {
        this.wrapper = wrapper;
        this.page = frappe.ui.make_app_page({
            parent: wrapper,
            title: "LEAF RESTAURANT",
            single_column: true,
        });
        this.page.main.empty();
        if (this.page.page_form) this.page.page_form.hide();
        $(wrapper).find(".page-head").hide();

        this.activeTab = "Caja";
        // On a phone, Caja shows either the products or the account; wider screens show both.
        this.ticketOpen = false;
        this.selectedAreaName = "";
        this.selectedCategory = "ALL";
        this.productSearch = "";
        this.orderSearch = "";
        this.orderStatusFilter = "En curso";
        this.orderServiceFilter = "ALL";
        this.selectedOrderPreviewName = "";
        this.orderPage = 1;
        this.orderPageSize = 14;

        this.numpadMode = "qty";
        this.numpadBuffer = "";
        this.selectedLineIndex = -1;
        this.operationMode = null;
        this.operationContext = null;
        this.operationBusy = false;
        this.splitSelection = new Map();
        this.splitQuote = null;
        this.splitQuoteSequence = 0;
        this.splitQuoteTimer = null;
        this.splitAccountName = "";

        this.bootstrap = null;
        this.bootstrapRequestId = 0;
        this.taxInclusive = false;
        this.categorySearch = "";
        this.currentOrder = this.createBlankOrder();
        this.paymentScreenState = null;
        this.customerDisplayWindow = null;
        this.realtimeDebounceTimer = null;
        this._realtimeBound = false;
        this._onRealtimePosUpdate = null;
        this.bootstrapRefreshing = false;
        this.kdsSendBusy = false;
        this.payBusy = false;
        this.darkMode = false;
        try {
            this.darkMode = window.localStorage?.getItem("rpos_dark_mode") === "1";
        } catch (e) {
            this.darkMode = false;
        }

        this.shell = document.createElement("div");
        this.shell.className = `rpos-shell${this.darkMode ? " is-dark-mode" : ""}`;
        this.page.main[0].appendChild(this.shell);
    }

    getRposConfig() {
        return this.bootstrap?.rpos_config || {};
    }

    formatDisplayItemPrice(item) {
        const cfg = this.getRposConfig();
        const basePrice = Number(item?.price || 0);
        const taxRate = Number(item?.tax_rate ?? 15);
        const factor = 1 + Math.max(0, taxRate) / 100;
        const showTax = cfg.price_display_mode !== "Precio sin impuesto incluido";
        const includesTax = this.taxInclusive ?? this.syncTaxInclusive();
        if (includesTax === showTax) return this.formatMoney(basePrice);
        return this.formatMoney(showTax ? basePrice * factor : basePrice / factor);
    }

    escape(value) {
        return frappe.utils.escape_html(String(value == null ? "" : value));
    }

    formatMoney(amount) {
        // Native Frappe format with the POS Profile currency (symbol and number format from Currency).
        return format_currency(Number(amount || 0), this.getActivePosProfileObj().currency || "HNL", 2);
    }

    getPermissions() {
        // Until the server bootstrap arrives, show the least privileged POS; the server enforces every action anyway.
        return this.bootstrap?.permissions || {
            can_invoice: false,
            is_waiter_only: true,
            is_cashier_only: false,
            is_direct_cashier: false,
            can_manage_tables: false,
            can_create_accounts: false,
            can_access_backend: false,
            is_supervisor: false,
            requires_supervisor_auth: true,
            linked_waiter: null,
        };
    }

    canInvoice() {
        return Boolean(this.getPermissions().can_invoice);
    }

    requiresSupervisorAuth() {
        return Boolean(this.getPermissions().requires_supervisor_auth);
    }

    isSentToKitchenLine(line) {
        if (!line) return false;
        if (line.is_cancelled || line.kds_status === "Cancelado") return false;
        return Boolean(line.kds_status && line.kds_status !== "Pendiente");
    }

    syncTaxInclusive(posProfileName = null) {
        const targetProfile = posProfileName || this.getActivePosProfileObj()?.name || "";
        if (targetProfile && Array.isArray(this.bootstrap?.pos_profiles)) {
            const matched = this.bootstrap.pos_profiles.find(p => p.name === targetProfile);
            if (matched && typeof matched.tax_inclusive === "boolean") {
                this.taxInclusive = matched.tax_inclusive;
                return this.taxInclusive;
            }
        }
        this.taxInclusive = Boolean(this.bootstrap?.tax_inclusive ?? false);
        return this.taxInclusive;
    }

    isCurrentCustomerExonerated() {
        const custName = this.currentOrder?.customer;
        if (!custName) return false;
        const cust = (this.bootstrap?.customers || []).find(c => c.name === custName);
        return String(cust?.tax_category || "").trim().toUpperCase() === "EXONERADO";
    }

    computeCheckoutPreviewBreakdown({ isExonerated = false, tipAmount = null, globalDiscountPct = 0 } = {}) {
        const effectiveTip = (tipAmount === null || tipAmount === undefined)
            ? this.roundMoney(Math.max(0, Number(this.currentOrder.tip_amount || 0)))
            : this.roundMoney(Math.max(0, Number(tipAmount || 0)));
        const discPct = Math.min(100, Math.max(0, Number(globalDiscountPct || 0)));
        const factor = 1 - discPct / 100;

        let baseSubtotal = this.roundMoney(this.currentOrder.subtotal || 0);
        let baseIsv15 = this.roundMoney(this.currentOrder.isv_15 || 0);
        let baseIsv18 = this.roundMoney(this.currentOrder.isv_18 || 0);
        let baseTaxAmount = this.roundMoney(this.currentOrder.tax_amount || 0);
        let grossBeforeDiscount = 0;

        if (isExonerated) {
            if (this.taxInclusive === true) {
                const activeItems = (this.currentOrder.items || []).filter(
                    row => !row.is_cancelled && row.kds_status !== "Cancelado"
                );
                if (activeItems.length) {
                    let exoSum = 0;
                    activeItems.forEach(row => {
                        const rawQty = Number(row.qty);
                        const qty = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;
                        const baseRate = Math.max(0, Number(row.base_rate ?? row.rate ?? 0));
                        const optRate = Math.max(0, Number(row.options_rate || 0));
                        const priceListRate = this.roundMoney(baseRate + optRate);
                        const lineDisc = Math.min(100, Math.max(0, Number(row.discount_percentage || 0)));
                        const taxRate = Number(row.tax_rate ?? 15);
                        if (lineDisc > 0 || taxRate <= 0 || priceListRate <= 0) {
                            const unitRate = this.roundMoney(priceListRate * (1 - lineDisc / 100));
                            exoSum += this.roundMoney(unitRate * qty);
                        } else {
                            const netRate = this.roundMoney(priceListRate / (1 + taxRate / 100));
                            exoSum += this.roundMoney(netRate * qty);
                        }
                    });
                    baseSubtotal = this.roundMoney(exoSum);
                }
            }
            baseIsv15 = 0;
            baseIsv18 = 0;
            baseTaxAmount = 0;
            grossBeforeDiscount = this.roundMoney(baseSubtotal + effectiveTip);
        } else {
            const orderGrossExTip = this.taxInclusive === true
                ? this.roundMoney(Number(this.currentOrder.grand_total || 0) - Number(this.currentOrder.tip_amount || 0))
                : this.roundMoney(baseSubtotal + baseTaxAmount);
            grossBeforeDiscount = this.roundMoney(orderGrossExTip + effectiveTip);
        }

        const grandTotal = this.roundMoney(grossBeforeDiscount * factor);
        const discountAmount = this.roundMoney(grossBeforeDiscount - grandTotal);
        const subtotal = this.roundMoney(baseSubtotal * factor);
        const isv15 = isExonerated ? 0 : this.roundMoney(baseIsv15 * factor);
        const isv18 = isExonerated ? 0 : this.roundMoney(baseIsv18 * factor);
        const taxAmount = isExonerated ? 0 : this.roundMoney(isv15 + isv18);

        return {
            subtotal,
            isv15,
            isv18,
            taxAmount,
            tipAmount: effectiveTip,
            discountPct: discPct,
            discountAmount,
            grandTotal,
        };
    }

    getCheckoutPreviewTotal(state) {
        return this.computeCheckoutPreviewBreakdown({
            isExonerated: this.isCurrentCustomerExonerated(),
            globalDiscountPct: state?.globalDiscountPct || 0,
        }).grandTotal;
    }

    async submitCheckout(args) {
        const method = "restaurant.pos.pay_and_invoice_order";
        try {
            return await frappe.call({
                method,
                args,
                freeze: true,
                freeze_message: "Emitiendo la factura y registrando el pago...",
            });
        } catch (error) {
            const errorType = error?.responseJSON?.exc_type || error?.exc_type;
            if (errorType !== "DiscountApprovalRequired") throw error;
            const result = await this.requestSupervisorAuthModal("Descuento sobre el límite", method, args, {
                requirePin: this.requiresSupervisorAuth(),
                reasonLabel: "Motivo del descuento",
            });
            return result ? { message: result } : null;
        }
    }

    requestSupervisorAuthModal(actionLabel, method, extraArgs = {}, options = {}) {
        const requireReason = options.requireReason !== false;
        const requirePin = options.requirePin !== false;
        const orderLabel = options.orderLabel || this.currentOrder?.order_name || extraArgs.order_name || "Orden actual";
        const itemLabel = options.itemLabel || "";
        const requester = frappe.session.user || "";
        const warningBanner = options.warningText
            ? `<div style="background:#FEE2E2;border:1px solid #EF4444;border-radius:8px;padding:8px 12px;margin-bottom:10px;color:#991B1B;font-size:12.5px;">${this.escape(options.warningText)}</div>`
            : "";
        return new Promise(resolve => {
            const backdrop = this.createModal(
                "Autorización de supervisor requerida",
                `
                    <div style="background:#FEF3C7;border:1px solid #F59E0B;border-radius:8px;padding:10px 12px;margin-bottom:12px;color:#92400E;font-size:13px;">
                        Esta operación requiere autorización de un supervisor. Ingrese el código de seguridad para continuar.
                    </div>
                    ${warningBanner}
                    <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:10px 12px;margin-bottom:12px;font-size:12.5px;color:#334155;display:grid;gap:4px;">
                        <div><strong>Operación solicitada:</strong> ${this.escape(actionLabel)}</div>
                        <div><strong>Cuenta u orden afectada:</strong> ${this.escape(orderLabel)}</div>
                        ${itemLabel ? `<div><strong>Producto afectado:</strong> ${this.escape(itemLabel)}</div>` : ""}
                        <div><strong>Usuario solicitante:</strong> ${this.escape(requester)}</div>
                    </div>
                    <div class="rpos-field">
                        <label for="rpos-sup-pin">PIN o código de supervisor *</label>
                        <input id="rpos-sup-pin" type="password" data-sup-pin autocomplete="new-password" placeholder="Ingresa el PIN o código del supervisor">
                    </div>
                    <div class="rpos-field">
                        <label for="rpos-sup-reason">${this.escape(options.reasonLabel || "Motivo de cancelación")} ${requireReason ? "*" : "(opcional)"}</label>
                        <input id="rpos-sup-reason" type="text" data-sup-reason maxlength="180" placeholder="Ej. Error de digitación, solicitud del cliente...">
                    </div>
                `,
                `
                    <button type="button" class="rpos-btn-secondary" data-sup-cancel>Cancelar</button>
                    <button type="button" class="rpos-btn-primary" data-sup-confirm>Autorizar</button>
                `,
                "500px"
            );

            let settled = false;
            const finish = (val) => {
                if (settled) return;
                settled = true;
                resolve(val);
            };

            backdrop.querySelector("[data-sup-cancel]").addEventListener("click", () => {
                backdrop.remove();
                finish(null);
            });
            backdrop.querySelectorAll("[data-modal-close]").forEach(btn => {
                btn.addEventListener("click", () => finish(null));
            });

            const pinInput = backdrop.querySelector("[data-sup-pin]");
            const reasonInput = backdrop.querySelector("[data-sup-reason]");
            if (!requirePin) pinInput.closest(".rpos-field").hidden = true;
            setTimeout(() => pinInput?.focus(), 60);

            backdrop.querySelector("[data-sup-confirm]").addEventListener("click", async () => {
                const supervisorPin = pinInput.value;
                const reason = reasonInput.value.trim();
                if (requirePin && !supervisorPin) {
                    frappe.msgprint("Ingresa el PIN o código de seguridad del supervisor.");
                    pinInput.focus();
                    return;
                }
                if (requireReason && !reason) {
                    frappe.msgprint("Debes ingresar el motivo de la operación.");
                    reasonInput.focus();
                    return;
                }
                try {
                    const res = await frappe.call({
                        method,
                        type: "POST",
                        args: {
                            ...extraArgs,
                            supervisor_user: "",
                            supervisor_pin: supervisorPin,
                            reason,
                        },
                        freeze: true,
                        freeze_message: "Validando autorización del supervisor...",
                    });
                    backdrop.remove();
                    finish(res.message || { authorized: true });
                } catch (err) {
                    pinInput.value = "";
                    pinInput.focus();
                }
            });
        });
    }

    requestWaiterPinModal(orderData) {
        const waiterLabel = orderData.waiter_name || orderData.waiter || "Mesero asignado";
        return new Promise(resolve => {
            const backdrop = this.createModal(
                "Cuenta Protegida por Mesero",
                `
                    <div style="background:#EFF6FF;border:1px solid #93C5FD;border-radius:8px;padding:10px 12px;margin-bottom:12px;color:#1E3A8A;font-size:13px;">
                        Esta cuenta está asignada a <strong>${this.escape(waiterLabel)}</strong>. Ingresa tu código/PIN de mesero para abrirla.
                    </div>
                    <div class="rpos-field">
                        <label for="rpos-waiter-pin">Código / PIN de ${this.escape(waiterLabel)} *</label>
                        <input id="rpos-waiter-pin" type="password" data-waiter-pin autocomplete="off" placeholder="Ingresa el PIN del mesero">
                    </div>
                `,
                `
                    <button type="button" class="rpos-btn-secondary" data-wpin-cancel>Cancelar</button>
                    <button type="button" class="rpos-btn-primary" data-wpin-confirm>Desbloquear cuenta</button>
                `,
                "440px"
            );

            let settled = false;
            const finish = (val) => {
                if (settled) return;
                settled = true;
                resolve(val);
            };

            backdrop.querySelector("[data-wpin-cancel]").addEventListener("click", () => {
                backdrop.remove();
                finish(null);
            });
            backdrop.querySelectorAll("[data-modal-close]").forEach(btn => {
                btn.addEventListener("click", () => finish(null));
            });

            const pinInput = backdrop.querySelector("[data-waiter-pin]");
            setTimeout(() => pinInput?.focus(), 60);

            backdrop.querySelector("[data-wpin-confirm]").addEventListener("click", async () => {
                const pin = pinInput.value;
                if (!pin) {
                    frappe.msgprint("Ingresa el PIN del mesero asignado.");
                    return;
                }
                try {
                    const res = await frappe.call({
                        method: "restaurant.pos.unlock_waiter_order",
                        type: "POST",
                        args: {
                            order_name: orderData.name,
                            pin,
                        },
                        freeze: true,
                        freeze_message: "Verificando PIN de mesero...",
                    });
                    const unlockedOrder = res.message?.order || orderData;
                    this.upsertOrderInBootstrap(unlockedOrder);
                    backdrop.remove();
                    finish(unlockedOrder);
                } catch (err) {
                    pinInput.value = "";
                    pinInput.focus();
                }
            });
        });
    }

    createBlankOrder(overrides = {}) {
        const profile = this.getActivePosProfileObj();
        if (this.bootstrap) {
            this.syncTaxInclusive(overrides?.pos_profile || profile.name);
        }
        const defaultCustomer = this.bootstrap?.customers?.[0] || {
            name: "CONSUMIDOR FINAL",
            customer_name: "CONSUMIDOR FINAL",
            tax_id: "",
        };
        const perms = this.getPermissions();
        const defaultWaiter = perms.linked_waiter
            ? perms.linked_waiter
            : (perms.is_waiter_only ? null : (this.bootstrap?.waiters?.[0] || null));
        return {
            name: "",
            order_name: "",
            reference_note: "",
            status: "En curso",
            service_type: this.defaultServiceType(),
            restaurant_area: this.selectedAreaName || "",
            restaurant_table: "",
            table_label: "",
            guests: 1,
            waiter: defaultWaiter ? defaultWaiter.name : "",
            waiter_name: defaultWaiter ? defaultWaiter.employee_name : "",
            customer: defaultCustomer.name,
            customer_name: defaultCustomer.customer_name || defaultCustomer.name,
            tax_id: defaultCustomer.tax_id || "",
            company: this.bootstrap?.company?.name || "",
            pos_profile: profile.name || "",
            pos_opening_shift: this.bootstrap?.opening_shift?.name || "",
            selling_price_list: profile.selling_price_list || "Venta estándar",
            kds_status: "Sin enviar",
            scheduled_time: "",
            customer_note: "",
            subtotal: 0,
            taxed_amount_15: 0,
            isv_15: 0,
            taxed_amount_18: 0,
            isv_18: 0,
            exempt_amount: 0,
            tax_amount: 0,
            tip_percentage: 0,
            tip_amount: 0,
            grand_total: 0,
            items: [],
            ...overrides,
        };
    }

    async onShow() {
        const routeOptions = frappe.route_options || {};
        frappe.route_options = null;
        if (Object.keys(routeOptions).length) this.pendingRouteOptions = routeOptions;
        if (this.loading) return;
        this.loading = true;
        this.showStartupState();
        try {
            await this.loadBootstrap();
            if (frappe.get_route()[0] !== "restaurant-pos") return;
            const options = this.pendingRouteOptions || {};
            this.pendingRouteOptions = null;
            if (options.tab && ["Mesas", "Caja", "Órdenes"].includes(options.tab)) {
                this.activeTab = options.tab;
            }
            if (options.area_name) this.selectedAreaName = options.area_name;
            if (options.order_name) {
                const existing = (this.bootstrap.orders || []).find(order => order.name === options.order_name);
                if (existing) this.loadOrderIntoCaja(existing);
            }
            this.render();
            this.bindRealtime();
            this.setupIdleWallpaperManager();
            if (this.canInvoice() && !this.bootstrap.opening_shift) this.openShiftDialog();
            else if (options.open_new_account) this.openNewAccountModal();
        } catch (error) {
            if (frappe.get_route()[0] === "restaurant-pos") this.showStartupState(true);
        } finally {
            this.loading = false;
        }
    }

    showStartupState(failed = false) {
        if (!failed) {
            this.shell.innerHTML = `
                <section class="rpos-startup" role="status" aria-live="polite" aria-busy="true" aria-label="Cargando">
                    <img class="leaf-loader-img" src="/assets/frappe/images/leaf.gif" alt="" aria-hidden="true" style="width:68px;height:68px;">
                </section>`;
            return;
        }
        this.shell.innerHTML = `
            <section class="rpos-startup" role="alert" aria-live="polite" aria-busy="false">
                <div class="rpos-startup-card">
                    <h1>No se pudo abrir el punto de venta</h1>
                    <p>Comprueba que el servidor esté disponible y vuelve a intentarlo. Tus órdenes guardadas se conservan.</p>
                    <div class="rpos-startup-actions">
                        <button type="button" class="rpos-btn-green" data-startup-retry>Reintentar</button>
                        <button type="button" class="rpos-btn-secondary" data-startup-back>Volver al restaurante</button>
                    </div>
                </div>
            </section>`;
        this.shell.querySelector("[data-startup-retry]")?.addEventListener("click", () => this.onShow());
        this.shell.querySelector("[data-startup-back]")?.addEventListener("click", () => {
            frappe.set_route("Workspaces", "Restaurante");
        });
    }

    async loadBootstrap(refreshCurrentOrder = true) {
        const requestId = ++this.bootstrapRequestId;
        const request = frappe.call({
            method: "restaurant.pos.get_pos_bootstrap",
        });
        // Frappe v14 does not forward a timeout option from frappe.call to AJAX.
        let timer;
        let response;
        try {
            response = await Promise.race([
                request,
                new Promise((resolve, reject) => {
                    timer = setTimeout(() => {
                        reject(new Error("Restaurant POS startup timed out"));
                        request.abort?.();
                    }, 20000);
                }),
            ]);
        } finally {
            clearTimeout(timer);
        }
        if (requestId !== this.bootstrapRequestId) return;
        if (!response?.message || ["items", "areas", "orders", "pos_profiles"].some(
            key => !Array.isArray(response.message[key])
        )) {
            throw new Error("Restaurant POS bootstrap data is incomplete");
        }
        const previous = this.bootstrap;
        this.bootstrap = response.message;
        const companyChanged = previous?.company?.name !== this.bootstrap.company?.name;
        if (companyChanged || !this.bootstrap.areas.some(area => area.name === this.selectedAreaName)) {
            this.selectedAreaName = this.bootstrap.areas[0]?.name || "";
        }
        if (!previous || companyChanged || previous.opening_shift?.name !== this.bootstrap.opening_shift?.name) {
            this.closeSplitView(false);
            this.operationContext = null;
            this.paymentScreenState = null;
            this.orderPage = 1;
            this.resetCajaForNextOrder(false);
        }
        if (!this.currentOrder.customer && this.bootstrap.customers?.length) {
            const c = this.bootstrap.customers[0];
            this.currentOrder.customer = c.name;
            this.currentOrder.customer_name = c.customer_name || c.name;
            this.currentOrder.tax_id = c.tax_id || "";
        }
        if (refreshCurrentOrder && this.currentOrder.name) {
            const refreshed = (this.bootstrap.orders || []).find(o => o.name === this.currentOrder.name);
            if (refreshed && refreshed.status === "En curso") {
                this.currentOrder = JSON.parse(JSON.stringify(refreshed));
            }
        }
        this.syncTaxInclusive(this.currentOrder?.pos_profile);
    }

    roundMoney(value, precision = 2) {
        const num = Number(value);
        if (!Number.isFinite(num) || num === 0) return 0;
        const factor = 10 ** precision;
        const sign = num < 0 ? -1 : 1;
        const scaled = Number((Math.abs(num) * factor).toFixed(8));
        const method =
            this.bootstrap?.rounding_method ||
            window.frappe?.boot?.sysdefaults?.rounding_method ||
            "Banker's Rounding (legacy)";
        if (method === "Banker's Rounding") {
            const floorVal = Math.floor(scaled);
            const dec = scaled - floorVal;
            const roundedInt = Math.abs(dec - 0.5) < 1e-8
                ? (floorVal % 2 === 0 ? floorVal : floorVal + 1)
                : Math.round(scaled);
            return (sign * roundedInt) / factor;
        }
        return (sign * Math.round(scaled)) / factor;
    }

    recalculateLocalTotals() {
        let rawSubtotal = 0;
        let taxed15 = 0;
        let taxed18 = 0;
        let exempt = 0;

        (this.currentOrder.items || []).forEach(row => {
            if (row.is_cancelled || row.kds_status === "Cancelado") {
                row.amount = 0;
                return;
            }
            const rawQty = Number(row.qty);
            const qty = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;
            const baseRate = Math.max(0, Number(row.base_rate ?? row.rate ?? 0));
            const optRate = Math.max(0, Number(row.options_rate || 0));
            const disc = Math.min(100, Math.max(0, Number(row.discount_percentage || 0)));
            const unitRate = this.roundMoney((baseRate + optRate) * (1 - disc / 100));
            const amount = this.roundMoney(qty * unitRate);
            row.qty = qty;
            row.base_rate = baseRate;
            row.options_rate = optRate;
            row.discount_percentage = disc;
            row.rate = unitRate;
            row.amount = amount;

            const taxRate = Number(row.tax_rate ?? 15);
            rawSubtotal += amount;
            if (Math.abs(taxRate - 15) < 0.01) {
                taxed15 += amount;
            } else if (Math.abs(taxRate - 18) < 0.01) {
                taxed18 += amount;
            } else {
                exempt += amount;
            }
        });

        if (this.taxInclusive === true) {
            // Mirror restaurant/orders/validation.py lines 331-360 when Sales Taxes Template has included_in_print_rate = 1.
            const taxedAmount15 = this.roundMoney(taxed15 / 1.15);
            const isv15 = this.roundMoney(taxed15 - taxedAmount15);
            const taxedAmount18 = this.roundMoney(taxed18 / 1.18);
            const isv18 = this.roundMoney(taxed18 - taxedAmount18);
            const exemptAmount = this.roundMoney(exempt);

            this.currentOrder.taxed_amount_15 = taxedAmount15;
            this.currentOrder.isv_15 = isv15;
            this.currentOrder.taxed_amount_18 = taxedAmount18;
            this.currentOrder.isv_18 = isv18;
            this.currentOrder.exempt_amount = exemptAmount;
            this.currentOrder.subtotal = this.roundMoney(taxedAmount15 + taxedAmount18 + exemptAmount);
            this.currentOrder.tax_amount = this.roundMoney(isv15 + isv18);
        } else {
            // Match ERPNext Sales Invoice taxes_and_totals on net prices: round once per accumulated tax rate.
            const roundedSubtotal = this.roundMoney(rawSubtotal);
            const roundedTaxed15 = this.roundMoney(taxed15);
            const roundedTaxed18 = this.roundMoney(taxed18);
            const isv15 = this.roundMoney(roundedTaxed15 * 0.15);
            const isv18 = this.roundMoney(roundedTaxed18 * 0.18);

            this.currentOrder.subtotal = roundedSubtotal;
            this.currentOrder.taxed_amount_15 = roundedTaxed15;
            this.currentOrder.isv_15 = isv15;
            this.currentOrder.taxed_amount_18 = roundedTaxed18;
            this.currentOrder.isv_18 = isv18;
            this.currentOrder.exempt_amount = this.roundMoney(exempt);
            this.currentOrder.tax_amount = this.roundMoney(isv15 + isv18);
        }

        const tipPct = Math.min(100, Math.max(0, Number(this.currentOrder.tip_percentage || 0)));
        const tipBase = this.taxInclusive === true ? this.roundMoney(rawSubtotal) : this.currentOrder.subtotal;
        if (tipPct > 0) {
            this.currentOrder.tip_amount = this.roundMoney(tipBase * (tipPct / 100));
        } else {
            this.currentOrder.tip_amount = Math.max(0, this.roundMoney(this.currentOrder.tip_amount || 0));
        }
        if (this.taxInclusive === true) {
            this.currentOrder.grand_total = this.roundMoney(rawSubtotal + this.currentOrder.tip_amount);
        } else {
            this.currentOrder.grand_total = this.roundMoney(
                this.currentOrder.subtotal + this.currentOrder.tax_amount + this.currentOrder.tip_amount
            );
        }
    }

    brandLeafLogoHtml() {
        const rawLogoSrc =
            document.querySelector(".navbar-brand .app-logo")?.getAttribute("src") ||
            frappe.boot?.app_logo_url ||
            "";
        const isDefaultFrappeLogo =
            !rawLogoSrc || rawLogoSrc.includes("frappe-framework-logo");
        const leafSvg = `
            <svg class="rpos-brand-leaf-svg" viewBox="0 0 36 36" width="28" height="28" xmlns="http://www.w3.org/2000/svg">
                <path d="M5 6 C18 5 28 11 30 24 C17 26 8 18 5 6 Z" fill="#4cbb17" stroke="#0f172a" stroke-width="2.2" stroke-linejoin="round"/>
                <path d="M5 6 C14 14 22 20 31 30" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>
                <path d="M13 13 L20 11 M17 17 L24 15 M14 15 L12 21 M19 19 L17 24" fill="none" stroke="#0f172a" stroke-width="1.7" stroke-linecap="round"/>
            </svg>
        `;
        if (!isDefaultFrappeLogo) {
            return `
                <img class="rpos-brand-logo-img" src="${this.escape(rawLogoSrc)}" alt="LEAF" onerror="this.style.display='none';this.nextElementSibling.style.display='block';">
                <span style="display:none;">${leafSvg}</span>
            `;
        }
        return leafSvg;
    }

    formatTopbarScheduleLabel() {
        const raw = String(this.currentOrder?.scheduled_time || "").trim();
        if (!raw) return "--:--";
        const match = raw.match(/(\d{2}:\d{2})/);
        return match ? match[1] : raw;
    }

    defaultServiceType() {
        // The preset marked "Por defecto" (Restaurant Order Preset.is_default), sent by the server.
        const preset = (this.bootstrap?.presets || []).find(p => Number(p.is_default));
        return preset?.preset_name || "Comer en el local";
    }

    currentPresetConfig() {
        const srv = this.currentOrder?.service_type || this.defaultServiceType();
        const presets = this.bootstrap?.presets || [];
        return presets.find(p => (p.preset_name || p.label) === srv) || {
            preset_name: srv,
            color_bg: srv === "Para llevar" ? "#fef0a6" : (srv === "Entrega" ? "#fcd5b5" : "#cce3fd"),
            color_border: srv === "Para llevar" ? "#eab308" : (srv === "Entrega" ? "#f97316" : "#3b82f6"),
            require_customer: srv === "Entrega" ? 1 : 0,
            enable_scheduling: srv !== "Comer en el local" ? 1 : 0,
            slot_interval_minutes: 20,
            schedule_start_time: "12:00",
            schedule_end_time: "22:00",
        };
    }

    detectApplicableCombo() {
        const items = this.currentOrder?.items || [];
        if (items.length < 2) return null;
        const catalog = this.bootstrap?.items || [];
        const combos = catalog.filter(it => it.is_combo && Array.isArray(it.option_groups) && it.option_groups.length);
        for (const combo of combos) {
            const matchedLineIndices = [];
            const chosenOptions = [];
            let allGroupsSatisfied = true;
            for (const grp of combo.option_groups) {
                // Only one line is matched per group, so a group that needs more is chosen in the dish options.
                if (Number(grp.min_selections || 0) > 1) {
                    allGroupsSatisfied = false;
                    break;
                }
                const opts = grp.options || [];
                const foundIdx = items.findIndex((line, lIdx) =>
                    !matchedLineIndices.includes(lIdx) &&
                    (line.kds_status || "Pendiente") === "Pendiente" &&
                    opts.some(o =>
                        (o.item_code && o.item_code === line.item_code) ||
                        String(o.option_label || "").toLowerCase() === String(line.item_name || "").toLowerCase()
                    )
                );
                if (foundIdx >= 0) {
                    matchedLineIndices.push(foundIdx);
                    const matchedOpt = opts.find(o =>
                        (o.item_code && o.item_code === items[foundIdx].item_code) ||
                        String(o.option_label || "").toLowerCase() === String(items[foundIdx].item_name || "").toLowerCase()
                    );
                    if (matchedOpt) chosenOptions.push({ ...matchedOpt, group_name: grp.group_name });
                } else if (Number(grp.min_selections || 0) > 0) {
                    allGroupsSatisfied = false;
                    break;
                }
            }
            if (allGroupsSatisfied && matchedLineIndices.length >= 2) {
                return { combo, matchedLineIndices, chosenOptions };
            }
        }
        return null;
    }

    async applyDetectedCombo() {
        const detected = this.detectApplicableCombo();
        if (!detected) return;
        const { combo, matchedLineIndices, chosenOptions } = detected;
        const sortedDesc = [...matchedLineIndices].sort((a, b) => b - a);
        for (const idx of sortedDesc) {
            if (this.currentOrder.items[idx].qty > 1) {
                this.currentOrder.items[idx].qty -= 1;
            } else {
                this.currentOrder.items.splice(idx, 1);
            }
        }
        await this.addItemToCurrentOrder(combo, chosenOptions);
        frappe.show_alert({ message: `Combo "${this.escape(combo.item_name)}" aplicado a la orden`, indicator: "green" });
    }
};
