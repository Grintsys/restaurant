/* Restaurant POS, part of restaurant_pos.bundle.js: dialogs that edit the order: shift, account, options, note, type, name, schedule, customer, guests, tip and actions. */
globalThis.LeafPosParts.push((Base) => class extends Base {

    createModal(title, bodyHtml, footerHtml, maxWidth = "620px") {
        const existing = document.querySelector(".rpos-modal-backdrop");
        if (existing) existing.remove();

        const backdrop = document.createElement("div");
        backdrop.className = "rpos-modal-backdrop";
        backdrop.innerHTML = `
            <div class="rpos-modal" style="max-width:${maxWidth};">
                <div class="rpos-modal-header">
                    <h3>${title}</h3>
                    <button type="button" class="rpos-icon-btn" data-modal-close>×</button>
                </div>
                <div class="rpos-modal-body">${bodyHtml}</div>
                ${footerHtml ? `<div class="rpos-modal-footer">${footerHtml}</div>` : ""}
            </div>
        `;
        backdrop.querySelectorAll("[data-modal-close]").forEach(btn => {
            btn.addEventListener("click", () => backdrop.remove());
        });
        document.body.appendChild(backdrop);
        return backdrop;
    }

    /* 1. POS opening dialog (same layout as the POS Awesome OpeningDialog) */
    openShiftDialog() {
        if (!this.canInvoice()) {
            frappe.show_alert({
                message: "Solo cajeros o supervisores pueden abrir turnos de caja.",
                indicator: "orange",
            });
            return;
        }
        const cashier = this.bootstrap?.cashier || { user: frappe.session.user, full_name: frappe.session.user };
        const profiles = this.bootstrap?.pos_profiles || [];
        const companies = (this.bootstrap?.companies && this.bootstrap.companies.length)
            ? this.bootstrap.companies
            : [...new Set(profiles.map(p => p.company).filter(Boolean))];
        const defaultCompany = this.bootstrap?.company?.name || companies[0] || "";

        const backdrop = this.createModal(
            `<span class="rpos-posa-title">Crear Turno de Apertura de POS</span>`,
            `
                <div class="rpos-posa-subtitle">
                    Cajero: <strong>${this.escape(cashier.full_name)}</strong> (${this.escape(cashier.user)})
                </div>
                <div class="rpos-field">
                    <label for="rpos-shift-company">Empresa *</label>
                    <select id="rpos-shift-company" data-shift-company>
                        ${companies.map(c => `<option value="${this.escape(c)}" ${c === defaultCompany ? "selected" : ""}>${this.escape(c)}</option>`).join("")}
                    </select>
                </div>
                <div class="rpos-field">
                    <label for="rpos-shift-profile">Perfil de Punto de Venta *</label>
                    <select id="rpos-shift-profile" data-shift-profile></select>
                </div>
                <div class="rpos-posa-table-wrap">
                    <table class="rpos-posa-table">
                        <thead>
                            <tr>
                                <th>Modo de Pago</th>
                                <th class="is-center">Monto de Apertura</th>
                            </tr>
                        </thead>
                        <tbody data-shift-payments-body></tbody>
                    </table>
                </div>
            `,
            `
                <button type="button" class="rpos-posa-btn-error" data-shift-exit>Cancelar</button>
                <button type="button" class="rpos-posa-btn-success" data-shift-open>Enviar</button>
            `,
            "600px"
        );

        const closeBtn = backdrop.querySelector(".rpos-modal-header [data-modal-close]");
        if (closeBtn) closeBtn.style.display = "none";

        const companySel = backdrop.querySelector("[data-shift-company]");
        const profileSel = backdrop.querySelector("[data-shift-profile]");
        const paymentsBody = backdrop.querySelector("[data-shift-payments-body]");

        const renderPaymentRows = (profileName) => {
            const prof = profiles.find(p => p.name === profileName) || profiles[0];
            const methods = prof?.payments?.length ? prof.payments : [{ mode_of_payment: "Efectivo" }];
            const curr = prof?.currency === "HNL" || !prof?.currency ? "L" : prof.currency;
            paymentsBody.innerHTML = methods.map(m => `
                <tr>
                    <td><strong>${this.escape(m.mode_of_payment)}</strong></td>
                    <td class="is-center">
                        <div class="rpos-posa-amount-input">
                            <span>${this.escape(curr)}</span>
                            <input type="number" step="0.01" min="0" value="0.00" data-open-mop="${this.escape(m.mode_of_payment)}" aria-label="Monto de apertura: ${this.escape(m.mode_of_payment)}">
                        </div>
                    </td>
                </tr>
            `).join("");
        };

        const renderProfilesForCompany = (comp) => {
            const matching = profiles.filter(p => !comp || p.company === comp);
            profileSel.innerHTML = matching.map(p => (
                `<option value="${this.escape(p.name)}">${this.escape(`${p.name} · ${p.branch || "Sin sucursal"}`)}</option>`
            )).join("");
            renderPaymentRows(profileSel.value);
        };

        companySel.addEventListener("change", () => renderProfilesForCompany(companySel.value));
        profileSel.addEventListener("change", () => renderPaymentRows(profileSel.value));
        renderProfilesForCompany(companySel.value);

        backdrop.querySelector("[data-shift-exit]").addEventListener("click", () => {
            backdrop.remove();
            frappe.set_route("Workspaces", "Restaurante");
        });

        const shiftOpenBtn = backdrop.querySelector("[data-shift-open]");
        shiftOpenBtn.addEventListener("click", async () => {
            if (shiftOpenBtn.disabled) return;
            const company = companySel.value;
            const profile = profileSel.value;
            const balanceDetails = [];
            paymentsBody.querySelectorAll("[data-open-mop]").forEach(inp => {
                balanceDetails.push({
                    mode_of_payment: inp.dataset.openMop,
                    amount: Math.max(0, Number(inp.value || 0)),
                });
            });
            if (!company || !profile || !balanceDetails.length) {
                frappe.msgprint("Selecciona una empresa y un perfil de Punto de Venta válido.");
                return;
            }
            const prevLabel = shiftOpenBtn.textContent;
            shiftOpenBtn.disabled = true;
            shiftOpenBtn.textContent = "Abriendo turno…";
            try {
                await frappe.call({
                    method: "restaurant.pos.open_pos_shift",
                    args: {
                        company,
                        pos_profile: profile,
                        balance_details: balanceDetails,
                    },
                    freeze: true,
                    freeze_message: "Abriendo turno de caja...",
                });
                backdrop.remove();
                frappe.show_alert({ message: "Turno de Punto de Venta abierto correctamente", indicator: "green" });
                await this.onShow();
            } finally {
                if (shiftOpenBtn.isConnected) {
                    shiftOpenBtn.disabled = false;
                    shiftOpenBtn.textContent = prevLabel;
                }
            }
        });
    }

    /* 2. Crear / Editar Cuenta u Orden */
    openNewAccountModal(opts = {}) {
        // Editing keeps the current account, saved or not, with its items.
        const isEdit = Boolean(opts.editCurrent);
        const waiters = this.bootstrap?.waiters || [];
        const customers = this.bootstrap?.customers || [];
        const areas = this.bootstrap?.areas || [];
        const allTables = [];
        areas.forEach(a => {
            (a.tables || []).forEach(t => {
                allTables.push({ ...t, area_label: a.area_name });
            });
        });

        const initialTable = opts.preselectedTable ?? (isEdit ? this.currentOrder.restaurant_table : "");
        const initialTableLabel = opts.preselectedTableLabel || "";
        const defaultName = isEdit
            ? this.currentOrder.order_name
            : (initialTableLabel ? `Mesa ${initialTableLabel}` : "");

        const perms = this.getPermissions();
        const linkedWaiterName = perms.linked_waiter?.name || "";
        const defaultWaiterVal = isEdit
            ? this.currentOrder.waiter
            : (linkedWaiterName || (perms.is_waiter_only ? "" : (waiters[0]?.name || "")));

        const DINE_IN = "Comer en el local";
        const initialService = isEdit ? (this.currentOrder.service_type || DINE_IN) : this.defaultServiceType();
        const backdrop = this.createModal(
            isEdit ? "Datos de la cuenta u orden" : "Abrir cuenta u orden",
            `
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                    <div class="rpos-field">
                        <label for="rpos-acc-service">Modalidad de servicio</label>
                        <select id="rpos-acc-service" data-acc-service>
                            ${[DINE_IN, "Para llevar", "Entrega"].map(s => `
                                <option value="${s}" ${initialService === s ? "selected" : ""}>${s}</option>
                            `).join("")}
                        </select>
                    </div>
                    <div class="rpos-field" data-acc-dine-in>
                        <label for="rpos-acc-table">Mesa asignada</label>
                        <select id="rpos-acc-table" data-acc-table>
                            <option value="">-- Sin mesa / Venta rápida --</option>
                            ${allTables.map(t => `
                                <option value="${this.escape(t.name)}" ${initialTable === t.name ? "selected" : ""}>
                                    Mesa ${this.escape(t.table_number)} · ${this.escape(t.area_label)} (${this.escape(t.status)})
                                </option>
                            `).join("")}
                        </select>
                    </div>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                    <div class="rpos-field">
                        <label for="rpos-acc-name">Nombre de la cuenta u orden</label>
                        <input id="rpos-acc-name" type="text" data-acc-name maxlength="140" placeholder="Vacío: la mesa o el número de la orden (ej. 00210)" value="${this.escape(defaultName)}">
                    </div>
                    <div class="rpos-field">
                        <label for="rpos-acc-waiter">Mesero que atenderá ${perms.is_waiter_only && !linkedWaiterName ? "(opcional)" : "*"}</label>
                        <select id="rpos-acc-waiter" data-acc-waiter ${linkedWaiterName ? "disabled" : ""}>
                            <option value="">-- Seleccionar mesero --</option>
                            ${waiters.map(w => `
                                <option value="${this.escape(w.name)}" ${defaultWaiterVal === w.name ? "selected" : ""}>
                                    ${this.escape(w.employee_name || w.name)}
                                </option>
                            `).join("")}
                        </select>
                    </div>
                </div>
                <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:12px;">
                    <div class="rpos-field">
                        <label for="rpos-acc-customer">Cliente *</label>
                        <select id="rpos-acc-customer" data-acc-customer>
                            ${customers.map(c => `
                                <option value="${this.escape(c.name)}" data-rtn="${this.escape(c.tax_id || "")}" ${(isEdit ? this.currentOrder.customer : customers[0]?.name) === c.name ? "selected" : ""}>
                                    ${this.escape(c.customer_name)} ${c.tax_id ? `· RTN: ${this.escape(c.tax_id)}` : ""}
                                </option>
                            `).join("")}
                        </select>
                    </div>
                    <div class="rpos-field">
                        <label for="rpos-acc-rtn">RTN del cliente (Control Fiscal SAR)</label>
                        <input id="rpos-acc-rtn" type="text" data-acc-rtn maxlength="60" placeholder="Ej. 08011999123456" value="${this.escape(isEdit ? this.currentOrder.tax_id : (customers[0]?.tax_id || ""))}">
                    </div>
                </div>
                <div style="display:grid;grid-template-columns:1.3fr 0.7fr;gap:12px;">
                    <div class="rpos-field">
                        <label for="rpos-acc-ref">Referencia (opcional)</label>
                        <input id="rpos-acc-ref" type="text" data-acc-ref maxlength="140" placeholder="Ej. Cumpleaños, terraza norte, ventana..." value="${this.escape(isEdit ? this.currentOrder.reference_note : "")}">
                    </div>
                    <div class="rpos-field" data-acc-dine-in>
                        <label for="rpos-acc-guests">Invitados</label>
                        <input id="rpos-acc-guests" type="number" min="1" max="200" data-acc-guests value="${isEdit ? (this.currentOrder.guests || 1) : 1}">
                    </div>
                </div>
            `,
            `
                <button type="button" class="rpos-btn-secondary" data-modal-close>Cancelar</button>
                <button type="button" class="rpos-btn-primary" data-acc-submit>${isEdit ? "Guardar cambios" : "Abrir cuenta u orden"}</button>
            `,
            "640px"
        );
        const serviceSel = backdrop.querySelector("[data-acc-service]");
        // Table and guests only apply to dine-in accounts.
        const toggleDineIn = () => {
            const dineIn = serviceSel.value === DINE_IN;
            backdrop.querySelectorAll("[data-acc-dine-in]").forEach(el => { el.style.display = dineIn ? "" : "none"; });
        };
        serviceSel.addEventListener("change", toggleDineIn);
        toggleDineIn();

        const custSel = backdrop.querySelector("[data-acc-customer]");
        const rtnInp = backdrop.querySelector("[data-acc-rtn]");
        custSel.addEventListener("change", () => {
            const opt = custSel.selectedOptions[0];
            if (opt && opt.dataset.rtn) rtnInp.value = opt.dataset.rtn;
        });

        const accSubmitBtn = backdrop.querySelector("[data-acc-submit]");
        accSubmitBtn.addEventListener("click", async () => {
            if (accSubmitBtn.disabled) return;
            const orderName = backdrop.querySelector("[data-acc-name]").value.trim();
            const payload = isEdit
                ? { ...this.currentOrder }
                : this.createBlankOrder();

            payload.order_name = orderName;
            payload.reference_note = backdrop.querySelector("[data-acc-ref]").value.trim();
            payload.waiter = backdrop.querySelector("[data-acc-waiter]").value;
            payload.service_type = serviceSel.value;
            payload.customer = custSel.value;
            payload.tax_id = rtnInp.value.trim();
            const dineIn = payload.service_type === DINE_IN;
            payload.restaurant_table = dineIn ? backdrop.querySelector("[data-acc-table]").value : "";
            payload.guests = dineIn ? Number(backdrop.querySelector("[data-acc-guests]").value || 1) : 1;

            const prevLabel = accSubmitBtn.textContent;
            accSubmitBtn.disabled = true;
            accSubmitBtn.textContent = "Guardando…";
            try {
                const res = await frappe.call({
                    method: "restaurant.pos.save_pos_order",
                    args: { order: payload },
                    freeze: true,
                    freeze_message: "Guardando cuenta...",
                });
                if (res.message?.order) {
                    this.currentOrder = res.message.order;
                    this.bootstrap.areas = res.message.areas || this.bootstrap.areas;
                    this.upsertOrderInBootstrap(this.currentOrder);
                    this.activeTab = "Caja";
                    backdrop.remove();
                    frappe.show_alert({ message: `Cuenta "${this.escape(this.currentOrder.order_name)}" lista`, indicator: "green" });
                    this.render();
                }
            } finally {
                if (accSubmitBtn.isConnected) {
                    accSubmitBtn.disabled = false;
                    accSubmitBtn.textContent = prevLabel;
                }
            }
        });
    }

    /* 3. Dish options, extras and combo modal */
    openDishOptionsModal(item) {
        const groups = item.option_groups || [];
        const selectionsByGroup = {};
        groups.forEach(g => {
            const defaults = (g.options || []).filter(o => o.is_default).slice(0, g.max_selections || 1);
            if (!defaults.length && g.min_selections > 0 && g.options?.length) {
                selectionsByGroup[g.name] = [g.options[0]];
            } else {
                selectionsByGroup[g.name] = defaults;
            }
        });

        const computeExtraTotal = () => {
            let extra = 0;
            Object.values(selectionsByGroup).forEach(list => {
                list.forEach(o => { extra += Number(o.additional_amount || 0); });
            });
            return extra;
        };

        const backdrop = this.createModal(
            `${this.escape(item.item_name)} | ${this.formatMoney(item.price)}`,
            `<div data-opt-container></div>`,
            `
                <div style="margin-right:auto;font-size:15px;font-weight:800;" data-opt-total-label></div>
                <button type="button" class="rpos-btn-primary" data-opt-confirm style="flex:1;">${item.is_combo ? "Agregar a la orden" : "Añadir"}</button>
                <button type="button" class="rpos-btn-secondary" data-modal-close style="flex:1;">Descartar</button>
            `,
            "680px"
        );

        const renderChoices = () => {
            const container = backdrop.querySelector("[data-opt-container]");
            container.innerHTML = groups.map(grp => {
                const chosen = selectionsByGroup[grp.name] || [];
                const badgeText = grp.min_selections > 0
                    ? `${grp.max_selections} Incluido / Requerido`
                    : `Hasta ${grp.max_selections}`;
                return `
                    <div class="rpos-opt-group">
                        <div class="rpos-opt-group-title">
                            <span>${this.escape(grp.group_name)}</span>
                            <span class="rpos-opt-group-badge">${this.escape(badgeText)}</span>
                        </div>
                        <div class="rpos-opt-choices">
                            ${(grp.options || []).map((opt, oIdx) => {
                    const isSel = chosen.some(c => c.option_label === opt.option_label);
                    return `
                                    <button type="button"
                                            class="rpos-opt-btn ${isSel ? "is-selected" : ""}"
                                            data-grp="${this.escape(grp.name)}"
                                            data-opt-idx="${oIdx}">
                                        <span>${this.escape(opt.option_label)}</span>
                                        ${Number(opt.additional_amount) > 0 ? `<span class="rpos-opt-extra-pill">+ ${this.formatMoney(opt.additional_amount)}</span>` : ""}
                                    </button>
                                `;
                }).join("")}
                        </div>
                    </div>
                `;
            }).join("");

            const total = Number(item.price || 0) + computeExtraTotal();
            backdrop.querySelector("[data-opt-total-label]").textContent = `Total: ${this.formatMoney(total)}`;

            container.querySelectorAll("[data-grp]").forEach(btn => {
                btn.addEventListener("click", () => {
                    const gName = btn.dataset.grp;
                    const oIdx = Number(btn.dataset.optIdx);
                    const grp = groups.find(g => g.name === gName);
                    if (!grp) return;
                    const opt = grp.options[oIdx];
                    let current = selectionsByGroup[gName] || [];
                    const exists = current.some(c => c.option_label === opt.option_label);

                    if (grp.max_selections === 1) {
                        current = exists && grp.min_selections === 0 ? [] : [opt];
                    } else if (exists) {
                        current = current.filter(c => c.option_label !== opt.option_label);
                    } else if (current.length < grp.max_selections) {
                        current = [...current, opt];
                    }
                    selectionsByGroup[gName] = current;
                    renderChoices();
                });
            });
        };

        renderChoices();

        backdrop.querySelector("[data-opt-confirm]").addEventListener("click", () => {
            for (const grp of groups) {
                const chosen = selectionsByGroup[grp.name] || [];
                if (chosen.length < grp.min_selections) {
                    frappe.msgprint(`Selecciona al menos ${grp.min_selections} opción en "${this.escape(grp.group_name)}".`);
                    return;
                }
            }
            const flat = [];
            groups.forEach(g => {
                (selectionsByGroup[g.name] || []).forEach(o => flat.push({ ...o, group_name: g.group_name }));
            });
            backdrop.remove();
            this.addItemToCurrentOrder(item, flat);
        });
    }

    /* 4. Kitchen note modal (with quick colored buttons) */
    openNoteModal() {
        if (this.selectedLineIndex < 0 || !this.currentOrder.items[this.selectedLineIndex]) {
            frappe.msgprint("Selecciona primero un platillo en el ticket de la izquierda para agregarle una nota.");
            return;
        }
        const line = this.currentOrder.items[this.selectedLineIndex];
        const quickTags = [
            { label: "Esperar", color: "#ef4444" },
            { label: "Para servir", color: "#f97316" },
            { label: "Urgente", color: "#ca8a04" },
            { label: "Sin aderezo", color: "#3b82f6" },
            { label: "Término medio", color: "#8b5cf6" },
            { label: "Bien cocido", color: "#16a34a" },
        ];

        const backdrop = this.createModal(
            `${this.escape(line.item_name)}: Agregar Nota`,
            `
                <div class="rpos-note-tags">
                    ${quickTags.map(t => `
                        <button type="button" class="rpos-note-tag" data-quick-tag="${this.escape(t.label)}" style="background:${t.color};">
                            ${this.escape(t.label)}
                        </button>
                    `).join("")}
                </div>
                <div class="rpos-field">
                    <label for="rpos-note-text">Comentario o instrucción para cocina</label>
                    <textarea id="rpos-note-text" rows="4" data-note-text placeholder="Escribe el comentario o instrucción para cocina...">${this.escape(line.note || "")}</textarea>
                </div>
            `,
            `
                <button type="button" class="rpos-btn-primary" data-note-apply>Aplicar</button>
                <button type="button" class="rpos-btn-secondary" data-modal-close>Descartar</button>
            `,
            "540px"
        );

        const txt = backdrop.querySelector("[data-note-text]");
        backdrop.querySelectorAll("[data-quick-tag]").forEach(btn => {
            btn.addEventListener("click", () => {
                const tag = btn.dataset.quickTag;
                txt.value = txt.value.trim() ? `${txt.value.trim()}, ${tag}` : tag;
                txt.focus();
            });
        });

        backdrop.querySelector("[data-note-apply]").addEventListener("click", async () => {
            line.note = txt.value.trim();
            backdrop.remove();
            this.render();
            if (!(await this.persistCurrentOrderSilently())) return;
        });
    }

    /* 5. Order preset modal (dine in / take away / delivery) */
    openPresetModal() {
        // The server always sends the presets (stations.get_order_presets seeds them when missing).
        const rawPresets = this.bootstrap?.presets || [];
        const presets = rawPresets.map(p => ({
            label: p.preset_name || p.label,
            bg: p.color_bg || p.bg || "#cce3fd",
            border: p.color_border || p.border || "#3b82f6",
            require_customer: Number(p.require_customer || 0),
            enable_scheduling: Number(p.enable_scheduling || 0),
        }));
        const backdrop = this.createModal(
            "Seleccionar modalidad de servicio",
            `
                <div class="rpos-preset-list">
                    ${presets.map(p => `
                        <button type="button"
                                class="rpos-preset-row ${this.currentOrder.service_type === p.label ? "is-active" : ""}"
                                data-preset-choice="${this.escape(p.label)}"
                                style="background:${p.bg};border:1.5px solid ${p.border};">
                            <span>${this.escape(p.label)}</span>
                            <span class="rpos-preset-chevron">›</span>
                        </button>
                    `).join("")}
                </div>
            `,
            "",
            "540px"
        );

        backdrop.querySelectorAll("[data-preset-choice]").forEach(btn => {
            btn.addEventListener("click", async () => {
                const chosenLabel = btn.dataset.presetChoice;
                const chosenPreset = presets.find(p => p.label === chosenLabel);
                this.currentOrder.service_type = chosenLabel;
                backdrop.remove();
                this.render();

                if (chosenPreset?.require_customer || chosenLabel === "Entrega") {
                    if (!(await this.persistCurrentOrderSilently())) return;
                    this.openCustomerModal({ openScheduleAfter: Boolean(chosenPreset?.enable_scheduling) });
                } else if (chosenPreset?.enable_scheduling || chosenLabel === "Para llevar") {
                    this.openOrderNameModal({ openScheduleAfter: true });
                } else {
                    if (!(await this.persistCurrentOrderSilently())) return;
                }
            });
        });
    }

    /* 5b. Order name modal (quick rename) */
    openOrderNameModal(opts = {}) {
        const rawCurrentName = String(this.currentOrder.order_name || "").trim();
        // A saved account shows its name; an empty one gets the table or the last digits of its ID (ORD-00210 -> 00210).
        const initialVal = /^orden\s+\d+/i.test(rawCurrentName) ? "" : rawCurrentName;

        const existing = document.querySelector(".rpos-modal-backdrop");
        if (existing) existing.remove();

        const backdrop = document.createElement("div");
        backdrop.className = "rpos-modal-backdrop";
        backdrop.innerHTML = `
            <div class="rpos-modal" style="max-width:430px;border-radius:12px;border:1px solid var(--rpos-line, #e2e8f0);box-shadow:0 20px 45px rgba(15,23,42,0.22);">
                <div class="rpos-modal-header" style="border-bottom:none;padding:20px 22px 10px;">
                    <h3 style="font-size:20px;font-weight:700;color:var(--rpos-text, #0f172a);margin:0;">Definir nombre de la orden</h3>
                    <button type="button" data-modal-close style="background:transparent;border:none;font-size:24px;line-height:1;color:var(--rpos-muted, #64748b);cursor:pointer;padding:2px 6px;">×</button>
                </div>
                <div class="rpos-modal-body" style="padding:6px 22px 16px;">
                    <div style="margin-bottom:12px;">
                        <label for="rpos-order-name-inp">Nombre de la orden</label>
                        <input id="rpos-order-name-inp" type="text" data-order-name-inp maxlength="140" value="${this.escape(initialVal)}" placeholder="Vacío: número de la orden (ej. 00210)" style="font-size:16.5px;font-weight:500;color:var(--rpos-text, #0f172a);background:var(--rpos-surface, #ffffff);padding:10px 14px;border:1px solid var(--rpos-line, #cbd5e1);border-radius:8px;width:100%;outline:none;">
                    </div>
                </div>
                <div class="rpos-modal-footer" style="border-top:none;background:var(--rpos-surface, #ffffff);padding:6px 22px 22px;justify-content:flex-start;gap:10px;">
                    <button type="button" data-order-name-apply style="background:#2F8500;border:1px solid #236600;color:#ffffff;font-size:15.5px;font-weight:700;padding:11px 22px;border-radius:8px;cursor:pointer;">Aplicar</button>
                    <button type="button" data-modal-close style="background:var(--rpos-soft, #f1f5f9);border:1px solid var(--rpos-line, #e2e8f0);color:var(--rpos-text, #1e293b);font-size:15.5px;font-weight:600;padding:11px 22px;border-radius:8px;cursor:pointer;">Descartar</button>
                </div>
            </div>
        `;
        backdrop.querySelectorAll("[data-modal-close]").forEach(btn => btn.addEventListener("click", () => backdrop.remove()));
        document.body.appendChild(backdrop);

        const inp = backdrop.querySelector("[data-order-name-inp]");
        setTimeout(() => { inp.focus(); inp.select(); }, 40);

        const saveName = async () => {
            this.currentOrder.order_name = inp.value.trim();
            backdrop.remove();
            this.render();
            if (!(await this.persistCurrentOrderSilently())) return;
            if (opts.openScheduleAfter) {
                this.openScheduleModal();
            }
        };

        backdrop.querySelector("[data-order-name-apply]").addEventListener("click", saveName);
        inp.addEventListener("keydown", e => {
            if (e.key === "Enter") {
                e.preventDefault();
                saveName();
            }
        });
    }

    /* 5c. Schedule modal (7 days, 20-minute slots for take away / delivery) */
    openScheduleModal() {
        const presetCfg = this.currentPresetConfig();
        const intervalMins = Math.max(5, Number(presetCfg.slot_interval_minutes || 20));
        const startStr = String(presetCfg.schedule_start_time || "12:00");
        const endStr = String(presetCfg.schedule_end_time || "22:00");

        const parseHm = hm => {
            const [h, m] = String(hm).split(":").map(Number);
            return (Number.isFinite(h) ? h : 12) * 60 + (Number.isFinite(m) ? m : 0);
        };
        const startTotalMins = parseHm(startStr);
        const endTotalMins = parseHm(endStr);

        const dayNames = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
        const monthLong = [
            "enero", "febrero", "marzo", "abril", "mayo", "junio",
            "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
        ];
        const baseNow = new Date(Date.now() + (this.serverClockOffsetMs || 0));

        const days = [];
        for (let i = 0; i < 7; i++) {
            const d = new Date(baseNow.getFullYear(), baseNow.getMonth(), baseNow.getDate() + i);
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, "0");
            const dd = String(d.getDate()).padStart(2, "0");
            const isoDate = `${yyyy}-${mm}-${dd}`;
            const title = i === 0 ? "Hoy" : (i === 1 ? "Mañana" : dayNames[d.getDay()]);
            const subtitle = i <= 1 ? "" : `${d.getDate()} de ${monthLong[d.getMonth()]}`;
            days.push({ index: i, isoDate, title, subtitle });
        }

        let selectedDayIdx = 0;
        let selectedSlot = "";
        if (this.currentOrder.scheduled_time) {
            const norm = String(this.currentOrder.scheduled_time).trim().replace("T", " ");
            const [existDate, existTime] = norm.split(" ");
            const foundIdx = days.findIndex(d => d.isoDate === existDate);
            if (foundIdx >= 0) selectedDayIdx = foundIdx;
            if (existTime) selectedSlot = existTime.slice(0, 5);
        }

        const buildSlotsForDay = dayIdx => {
            const nowMins = baseNow.getHours() * 60 + baseNow.getMinutes();
            const morning = [];
            const afternoon = [];
            for (let mins = startTotalMins; mins <= endTotalMins; mins += intervalMins) {
                if (dayIdx === 0 && mins <= nowMins + 5) continue;
                const hh = String(Math.floor(mins / 60)).padStart(2, "0");
                const mm = String(mins % 60).padStart(2, "0");
                const hm = `${hh}:${mm}`;
                if (mins <= 12 * 60 + 40) morning.push(hm);
                else afternoon.push(hm);
            }
            return { morning, afternoon, total: morning.length + afternoon.length };
        };

        const modalTitle = this.currentOrder.service_type === "Entrega" ? "Entrega" : "Para llevar";
        const existing = document.querySelector(".rpos-modal-backdrop");
        if (existing) existing.remove();

        const backdrop = document.createElement("div");
        backdrop.className = "rpos-modal-backdrop";
        backdrop.innerHTML = `
            <div class="rpos-modal" style="max-width:980px;">
                <div class="rpos-modal-header" style="border-bottom:none;padding:18px 22px 6px;">
                    <h3 style="font-size:20px;font-weight:700;color:var(--rpos-text, #0f172a);margin:0;">${this.escape(modalTitle)}</h3>
                    <button type="button" class="rpos-icon-btn" data-modal-close>×</button>
                </div>
                <div class="rpos-modal-body" style="padding:12px 22px 18px;">
                    <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;" data-sched-days></div>
                    <hr style="border:0;border-top:1px solid var(--rpos-line, #e2e8f0);margin:14px 0 18px;">
                    <div style="min-height:110px;" data-sched-body></div>
                </div>
                <div class="rpos-modal-footer" style="justify-content:flex-start;gap:10px;border-top:none;padding:6px 22px 20px;">
                    <button type="button" class="rpos-btn-primary" data-sched-confirm style="background:#2F8500;border-color:#236600;min-width:118px;padding:10px 20px;font-size:14.5px;justify-content:center;">Continuar</button>
                    ${this.currentOrder.scheduled_time ? `<button type="button" class="rpos-btn-secondary" data-sched-clear>Quitar horario</button>` : ""}
                </div>
            </div>
        `;
        backdrop.querySelectorAll("[data-modal-close]").forEach(btn => btn.addEventListener("click", () => backdrop.remove()));
        document.body.appendChild(backdrop);

        const renderSchedule = () => {
            const daysContainer = backdrop.querySelector("[data-sched-days]");
            daysContainer.innerHTML = days.map(d => {
                const isAct = d.index === selectedDayIdx;
                return `
                    <button type="button" data-sched-day="${d.index}" style="min-width:112px;padding:9px 12px;border-radius:7px;border:1.5px solid ${isAct ? "#236600" : "#cbd5e1"};background:${isAct ? "#2F8500" : "#f1f5f9"};color:${isAct ? "#ffffff" : "#1e293b"};cursor:pointer;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:54px;">
                        <div style="font-size:13px;font-weight:700;line-height:1.25;">${this.escape(d.title)}</div>
                        ${d.subtitle ? `<div style="font-size:11.5px;font-weight:600;opacity:${isAct ? "0.95" : "0.8"};margin-top:2px;">${this.escape(d.subtitle)}</div>` : ""}
                    </button>
                `;
            }).join("");

            daysContainer.querySelectorAll("[data-sched-day]").forEach(btn => {
                btn.addEventListener("click", () => {
                    selectedDayIdx = Number(btn.dataset.schedDay);
                    selectedSlot = "";
                    renderSchedule();
                });
            });

            const { morning, afternoon, total } = buildSlotsForDay(selectedDayIdx);
            const body = backdrop.querySelector("[data-sched-body]");

            if (total === 0) {
                body.innerHTML = `
                    <div style="background:var(--rpos-tint-amber, #fef3c7);border:1px solid #fde68a;color:var(--rpos-ink-amber, #92400e);padding:14px 18px;border-radius:7px;font-size:13.5px;font-weight:600;">
                        No hay un espacio disponible para ese día
                    </div>
                `;
                return;
            }

            if (selectedSlot && !morning.includes(selectedSlot) && !afternoon.includes(selectedSlot)) {
                selectedSlot = "";
            }

            const renderSlotGrid = list => `
                <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(66px,1fr));gap:8px;margin-bottom:16px;">
                    ${list.map(hm => {
                const isSel = hm === selectedSlot;
                return `
                            <button type="button" data-sched-slot="${hm}" style="padding:8px 6px;border-radius:6px;border:1.5px solid ${isSel ? "#0284c7" : "#86efac"};background:${isSel ? "#1898e8" : "#bbf7d0"};color:${isSel ? "#ffffff" : "#14532d"};font-weight:700;font-size:13px;cursor:pointer;text-align:center;">
                                ${hm}
                            </button>
                        `;
            }).join("")}
                </div>
            `;

            body.innerHTML = `
                ${morning.length ? `<div style="font-size:13px;color:var(--rpos-text, #334155);font-weight:600;margin-bottom:8px;">Mañana</div>${renderSlotGrid(morning)}` : ""}
                ${afternoon.length ? `<div style="font-size:13px;color:var(--rpos-text, #334155);font-weight:600;margin-bottom:8px;">Tarde</div>${renderSlotGrid(afternoon)}` : ""}
            `;

            body.querySelectorAll("[data-sched-slot]").forEach(btn => {
                btn.addEventListener("click", () => {
                    selectedSlot = btn.dataset.schedSlot;
                    renderSchedule();
                });
            });
        };

        renderSchedule();

        const clearBtn = backdrop.querySelector("[data-sched-clear]");
        if (clearBtn) {
            clearBtn.addEventListener("click", async () => {
                this.currentOrder.scheduled_time = null;
                backdrop.remove();
                this.render();
                if (!(await this.persistCurrentOrderSilently())) return;
            });
        }

        backdrop.querySelector("[data-sched-confirm]").addEventListener("click", async () => {
            if (selectedSlot) {
                const chosenDay = days[selectedDayIdx];
                this.currentOrder.scheduled_time = `${chosenDay.isoDate} ${selectedSlot}:00`;
            }
            backdrop.remove();
            this.render();
            if (!(await this.persistCurrentOrderSilently())) return;
        });
    }

    /* 6. Customer modal (search, address, email and create button) */
    openCustomerModal(opts = {}) {
        const customers = this.bootstrap?.customers || [];
        let searchQuery = "";
        let editingCustomer = null;

        const existing = document.querySelector(".rpos-modal-backdrop");
        if (existing) existing.remove();

        const backdrop = document.createElement("div");
        backdrop.className = "rpos-modal-backdrop";
        backdrop.innerHTML = `
            <div class="rpos-modal" style="max-width:780px;">
                <div class="rpos-modal-header" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:12px 18px;border-bottom:1px solid var(--rpos-line, #e2e8f0);">
                    <div style="display:flex;align-items:center;gap:12px;">
                        <button type="button" class="rpos-btn-primary" data-cust-create-btn style="background:#002456;border-color:#002456;padding:8px 16px;">Crear</button>
                        <h3 style="margin:0;font-size:18px;">Elige un cliente</h3>
                    </div>
                    <div style="display:flex;align-items:center;gap:10px;flex:1 1 180px;max-width:300px;">
                        <input type="search" data-cust-search-inp aria-label="Buscar clientes" placeholder="🔍 Buscar clientes..." style="width:100%;padding:8px 12px;border:1px solid var(--rpos-line, #cbd5e1);border-radius:7px;font-size:13.5px;">
                    </div>
                </div>
                <div class="rpos-modal-body" style="padding:0;min-height:360px;max-height:460px;overflow-y:auto;" data-cust-body></div>
                <div class="rpos-modal-footer" style="padding:12px 18px;background:var(--rpos-surface, #ffffff);">
                    <button type="button" data-modal-close style="width:100%;justify-content:center;background:var(--rpos-soft, #f1f5f9);border:1px solid var(--rpos-line, #cbd5e1);color:var(--rpos-text, #1e293b);border-radius:7px;padding:10px 18px;font-size:14px;font-weight:600;cursor:pointer;">Descartar</button>
                </div>
            </div>
        `;
        backdrop.querySelectorAll("[data-modal-close]").forEach(btn => btn.addEventListener("click", () => backdrop.remove()));
        document.body.appendChild(backdrop);

        const selectCustomer = async (customer) => {
            this.currentOrder.customer = customer.name;
            this.currentOrder.customer_name = customer.customer_name;
            this.currentOrder.tax_id = customer.tax_id || "";
            this.render();
            if (!(await this.persistCurrentOrderSilently())) return;
            if (opts.openScheduleAfter) this.openScheduleModal();
        };

        const renderBody = () => {
            const body = backdrop.querySelector("[data-cust-body]");
            if (editingCustomer) {
                body.innerHTML = `
                    <div style="padding:18px;">
                        <h4 style="margin:0 0 14px;font-size:15px;">Editar cliente · ${this.escape(editingCustomer.customer_name)}</h4>
                        <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:12px;">
                            <div class="rpos-field">
                                <label for="rpos-edit-cust-name">Nombre o Razón Social *</label>
                                <input id="rpos-edit-cust-name" type="text" data-edit-cust-name value="${this.escape(editingCustomer.customer_name || "")}" placeholder="Ej. Juan Padilla">
                            </div>
                            <div class="rpos-field">
                                <label for="rpos-edit-cust-rtn">RTN Fiscal (SAR)</label>
                                <input id="rpos-edit-cust-rtn" type="text" data-edit-cust-rtn value="${this.escape(editingCustomer.tax_id || "")}" placeholder="Ej. 08011999123456">
                            </div>
                        </div>
                        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;">
                            <div class="rpos-field">
                                <label for="rpos-edit-cust-address">Dirección / Ciudad</label>
                                <input id="rpos-edit-cust-address" type="text" data-edit-cust-address value="${this.escape(editingCustomer.address || "")}" placeholder="Ej. sps, Honduras">
                            </div>
                            <div class="rpos-field">
                                <label for="rpos-edit-cust-email">Correo electrónico</label>
                                <input id="rpos-edit-cust-email" type="email" data-edit-cust-email value="${this.escape(editingCustomer.email_id || "")}" placeholder="correo@ejemplo.com">
                            </div>
                            <div class="rpos-field">
                                <label for="rpos-edit-cust-phone">Teléfono / Celular</label>
                                <input id="rpos-edit-cust-phone" type="text" data-edit-cust-phone value="${this.escape(editingCustomer.mobile_no || "")}" placeholder="+504 ...">
                            </div>
                        </div>
                        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
                            <button type="button" class="rpos-btn-secondary" data-edit-cust-cancel>Volver a la lista</button>
                            <button type="button" class="rpos-btn-primary" data-edit-cust-save style="background:#2F8500;border-color:#236600;">Guardar y Seleccionar</button>
                        </div>
                    </div>
                `;
                body.querySelector("[data-edit-cust-cancel]").addEventListener("click", () => {
                    editingCustomer = null;
                    renderBody();
                });
                const saveCustBtn = body.querySelector("[data-edit-cust-save]");
                saveCustBtn.addEventListener("click", async () => {
                    if (saveCustBtn.disabled) return;
                    const nameInp = body.querySelector("[data-edit-cust-name]");
                    const cName = nameInp.value.trim();
                    if (!cName) {
                        frappe.msgprint("Ingresa el nombre del cliente para continuar.");
                        nameInp.focus();
                        return;
                    }
                    const prevLabel = saveCustBtn.textContent;
                    saveCustBtn.disabled = true;
                    saveCustBtn.textContent = "Guardando…";
                    try {
                        const res = await frappe.call({
                            method: "restaurant.pos.save_customer_with_rtn",
                            args: {
                                customer_id: editingCustomer.name,
                                customer_name: cName,
                                tax_id: body.querySelector("[data-edit-cust-rtn]").value.trim(),
                                address: body.querySelector("[data-edit-cust-address]").value.trim(),
                                email_id: body.querySelector("[data-edit-cust-email]").value.trim(),
                                mobile_no: body.querySelector("[data-edit-cust-phone]").value.trim(),
                            },
                            freeze: true,
                            freeze_message: "Guardando datos del cliente...",
                        });
                        const saved = res.message;
                        const idx = customers.findIndex(c => c.name === saved.name);
                        if (idx >= 0) customers[idx] = saved;
                        backdrop.remove();
                        await selectCustomer(saved);
                    } finally {
                        if (saveCustBtn.isConnected) {
                            saveCustBtn.disabled = false;
                            saveCustBtn.textContent = prevLabel;
                        }
                    }
                });
                return;
            }

            // Same rule as save_customer_with_rtn: only cashiers and supervisors edit Customers.
            const canEditCustomers = this.canInvoice();
            const q = searchQuery.trim().toLowerCase();
            const filtered = customers.filter(c => {
                if (!q) return true;
                return `${c.customer_name || ""} ${c.tax_id || ""} ${c.address || ""} ${c.email_id || ""} ${c.mobile_no || ""}`.toLowerCase().includes(q);
            });

            body.innerHTML = filtered.length ? filtered.map(c => {
                const isSelected = this.currentOrder.customer === c.name;
                return `
                    <div class="rpos-cust-row" data-cust-pick="${this.escape(c.name)}" style="display:grid;grid-template-columns:1fr auto;align-items:center;gap:12px;padding:16px 18px;border-bottom:1px solid var(--rpos-line, #f1f5f9);cursor:pointer;background:${isSelected ? "#e8f0f9" : "#ffffff"};">
                        <div style="font-weight:700;font-size:14px;color:var(--rpos-text, #0f172a);">${this.escape(c.customer_name)}</div>
                        ${canEditCustomers ? `<button type="button" data-cust-edit="${this.escape(c.name)}" title="Editar cliente" style="width:44px;height:44px;background:var(--rpos-surface, #ffffff);border:1px solid var(--rpos-line, #cbd5e1);color:var(--rpos-text, #1e293b);border-radius:6px;font-weight:700;cursor:pointer;">≡</button>` : ""}
                    </div>
                `;
            }).join("") : `
                <div style="padding:36px;text-align:center;color:var(--rpos-muted, #64748b);font-size:13.5px;">
                    No se encontraron clientes con "${this.escape(searchQuery)}". Pulsa <strong>Crear</strong> para registrarlo.
                </div>
            `;

            body.querySelectorAll("[data-cust-pick]").forEach(row => {
                row.addEventListener("click", async e => {
                    if (e.target.closest("[data-cust-edit]")) return;
                    const chosen = customers.find(c => c.name === row.dataset.custPick);
                    if (!chosen) return;
                    backdrop.remove();
                    await selectCustomer(chosen);
                });
            });

            body.querySelectorAll("[data-cust-edit]").forEach(btn => {
                btn.addEventListener("click", e => {
                    e.stopPropagation();
                    const chosen = customers.find(c => c.name === btn.dataset.custEdit);
                    if (chosen) {
                        editingCustomer = { ...chosen };
                        renderBody();
                    }
                });
            });
        };

        renderBody();

        const createBtn = backdrop.querySelector("[data-cust-create-btn]");
        if (!frappe.model.can_create("Customer")) createBtn.remove();
        else createBtn.addEventListener("click", () => {
            // Reuse the native Customer quick entry; it applies the Customer permissions of each role.
            backdrop.remove();
            frappe.ui.form.make_quick_entry("Customer", async doc => {
                const created = {
                    name: doc.name, customer_name: doc.customer_name, tax_id: doc.tax_id || "",
                    email_id: doc.email_id || "", mobile_no: doc.mobile_no || "",
                };
                if (!customers.some(c => c.name === created.name)) customers.unshift(created);
                await selectCustomer(created);
            }, null, { customer_name: searchQuery.trim() });
        });

        backdrop.querySelector("[data-cust-search-inp]").addEventListener("input", e => {
            searchQuery = e.target.value;
            editingCustomer = null;
            renderBody();
        });
    }

    /* 6b. Guest count modal with numeric keypad and amount per guest */
    openGuestsModal() {
        this.recalculateLocalTotals();
        const total = Number(this.currentOrder.grand_total || 0);
        let buffer = String(Math.max(1, Number(this.currentOrder.guests || 1)));
        let freshStart = true;

        const backdrop = this.createModal(
            "Número de invitados",
            `
                <div style="text-align:center;margin-bottom:10px;">
                    <div data-guests-display style="font-size:22px;font-weight:700;padding:10px;border:1.5px solid var(--rpos-line, #cbd5e1);border-radius:8px;background:var(--rpos-surface, #ffffff);margin-bottom:6px;">
                        ${this.escape(buffer)}
                    </div>
                    <div data-guests-per-label style="font-size:13px;color:var(--rpos-muted, #475569);font-weight:600;"></div>
                </div>
                <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:6px;">
                    ${["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(k => `
                        <button type="button" class="rpos-key" data-guest-key="${k}" style="height:52px;font-size:18px;font-weight:700;">${k}</button>
                    `).join("")}
                    <button type="button" class="rpos-key is-dot" data-guest-key="," style="height:52px;font-size:18px;">,</button>
                    <button type="button" class="rpos-key" data-guest-key="0" style="height:52px;font-size:18px;font-weight:700;">0</button>
                    <button type="button" class="rpos-key is-back" data-guest-key="BACK" style="height:52px;font-size:18px;">⌫</button>
                </div>
            `,
            `
                <button type="button" class="rpos-btn-primary" data-guests-confirm style="flex:1;justify-content:center;background:#2F8500;border-color:#236600;">Confirmar</button>
                <button type="button" data-modal-close style="flex:1;justify-content:center;background:var(--rpos-soft, #f1f5f9);border:1px solid var(--rpos-line, #cbd5e1);color:var(--rpos-text, #1e293b);border-radius:6px;padding:9px 20px;font-size:14px;font-weight:600;cursor:pointer;">Descartar</button>
            `,
            "380px"
        );

        const dispEl = backdrop.querySelector("[data-guests-display]");
        const perEl = backdrop.querySelector("[data-guests-per-label]");

        const refreshView = () => {
            const count = Math.max(1, parseInt(buffer || "1", 10) || 1);
            dispEl.textContent = buffer || "1";
            const perGuest = total / count;
            perEl.textContent = `${this.formatMoney(perGuest)} / Invitado`;
        };
        refreshView();

        backdrop.querySelectorAll("[data-guest-key]").forEach(btn => {
            btn.addEventListener("click", () => {
                const k = btn.dataset.guestKey;
                if (k === "BACK") {
                    buffer = buffer.slice(0, -1);
                    freshStart = false;
                } else if (k === ",") {
                    return;
                } else {
                    if (freshStart) {
                        buffer = k;
                        freshStart = false;
                    } else if (buffer.length < 3) {
                        buffer += k;
                    }
                }
                refreshView();
            });
        });

        backdrop.querySelector("[data-guests-confirm]").addEventListener("click", async () => {
            const count = Math.max(1, parseInt(buffer || "1", 10) || 1);
            this.currentOrder.guests = count;
            backdrop.remove();
            this.render();
            if (!(await this.persistCurrentOrderSilently())) return;
        });
    }

    /* 7. Suggested service / tip modal */
    openTipModal() {
        const backdrop = this.createModal(
            "Servicio Sugerido o Propina",
            `
                <p style="color:var(--rpos-muted, #475569);font-size:13px;margin-top:0;">
                    Selecciona un porcentaje de servicio sugerido sobre el subtotal (${this.formatMoney(this.currentOrder.subtotal)}) o ingresa un monto fijo de propina.
                </p>
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px;">
                    ${[0, 10, 12, 15].map(pct => `
                        <button type="button" class="rpos-opt-btn ${Number(this.currentOrder.tip_percentage) === pct ? "is-selected" : ""}" data-tip-pct="${pct}" style="justify-content:center;">
                            ${pct === 0 ? "Sin propina" : `${pct}%`}
                        </button>
                    `).join("")}
                </div>
                <div class="rpos-field">
                    <label for="rpos-tip-custom">O monto fijo de propina (L)</label>
                    <input id="rpos-tip-custom" type="number" step="0.01" min="0" data-tip-custom value="${Number(this.currentOrder.tip_amount || 0).toFixed(2)}">
                </div>
            `,
            `
                <button type="button" class="rpos-btn-secondary" data-modal-close>Cancelar</button>
                <button type="button" class="rpos-btn-primary" data-tip-save>Aplicar propina</button>
            `,
            "480px"
        );

        let selectedPct = Number(this.currentOrder.tip_percentage || 0);
        const customInput = backdrop.querySelector("[data-tip-custom]");

        backdrop.querySelectorAll("[data-tip-pct]").forEach(btn => {
            btn.addEventListener("click", () => {
                selectedPct = Number(btn.dataset.tipPct);
                backdrop.querySelectorAll("[data-tip-pct]").forEach(b => b.classList.remove("is-selected"));
                btn.classList.add("is-selected");
                customInput.value = ((this.currentOrder.subtotal * selectedPct) / 100).toFixed(2);
            });
        });

        customInput.addEventListener("input", () => {
            selectedPct = 0;
            backdrop.querySelectorAll("[data-tip-pct]").forEach(b => b.classList.remove("is-selected"));
        });

        backdrop.querySelector("[data-tip-save]").addEventListener("click", async () => {
            this.currentOrder.tip_percentage = selectedPct;
            this.currentOrder.tip_amount = Math.max(0, Number(customInput.value || 0));
            backdrop.remove();
            this.render();
            if (!(await this.persistCurrentOrderSilently())) return;
        });
    }

    /* 8. Actions modal (⋮) */
    openActionsModal() {
        const guestsCount = Number(this.currentOrder.guests) || 1;
        const selectedLine = this.currentOrder.items?.[this.selectedLineIndex];
        const backdrop = this.createModal(
            "Acciones",
            `
                <div class="rpos-actions-grid">
                    <button type="button" class="rpos-action-tile" data-act-tile="customer-note">
                        <span class="rpos-action-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>
                        </span>
                        <span>Nota para el cliente</span>
                    </button>
                    <button type="button" class="rpos-action-tile" data-act-tile="precuenta">
                        <span class="rpos-action-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                        </span>
                        <span>Precuenta</span>
                    </button>
                    <button type="button" class="rpos-action-tile" data-act-tile="guests">
                        <span class="rpos-action-guest-badge">${guestsCount}</span>
                        <span>Invitado</span>
                    </button>
                    <button type="button" class="rpos-action-tile" data-act-tile="split">
                        <span class="rpos-action-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="5" width="11" height="14" rx="2"/><path d="M5 19H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h9"/></svg>
                        </span>
                        <span>Dividir</span>
                    </button>
                    <button type="button" class="rpos-action-tile" data-act-tile="transfer">
                        <span class="rpos-action-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                        </span>
                        <span>Transferir / Fusionar</span>
                    </button>
                    <button type="button" class="rpos-action-tile" data-act-tile="transfer-food">
                        <span class="rpos-action-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>
                        </span>
                        <span>Transferir comida</span>
                    </button>
                    <button type="button" class="rpos-action-tile" data-act-tile="rename">
                        <span class="rpos-action-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </span>
                        <span>Definir nombre de la orden</span>
                    </button>
                    ${!this.getPermissions().is_waiter_only ? `
                    <button type="button" class="rpos-action-tile" data-act-tile="pricelist">
                        <span class="rpos-action-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="9" y1="4" x2="9" y2="20"/></svg>
                        </span>
                        <span>Lista de precios</span>
                    </button>
                    ` : ""}
                    <button type="button" class="rpos-action-tile" data-act-tile="product-info" ${selectedLine ? "" : "disabled title=\"Selecciona un producto de la cuenta\""}>
                        <span class="rpos-action-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                        </span>
                        <span>Información</span>
                    </button>
                </div>
                <button type="button" class="rpos-action-cancel-bar" data-act-tile="cancel">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                    <span>Cancelar orden</span>
                </button>
            `,
            "",
            "1040px"
        );

        const modalBox = backdrop.querySelector(".rpos-modal");
        if (modalBox) modalBox.classList.add("rpos-modal-actions-lg");

        backdrop.querySelectorAll("[data-act-tile]").forEach(btn => {
            btn.addEventListener("click", () => {
                const tile = btn.dataset.actTile;
                backdrop.remove();
                if (tile === "precuenta") return this.openPrecuentaModal();
                if (tile === "tip") return this.openTipModal();
                if (tile === "rename") return this.openOrderNameModal();
                if (tile === "guests") return this.openGuestsModal();
                if (tile === "split" || tile === "transfer-food") return this.openSplitOrderModal();
                if (tile === "transfer") return this.openTransferTableModal();
                if (tile === "customer-note") return this.openCustomerNoteModal();
                if (tile === "pricelist") return this.openPriceListModal();
                if (tile === "product-info") return this.openProductInfoModal(selectedLine);
                if (tile === "cancel") return this.cancelCurrentOrder();
            });
        });
    }
});
