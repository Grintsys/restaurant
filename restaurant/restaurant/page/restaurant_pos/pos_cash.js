/* Restaurant POS, part of restaurant_pos.bundle.js: cash movements, reprinted commands, register closing and daily sales. */
globalThis.LeafPosParts.push((Base) => class extends Base {

    async openCashMovementModal() {
        const shift = this.bootstrap?.opening_shift;
        if (!shift) {
            this.openShiftDialog();
            return;
        }
        const res = await frappe.call({
            method: "restaurant.pos.get_shift_cash_movements",
            args: { pos_opening_shift: shift.name },
        });
        const data = res.message || { movements: [], total_ingreso: 0, total_retiro: 0, net_cash_movement: 0 };

        const backdrop = this.createModal(
            `<span class="rpos-posa-title">Crear Ingreso/Retiro de efectivo</span>`,
            `
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                    <div class="rpos-field">
                        <label for="rpos-cm-type">Tipo *</label>
                        <select id="rpos-cm-type" data-cm-type>
                            <option value="Retiro">Retiro</option>
                            <option value="Ingreso">Ingreso</option>
                        </select>
                    </div>
                    <div class="rpos-field">
                        <label for="rpos-cm-amount">Monto *</label>
                        <input id="rpos-cm-amount" type="number" step="any" min="0.01" data-cm-amount placeholder="0.00">
                    </div>
                </div>
                <div class="rpos-field">
                    <label for="rpos-cm-note">Nota *</label>
                    <input id="rpos-cm-note" type="text" data-cm-note placeholder="Ej. Cambio sencillo para caja, pago proveedor menor, retiro parcial...">
                </div>

                ${(data.movements || []).length ? `
                    <div style="margin-top:10px;">
                        <div style="font-size:12px;font-weight:700;color:var(--rpos-muted, #475569);margin-bottom:4px;">
                            Movimientos del turno (${this.escape(shift.name)}) · Neto: ${this.formatMoney(data.net_cash_movement)}
                        </div>
                        <div style="max-height:140px;overflow-y:auto;border:1px solid var(--rpos-line, #e2e8f0);border-radius:6px;" data-cm-list>
                            ${data.movements.map(m => `
                                <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;border-bottom:1px solid var(--rpos-line, #f1f5f9);font-size:12px;">
                                    <div>
                                        <span style="font-weight:700;color:${m.type_transaction === "Ingreso" ? "#16a34a" : "#dc2626"};">${this.escape(m.type_transaction)}</span>
                                        <span> · ${this.escape(m.note)}</span>
                                    </div>
                                    <strong style="color:${m.type_transaction === "Ingreso" ? "#16a34a" : "#dc2626"};">
                                        ${m.type_transaction === "Ingreso" ? "+" : "-"} ${this.formatMoney(m.amount)}
                                    </strong>
                                </div>
                            `).join("")}
                        </div>
                    </div>
                ` : ""}
            `,
            `
                <button type="button" class="rpos-posa-btn-error" data-modal-close>Cerrar</button>
                <button type="button" class="rpos-posa-btn-success" data-cm-submit>Enviar</button>
            `,
            "600px"
        );

        const cmSubmitBtn = backdrop.querySelector("[data-cm-submit]");
        cmSubmitBtn.addEventListener("click", async () => {
            if (cmSubmitBtn.disabled) return;
            const txType = backdrop.querySelector("[data-cm-type]").value;
            const amount = Number(backdrop.querySelector("[data-cm-amount]").value || 0);
            const note = backdrop.querySelector("[data-cm-note]").value.trim();
            if (!txType) {
                frappe.msgprint("Selecciona el tipo de movimiento (ingreso o retiro de efectivo).");
                return;
            }
            if (amount <= 0) {
                frappe.msgprint("Ingresa un monto mayor que L 0.00 para registrar el movimiento.");
                return;
            }
            if (!note) {
                frappe.msgprint("Escribe el motivo del movimiento de efectivo para continuar.");
                return;
            }
            const originalLabel = cmSubmitBtn.textContent;
            cmSubmitBtn.disabled = true;
            cmSubmitBtn.textContent = "Guardando…";
            try {
                const saveRes = await frappe.call({
                    method: "restaurant.pos.create_cash_movement",
                    args: {
                        type_transaction: txType,
                        amount,
                        note,
                        pos_opening_shift: shift.name,
                    },
                    freeze: true,
                    freeze_message: "Registrando movimiento de efectivo...",
                });
                const createdName = saveRes.message?.created?.name || "";
                backdrop.remove();
                frappe.show_alert({
                    message: `Creado exitosamente (${this.escape(createdName || txType)})`,
                    indicator: "green",
                });
                const prof = this.getActivePosProfileObj();
                const fmt = prof.cash_movements_format;
                if (createdName && fmt) {
                    this.openPosaPrintView("Retiro de efectivo", createdName, fmt, prof.letter_head);
                }
            } finally {
                if (cmSubmitBtn.isConnected) {
                    cmSubmitBtn.disabled = false;
                    cmSubmitBtn.textContent = originalLabel;
                }
            }
        });
    }

    async openReprintCommandsModal() {
        const res = await frappe.call({
            method: "restaurant.pos.get_emitted_commands",
            args: { limit: 40 },
        });
        const commands = res.message?.commands || [];

        const backdrop = this.createModal(
            "Reimprimir Comandas Emitidas",
            `
                <p style="color:var(--rpos-muted, #475569);font-size:13px;margin-top:0;">
                    Selecciona una comanda ya emitida para volver a imprimir su ticket de cocina o barra:
                </p>
                <div style="max-height:360px;overflow-y:auto;border:1px solid var(--rpos-line, #e2e8f0);border-radius:8px;">
                    ${commands.length ? commands.map(cmd => `
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 14px;border-bottom:1px solid var(--rpos-line, #f1f5f9);">
                            <div>
                                <div style="font-weight:700;font-size:13.5px;color:var(--rpos-text, #0f172a);">
                                    ${this.escape(cmd.order_name)} ${cmd.table_label ? `· Mesa ${this.escape(cmd.table_label)}` : `· ${this.escape(cmd.service_type)}`}
                                </div>
                                <div style="font-size:11.5px;color:var(--rpos-muted, #64748b);">
                                    ${this.escape(cmd.name)} · Emitida: ${this.escape(String(cmd.sent_to_kitchen_at).slice(0, 19))} · Estaciones: ${this.escape((cmd.stations || []).join(", "))}
                                </div>
                                <div style="font-size:12px;color:var(--rpos-text, #334155);margin-top:3px;">
                                    ${(cmd.items || []).map(it => `${it.qty}x ${this.escape(it.item_name)}`).join(", ")}
                                </div>
                            </div>
                            <button type="button" class="rpos-btn-primary" data-reprint-order="${this.escape(cmd.name)}" style="white-space:nowrap;padding:7px 14px;font-size:12.5px;">
                                🖨 Reimprimir
                            </button>
                        </div>
                    `).join("") : `
                        <div style="padding:28px;text-align:center;color:var(--rpos-muted, #64748b);font-size:13.5px;">
                            Aún no hay comandas emitidas para reimprimir.
                        </div>
                    `}
                </div>
            `,
            `<button type="button" class="rpos-btn-secondary" data-modal-close>Cerrar</button>`,
            "680px"
        );

        backdrop.querySelectorAll("[data-reprint-order]").forEach(btn => {
            btn.addEventListener("click", async () => {
                if (btn.disabled) return;
                const orderName = btn.dataset.reprintOrder;
                if (this.requiresSupervisorAuth()) {
                    const auth = await this.requestSupervisorAuthModal(
                        "Reimprimir comandas",
                        "restaurant.pos.authorize_reprint_command",
                        { order_name: orderName }
                    );
                    if (!auth) return;
                }
                const originalLabel = btn.textContent;
                btn.disabled = true;
                btn.textContent = "Reimprimiendo…";
                try {
                    const repRes = await frappe.call({
                        method: "restaurant.pos.send_order_to_kitchen",
                        args: {
                            order_name: orderName,
                            station: "ALL",
                            include_sent: 1,
                        },
                        freeze: true,
                        freeze_message: "Reimprimiendo comanda...",
                    });
                    this.printCommandTickets(repRes.message, repRes.message.order);
                    frappe.show_alert({
                        message: `Comanda ${this.escape(repRes.message.order?.order_name || orderName)} enviada a reimpresión`,
                        indicator: "green",
                    });
                } finally {
                    if (btn.isConnected) {
                        btn.disabled = false;
                        btn.textContent = originalLabel;
                    }
                }
            });
        });
    }

    async openCloseRegisterModal() {
        const shift = this.bootstrap?.opening_shift;
        if (!shift) {
            frappe.msgprint("No hay un turno de caja abierto actualmente.");
            return;
        }
        const res = await frappe.call({
            method: "restaurant.pos.get_closing_shift_preview",
            args: { pos_opening_shift: shift.name },
        });
        const preview = res.message;
        const rows = preview.payment_reconciliation || [];
        const hideExpected = Boolean(preview.hide_expected_amount);
        const movements = preview.cash_movements?.movements || [];

        const isCashRow = (r) => {
            if (r.is_cash !== undefined) return Boolean(Number(r.is_cash));
            const low = String(r.mode_of_payment || "").toLowerCase();
            return low.includes("efectivo") || low.includes("cash");
        };

        // Only list payment methods used in the opening, in sales or in cash movements.
        const activeRows = rows.filter(r =>
            isCashRow(r)
            || Math.abs(Number(r.opening_amount || 0)) > 0.005
            || Math.abs(Number(r.sales_amount || 0)) > 0.005
            || Math.abs(Number(r.expected_amount || 0)) > 0.005
            || Math.abs(Number(r.cash_movement_net || 0)) > 0.005
        );
        const displayRows = activeRows.length ? activeRows : rows.slice(0, 1);

        const formatSignedMoney = (val) => {
            const num = Number(val || 0);
            const sign = num > 0.005 ? "+ " : num < -0.005 ? "- " : "+ ";
            return `${sign}${this.formatMoney(Math.abs(num))}`;
        };

        const renderMethodBlock = (r) => {
            const mopEsc = this.escape(r.mode_of_payment);
            const isCash = isCashRow(r);
            const expectedVal = Number(r.expected_amount || 0);
            const closingVal = Number(r.closing_amount ?? expectedVal);

            return `
                <div class="rpos-close-method">
                    <div class="rpos-close-method-head">
                        <span class="rpos-close-method-name">${mopEsc}</span>
                        ${hideExpected ? "" : `<span class="rpos-close-method-exp">${this.formatMoney(expectedVal)}</span>`}
                    </div>
                    <div class="rpos-close-tree">
                        ${isCash ? `
                            <div class="rpos-close-line">
                                <span>Apertura</span>
                                <span>${this.formatMoney(r.opening_amount || 0)}</span>
                            </div>
                            <div class="rpos-close-line">
                                <span>Pagos en Efectivo</span>
                                <span>${this.formatMoney(r.sales_amount || 0)}</span>
                            </div>
                            <div class="rpos-close-line is-toggle" data-close-mv-toggle>
                                <span><span class="rpos-close-caret" data-close-caret>&#9656;</span> Entrada y salida de efectivo</span>
                                <span>${formatSignedMoney(r.cash_movement_net || 0)}</span>
                            </div>
                            <div class="rpos-close-mv-sublist" data-close-mv-list hidden>
                                ${movements.length ? movements.map(mv => `
                                    <div class="rpos-close-mv-subrow">
                                        <span>${this.escape(mv.type_transaction)}: ${this.escape(mv.note || "Sin motivo")}</span>
                                        <span>${mv.type_transaction === "Ingreso" ? "+" : "-"}${this.formatMoney(mv.amount || 0)}</span>
                                    </div>
                                `).join("") : `<div class="rpos-close-mv-empty">Sin movimientos en este turno</div>`}
                            </div>
                        ` : ""}
                        <div class="rpos-close-line">
                            <span>Contado</span>
                            <span data-close-counted="${mopEsc}">${this.formatMoney(closingVal)}</span>
                        </div>
                        ${hideExpected ? "" : `
                            <div class="rpos-close-line is-diff" data-close-diff-row="${mopEsc}">
                                <span>Diferencia</span>
                                <span data-close-diff="${mopEsc}">${this.formatMoney(closingVal - expectedVal)}</span>
                            </div>
                        `}
                    </div>
                </div>
            `;
        };

        const renderInputField = (r, index) => {
            const mopEsc = this.escape(r.mode_of_payment);
            const isCash = isCashRow(r);
            const expectedVal = Number(r.expected_amount || 0);
            const closingVal = Number(r.closing_amount ?? expectedVal);
            return `
                <div class="rpos-close-input-col">
                    <label class="rpos-close-input-lbl" for="rpos-close-mop-${index}">${isCash ? "Conteo de efectivo" : mopEsc}</label>
                    <div class="rpos-close-input-row">
                        <div class="rpos-close-input-box">
                            <input id="rpos-close-mop-${index}" type="number" step="0.01" min="0"
                                data-close-mop="${mopEsc}"
                                data-expected="${expectedVal}"
                                value="${closingVal.toFixed(2)}">
                            <button type="button" class="rpos-close-clear-btn" data-close-clear="${mopEsc}" title="Limpiar monto">&times;</button>
                        </div>
                        ${isCash ? `
                            <button type="button" class="rpos-close-denom-btn" data-open-arqueo title="Abrir Arqueo por Denominación">
                                &#128181;
                            </button>
                        ` : ""}
                    </div>
                </div>
            `;
        };

        const orderCount = Number(preview.invoice_count || 0);
        const orderLabel = orderCount === 1 ? "1 orden" : `${orderCount} órdenes`;
        const backdrop = this.createModal(
            `<div class="rpos-close-modal-title">
                <span>Cierre de caja registradora</span>
                <span class="rpos-close-orders-summary">${orderLabel}: ${this.formatMoney(preview.total_sales || 0)}</span>
            </div>`,
            `
                <div class="rpos-close-body" data-close-body>
                    <div class="rpos-close-methods">
                        ${displayRows.map(renderMethodBlock).join("")}
                    </div>
                    <hr class="rpos-close-divider">
                    <div class="rpos-close-inputs-grid">
                        ${displayRows.map(renderInputField).join("")}
                    </div>
                    <div class="rpos-close-note-wrap">
                        <label class="rpos-close-input-lbl" for="rpos-close-note">Nota de cierre</label>
                        <textarea id="rpos-close-note" class="rpos-input rpos-close-note" rows="2" data-close-note placeholder="Agregar una nota de cierre..."></textarea>
                    </div>
                    <div class="rpos-close-warn-overlay" data-close-warn hidden>
                        <div class="rpos-close-warn-card">
                            <div class="rpos-close-warn-head">
                                <h4>Diferencia de pagos</h4>
                                <button type="button" class="rpos-close-warn-x" data-diff-cancel>&times;</button>
                            </div>
                            <p class="rpos-close-warn-msg">
                                El dinero contado no coincide con el esperado. ¿Desea registrar esta diferencia en los libros?
                            </p>
                            <div class="rpos-close-warn-summary" data-close-warn-summary></div>
                            <div class="rpos-close-warn-actions">
                                <button type="button" class="rpos-btn rpos-btn-primary" data-diff-continue>Continuar de todos modos</button>
                                <button type="button" class="rpos-btn rpos-btn-soft" data-diff-cancel>Descartar</button>
                            </div>
                        </div>
                    </div>
                </div>
            `,
            `
                <div class="rpos-close-footer">
                    <div class="rpos-close-footer-left">
                        <button type="button" class="rpos-btn rpos-btn-primary" data-close-confirm>Cerrar caja registradora</button>
                        <button type="button" class="rpos-btn rpos-btn-soft" data-modal-close>Descartar</button>
                    </div>
                    <div class="rpos-close-footer-right">
                        <button type="button" class="rpos-btn rpos-btn-soft" data-close-movement>Entrada/salida de efectivo</button>
                        <button type="button" class="rpos-btn rpos-btn-soft rpos-close-daily-btn" data-close-daily>
                            <span>Venta diaria</span>
                            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                <polyline points="7 10 12 15 17 10"/>
                                <line x1="12" y1="15" x2="12" y2="3"/>
                            </svg>
                        </button>
                    </div>
                </div>
            `,
            "760px"
        );

        backdrop.querySelector("[data-close-mv-toggle]")?.addEventListener("click", () => {
            const list = backdrop.querySelector("[data-close-mv-list]");
            const caret = backdrop.querySelector("[data-close-caret]");
            if (!list) return;
            const willOpen = list.hasAttribute("hidden");
            if (willOpen) {
                list.removeAttribute("hidden");
                if (caret) caret.innerHTML = "&#9662;";
            } else {
                list.setAttribute("hidden", "");
                if (caret) caret.innerHTML = "&#9656;";
            }
        });

        backdrop.querySelector("[data-open-arqueo]")?.addEventListener("click", () => {
            backdrop.remove();
            this.openCashCountModal("Arqueo de Cierre");
        });

        backdrop.querySelector("[data-close-movement]")?.addEventListener("click", () => {
            backdrop.remove();
            this.openCashMovementModal();
        });

        backdrop.querySelector("[data-close-daily]")?.addEventListener("click", () => {
            this.openDailySalesSummaryModal(preview, displayRows);
        });

        const updateDiff = (inp) => {
            const mop = inp.dataset.closeMop;
            const expected = Number(inp.dataset.expected || 0);
            const closing = Math.max(0, Number(inp.value || 0));
            const diff = Number((closing - expected).toFixed(2));
            const countedEl = [...backdrop.querySelectorAll("[data-close-counted]")].find(el => el.dataset.closeCounted === mop);
            if (countedEl) countedEl.textContent = this.formatMoney(closing);
            if (hideExpected) return;
            const diffEl = [...backdrop.querySelectorAll("[data-close-diff]")].find(el => el.dataset.closeDiff === mop);
            const diffRow = [...backdrop.querySelectorAll("[data-close-diff-row]")].find(el => el.dataset.closeDiffRow === mop);
            if (diffEl) diffEl.textContent = this.formatMoney(diff);
            if (diffRow) diffRow.classList.toggle("has-diff", Math.abs(diff) >= 0.01);
        };

        backdrop.querySelectorAll("[data-close-mop]").forEach(inp => {
            inp.addEventListener("input", () => updateDiff(inp));
            updateDiff(inp);
        });

        backdrop.querySelectorAll("[data-close-clear]").forEach(btn => {
            btn.addEventListener("click", () => {
                const mop = btn.dataset.closeClear;
                const inp = [...backdrop.querySelectorAll("[data-close-mop]")].find(el => el.dataset.closeMop === mop);
                if (!inp) return;
                inp.value = "0.00";
                updateDiff(inp);
                inp.focus();
                inp.select();
            });
        });

        let closingBusy = false;
        const closeConfirmBtn = backdrop.querySelector("[data-close-confirm]");
        const diffContinueBtn = backdrop.querySelector("[data-diff-continue]");
        const executeClose = async () => {
            if (closingBusy) return;
            closingBusy = true;
            const prevConfirmText = closeConfirmBtn ? closeConfirmBtn.textContent : "";
            if (closeConfirmBtn) {
                closeConfirmBtn.disabled = true;
                closeConfirmBtn.textContent = "Cerrando…";
            }
            if (diffContinueBtn) diffContinueBtn.disabled = true;
            const enteredByMop = {};
            backdrop.querySelectorAll("[data-close-mop]").forEach(inp => {
                enteredByMop[inp.dataset.closeMop] = Math.max(0, Number(inp.value || 0));
            });
            const closingAmounts = rows.map(r => ({
                mode_of_payment: r.mode_of_payment,
                closing_amount: enteredByMop[r.mode_of_payment] !== undefined
                    ? enteredByMop[r.mode_of_payment]
                    : Number(r.expected_amount || 0),
            }));
            const note = (backdrop.querySelector("[data-close-note]")?.value || "").trim();
            try {
                const closeRes = await frappe.call({
                    method: "restaurant.pos.close_pos_shift",
                    args: {
                        pos_opening_shift: shift.name,
                        closing_amounts: closingAmounts,
                        note,
                    },
                    freeze: true,
                    freeze_message: "Cerrando turno y registrando el cierre de caja...",
                });
                backdrop.remove();
                const prof = this.getActivePosProfileObj();
                this.bootstrap.opening_shift = null;
                const closingDoc = closeRes.message?.pos_closing_shift;
                frappe.show_alert({
                    message: closingDoc
                        ? `Turno POS cerrado correctamente (Cierre: ${this.escape(closingDoc)})`
                        : "Turno de caja cerrado correctamente",
                    indicator: "green",
                });
                const fmt = prof.close_pos_format;
                if (closingDoc && fmt) {
                    this.openPosaPrintView("POS Closing Shift", closingDoc, fmt, prof.letter_head);
                }
                this.openShiftDialog();
            } finally {
                closingBusy = false;
                if (closeConfirmBtn && closeConfirmBtn.isConnected) {
                    closeConfirmBtn.disabled = false;
                    closeConfirmBtn.textContent = prevConfirmText;
                }
                if (diffContinueBtn && diffContinueBtn.isConnected) diffContinueBtn.disabled = false;
            }
        };

        const warnOverlay = backdrop.querySelector("[data-close-warn]");
        const warnSummary = backdrop.querySelector("[data-close-warn-summary]");
        backdrop.querySelectorAll("[data-diff-cancel]").forEach(btn => {
            btn.addEventListener("click", () => warnOverlay?.setAttribute("hidden", ""));
        });
        backdrop.querySelector("[data-diff-continue]")?.addEventListener("click", () => {
            warnOverlay?.setAttribute("hidden", "");
            executeClose();
        });

        backdrop.querySelector("[data-close-confirm]").addEventListener("click", () => {
            if (!hideExpected) {
                const diffs = [];
                backdrop.querySelectorAll("[data-close-mop]").forEach(inp => {
                    const expected = Number(inp.dataset.expected || 0);
                    const closing = Math.max(0, Number(inp.value || 0));
                    const diff = Number((closing - expected).toFixed(2));
                    if (Math.abs(diff) >= 0.01) {
                        diffs.push({ mop: inp.dataset.closeMop, diff });
                    }
                });
                if (diffs.length && warnOverlay) {
                    if (warnSummary) {
                        warnSummary.innerHTML = diffs.map(d => `
                            <div class="rpos-close-warn-item">
                                <span>${this.escape(d.mop)}</span>
                                <strong>${this.formatMoney(d.diff)}</strong>
                            </div>
                        `).join("");
                    }
                    warnOverlay.removeAttribute("hidden");
                    return;
                }
            }
            executeClose();
        });
    }

    openDailySalesSummaryModal(preview, displayRows) {
        const movements = preview.cash_movements?.movements || [];
        const backdrop = this.createModal(
            "Venta Diaria del Turno",
            `
                <div class="rpos-posa-meta-bar">
                    <span><strong>Perfil:</strong> ${this.escape(preview.pos_profile)}</span>
                    <span><strong>Turno:</strong> ${this.escape(preview.pos_opening_shift)}</span>
                    <span><strong>Cajero:</strong> ${this.escape(preview.cashier_name || preview.user)}</span>
                    <span><strong>Órdenes:</strong> ${Number(preview.invoice_count || 0)}</span>
                    <span><strong>Total Ventas:</strong> ${this.formatMoney(preview.total_sales || 0)}</span>
                </div>
                <table class="rpos-posa-table">
                    <thead>
                        <tr>
                            <th>Método de Pago</th>
                            <th class="is-num">Apertura</th>
                            <th class="is-num">Ventas</th>
                            <th class="is-num">Mov. Efectivo</th>
                            <th class="is-num">Esperado</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${(displayRows || []).map(r => `
                            <tr>
                                <td><strong>${this.escape(r.mode_of_payment)}</strong></td>
                                <td class="is-num">${this.formatMoney(r.opening_amount || 0)}</td>
                                <td class="is-num">${this.formatMoney(r.sales_amount || 0)}</td>
                                <td class="is-num">${this.formatMoney(r.cash_movement_net || 0)}</td>
                                <td class="is-num"><strong>${this.formatMoney(r.expected_amount || 0)}</strong></td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
                ${movements.length ? `
                    <div style="margin-top:12px;">
                        <strong style="font-size:12px;">Movimientos de Efectivo (${movements.length})</strong>
                        <div style="margin-top:6px;display:flex;flex-direction:column;gap:4px;">
                            ${movements.map(mv => `
                                <div class="rpos-arq-mv-item">
                                    <span><strong>${this.escape(mv.type_transaction)}:</strong> ${this.escape(mv.note || "-")}</span>
                                    <strong>${mv.type_transaction === "Ingreso" ? "+" : "-"}${this.formatMoney(mv.amount || 0)}</strong>
                                </div>
                            `).join("")}
                        </div>
                    </div>
                ` : ""}
            `,
            `
                <button type="button" class="rpos-btn rpos-btn-soft" data-daily-print>Imprimir Resumen</button>
                <button type="button" class="rpos-btn rpos-btn-primary" data-modal-close>Cerrar</button>
            `,
            "720px"
        );
        backdrop.querySelector("[data-daily-print]")?.addEventListener("click", () => {
            window.print();
        });
    }

    async openCashCountModal(defaultType = "Arqueo de Cierre") {
        const shift = this.bootstrap?.opening_shift;
        if (!shift) {
            this.openShiftDialog();
            return;
        }

        const previewRes = await frappe.call({
            method: "restaurant.cash.cash_count.get_cash_count_preview",
            args: { pos_opening_shift: shift.name },
            freeze: true,
            freeze_message: "Cargando arqueo de caja y datos del turno...",
        });
        let snapshot = previewRes.message;
        if (!snapshot) return;

        let countType = defaultType === "Arqueo Parcial" ? "Arqueo Parcial" : "Arqueo de Cierre";
        const hideExpected = Boolean(Number(snapshot.hide_expected_amount || 0));
        const denomState = (snapshot.denominations || []).map(d => ({
            denomination_type: d.denomination_type,
            unit_value: Number(d.unit_value || 0),
            denomination_label: d.denomination_label,
            quantity: Math.max(0, Math.floor(Number(d.quantity || 0))),
        }));
        const methodDetails = {};
        (snapshot.payment_methods || []).forEach(m => {
            if (!Number(m.is_cash)) {
                methodDetails[m.mode_of_payment] = [
                    { pos_terminal: "", bank_name: "", reference: "", amount: 0 },
                ];
            }
        });
        const commonHondurasBanks = [
            "BAC Credomatic",
            "Banco Atlántida",
            "Banco Ficohsa",
            "Banco de Occidente",
            "Banpaís",
            "Davivienda",
            "Banco Promerica",
            "Banco Lafise",
        ];
        const bankOptions = Array.from(
            new Set([...(snapshot.banks || []), ...commonHondurasBanks].filter(Boolean))
        );
        const posTerminalOptions = [
            "BAC Credomatic",
            "Banco Ficohsa",
            "Banco Atlántida",
            "Banpaís",
            "POS Principal",
            "POS Caja 2",
        ];
        let notesText = "";

        const formatCurrency = (val) => `${snapshot.currency || "L"} ${Number(val || 0).toFixed(2)}`;
        const backdrop = this.createModal(
            "Arqueo de Caja · LEAF Restaurant",
            `<div data-arq-root></div>`,
            `<div data-arq-footer style="display:flex;align-items:center;justify-content:space-between;width:100%;gap:10px;flex-wrap:wrap;"></div>`,
            "1180px"
        );
        const rootEl = backdrop.querySelector("[data-arq-root]");
        const footerEl = backdrop.querySelector("[data-arq-footer]");

        const computeTotals = () => {
            let billsTotal = 0;
            let coinsTotal = 0;
            denomState.forEach(d => {
                const qty = Math.max(0, Math.floor(Number(d.quantity || 0)));
                const sub = Number((qty * d.unit_value).toFixed(2));
                if (d.denomination_type === "Moneda") coinsTotal += sub;
                else billsTotal += sub;
            });
            billsTotal = Number(billsTotal.toFixed(2));
            coinsTotal = Number(coinsTotal.toFixed(2));
            const cashTotal = Number((billsTotal + coinsTotal).toFixed(2));

            let totalExpected = 0;
            let totalCounted = 0;
            const methods = (snapshot.payment_methods || []).map(m => {
                const isCash = Boolean(Number(m.is_cash));
                const detailRows = methodDetails[m.mode_of_payment] || [];
                const detailSum = Number(
                    detailRows
                        .reduce((acc, row) => acc + Math.max(0, Number(row.amount || 0)), 0)
                        .toFixed(2)
                );
                const counted = isCash ? cashTotal : detailSum;
                const expected = Number(m.expected_amount || 0);
                const diff = Number((counted - expected).toFixed(2));
                totalExpected += expected;
                totalCounted += counted;
                return {
                    ...m,
                    isCash,
                    detail_kind: m.detail_kind || (isCash ? "cash" : "other"),
                    counted_amount: counted,
                    difference: diff,
                };
            });
            totalExpected = Number(totalExpected.toFixed(2));
            totalCounted = Number(totalCounted.toFixed(2));
            const rawDiff = Number((totalCounted - totalExpected).toFixed(2));
            const totalDiff = Math.abs(rawDiff) < 0.01 ? 0 : rawDiff;
            let status = "Cuadrado";
            let statusClass = "is-status-ok";
            if (totalDiff > 0) {
                status = "Sobrante";
                statusClass = "is-status-over";
            } else if (totalDiff < 0) {
                status = "Faltante";
                statusClass = "is-status-short";
            }
            return {
                billsTotal,
                coinsTotal,
                cashTotal,
                totalExpected,
                totalCounted,
                totalDiff,
                status,
                statusClass,
                methods,
            };
        };

        const updateLiveDom = () => {
            const calc = computeTotals();
            const setText = (sel, val) => {
                const el = rootEl.querySelector(sel);
                if (el) el.textContent = val;
            };
            denomState.forEach((d, idx) => {
                const subEl = rootEl.querySelector(`[data-denom-sub="${idx}"]`);
                if (subEl) subEl.textContent = formatCurrency(d.quantity * d.unit_value);
            });
            setText("[data-arq-bills]", formatCurrency(calc.billsTotal));
            setText("[data-arq-cash]", formatCurrency(calc.cashTotal));
            setText("[data-arq-kpi-cash]", formatCurrency(calc.cashTotal));
            setText("[data-arq-kpi-counted]", formatCurrency(calc.totalCounted));
            if (!hideExpected) {
                setText("[data-arq-kpi-diff]", formatCurrency(calc.totalDiff));
                setText("[data-arq-kpi-status]", calc.status);
                const statusBox = rootEl.querySelector("[data-arq-kpi-status-box]");
                if (statusBox) {
                    statusBox.classList.remove("is-status-ok", "is-status-over", "is-status-short");
                    statusBox.classList.add(calc.statusClass);
                }
            }

            calc.methods.forEach(m => {
                const countedInput = rootEl.querySelector(`[data-arq-mop-counted="${CSS.escape(m.mode_of_payment)}"]`);
                if (countedInput) countedInput.value = m.counted_amount.toFixed(2);
                const detailSub = rootEl.querySelector(`[data-arq-detail-sub="${CSS.escape(m.mode_of_payment)}"]`);
                if (detailSub) detailSub.textContent = formatCurrency(m.counted_amount);

                const diffEl = rootEl.querySelector(`[data-arq-mop-diff="${CSS.escape(m.mode_of_payment)}"]`);
                if (diffEl && !hideExpected) {
                    diffEl.textContent = formatCurrency(m.difference);
                    diffEl.classList.remove("is-positive", "is-negative");
                    if (m.difference > 0.009) diffEl.classList.add("is-positive");
                    else if (m.difference < -0.009) diffEl.classList.add("is-negative");
                }
            });
        };

        const renderConfirmedState = (saved) => {
            const c = saved.cash_count;
            const fmts = saved.print_formats || {
                ticket: "Arqueo de Caja - Ticket 80mm",
                letter: "Arqueo de Caja - Carta",
            };
            const prof = this.getActivePosProfileObj();
            const badgeStyle =
                c.status === "Cuadrado"
                    ? "background:var(--rpos-tint-green, #dcfce7);color:var(--rpos-ink-green, #166534);border:1px solid #86efac;"
                    : c.status === "Sobrante"
                        ? "background:var(--rpos-tint-blue, #dbeafe);color:var(--rpos-ink-blue, #1e40af);border:1px solid #93c5fd;"
                        : "background:var(--rpos-tint-red, #fee2e2);color:var(--rpos-ink-red, #991b1b);border:1px solid #fca5a5;";

            rootEl.innerHTML = `
                <div class="rpos-arq-done-box">
                    <div class="rpos-arq-done-badge" style="${badgeStyle}">${this.escape(c.status)} · ${this.escape(c.count_type)}</div>
                    <h3 style="margin:4px 0 6px;font-size:20px;font-weight:800;color:var(--rpos-text, #0f172a);">
                        Arqueo ${this.escape(c.name)} registrado correctamente
                    </h3>
                    <p style="margin:0 0 14px;color:var(--rpos-muted, #475569);font-size:13px;">
                        ${c.pos_closing_shift
                    ? `Turno <strong>${this.escape(c.pos_opening_shift)}</strong> cerrado con comprobante de cierre <strong>${this.escape(c.pos_closing_shift)}</strong>.`
                    : `Arqueo parcial guardado para el turno <strong>${this.escape(c.pos_opening_shift)}</strong>.`}
                    </p>
                    <div class="rpos-arq-kpis" style="max-width:780px;margin:0 auto 14px;text-align:left;">
                        <div class="rpos-arq-kpi">
                            <div class="rpos-arq-kpi-lbl">Efectivo Físico</div>
                            <div class="rpos-arq-kpi-val">${this.escape(formatCurrency(c.cash_counted_total))}</div>
                        </div>
                        <div class="rpos-arq-kpi">
                            <div class="rpos-arq-kpi-lbl">Total Esperado</div>
                            <div class="rpos-arq-kpi-val">${this.escape(formatCurrency(c.total_expected))}</div>
                        </div>
                        <div class="rpos-arq-kpi">
                            <div class="rpos-arq-kpi-lbl">Total Contado</div>
                            <div class="rpos-arq-kpi-val">${this.escape(formatCurrency(c.total_counted))}</div>
                        </div>
                        <div class="rpos-arq-kpi ${c.status === "Cuadrado" ? "is-status-ok" : c.status === "Sobrante" ? "is-status-over" : "is-status-short"}">
                            <div class="rpos-arq-kpi-lbl">Diferencia Final</div>
                            <div class="rpos-arq-kpi-val">${this.escape(formatCurrency(c.total_difference))}</div>
                        </div>
                    </div>
                    <div class="rpos-arq-print-actions">
                        <button type="button" class="rpos-btn rpos-btn-primary" data-print-ticket>
                            Imprimir Ticket (80mm)
                        </button>
                        <button type="button" class="rpos-btn rpos-btn-soft" data-print-letter>
                            Imprimir Tamaño Carta
                        </button>
                    </div>
                </div>
            `;

            footerEl.innerHTML = `
                <span style="font-size:12px;color:var(--rpos-muted, #64748b);">Puedes reimprimir este arqueo en cualquier momento desde el módulo Restaurante.</span>
                <button type="button" class="rpos-posa-btn-success" data-arq-finish>Finalizar</button>
            `;

            rootEl.querySelector("[data-print-ticket]")?.addEventListener("click", () => {
                this.openPosaPrintView("Restaurant Cash Count", c.name, fmts.ticket, prof.letter_head);
            });
            rootEl.querySelector("[data-print-letter]")?.addEventListener("click", () => {
                this.openPosaPrintView("Restaurant Cash Count", c.name, fmts.letter, prof.letter_head);
            });
            footerEl.querySelector("[data-arq-finish]")?.addEventListener("click", () => {
                backdrop.remove();
                if (c.pos_closing_shift) {
                    this.bootstrap.opening_shift = null;
                    this.openShiftDialog();
                }
            });
        };

        const renderWorkspace = () => {
            const calc = computeTotals();
            const bills = denomState.map((d, idx) => ({ ...d, idx })).filter(d => d.denomination_type !== "Moneda");
            const coins = denomState.map((d, idx) => ({ ...d, idx })).filter(d => d.denomination_type === "Moneda");
            const nonCashMethods = calc.methods.filter(m => !m.isCash);

            const renderDenomRows = (items) => items.map(d => `
                <div class="rpos-arq-denom-row">
                    <span class="rpos-arq-denom-label">${this.escape(d.denomination_label)}</span>
                    <div class="rpos-arq-stepper">
                        <button type="button" class="rpos-arq-step-btn" data-denom-dec="${d.idx}" aria-label="Restar 1">-</button>
                        <input type="number" min="0" step="1" class="rpos-arq-qty-input" data-denom-qty="${d.idx}" value="${d.quantity}" aria-label="Cantidad de ${this.escape(d.denomination_label)}">
                        <button type="button" class="rpos-arq-step-btn" data-denom-inc="${d.idx}" aria-label="Sumar 1">+</button>
                    </div>
                    <span class="rpos-arq-denom-sub" data-denom-sub="${d.idx}">${this.escape(formatCurrency(d.quantity * d.unit_value))}</span>
                </div>
            `).join("");

            const renderNonCashCards = () => nonCashMethods.map((m, idx) => {
                const mop = m.mode_of_payment;
                const isCard = m.detail_kind === "card";
                const rows = methodDetails[mop] || [{ pos_terminal: "", bank_name: "", reference: "", amount: 0 }];
                const firstColLabel = isCard ? "POS" : "Nombre del Banco";
                const firstFieldKey = isCard ? "pos_terminal" : "bank_name";
                const firstPlaceholder = isCard ? "Ej. BAC / Ficohsa / POS 1" : "Nombre del banco";
                const listId = isCard ? "rpos-arq-pos-list" : "rpos-arq-bank-list";

                return `
                    <div class="rpos-arq-card">
                        <div class="rpos-arq-card-head">
                            <h4 class="rpos-arq-card-title">${idx + 2}. ${this.escape(mop)}</h4>
                            <div style="display:flex;align-items:center;gap:8px;">
                                <span class="rpos-arq-sec-tag">Total: <strong data-arq-detail-sub="${this.escape(mop)}">${this.escape(formatCurrency(m.counted_amount))}</strong></span>
                                <button type="button" class="rpos-btn rpos-btn-soft" style="padding:4px 9px;font-size:11px;" data-arq-add-detail="${this.escape(mop)}">+ Agregar</button>
                            </div>
                        </div>
                        <div class="rpos-arq-det-head">
                            <span>${firstColLabel}</span>
                            <span>Referencia</span>
                            <span style="text-align:right;">Monto</span>
                            <span></span>
                        </div>
                        <div class="rpos-arq-det-list">
                            ${rows.map((row, rIdx) => `
                                <div class="rpos-arq-det-row">
                                    <input type="text" class="rpos-arq-det-inp" list="${listId}" aria-label="${firstColLabel}: ${this.escape(mop)}"
                                        placeholder="${firstPlaceholder}"
                                        data-arq-det-mop="${this.escape(mop)}"
                                        data-arq-det-idx="${rIdx}"
                                        data-arq-det-field="${firstFieldKey}"
                                        value="${this.escape(row[firstFieldKey] || "")}">
                                    <input type="text" class="rpos-arq-det-inp" aria-label="Referencia: ${this.escape(mop)}"
                                        placeholder="Núm. referencia"
                                        data-arq-det-mop="${this.escape(mop)}"
                                        data-arq-det-idx="${rIdx}"
                                        data-arq-det-field="reference"
                                        value="${this.escape(row.reference || "")}">
                                    <input type="number" step="0.01" min="0" class="rpos-arq-det-amt" aria-label="Monto: ${this.escape(mop)}"
                                        data-arq-det-mop="${this.escape(mop)}"
                                        data-arq-det-idx="${rIdx}"
                                        data-arq-det-field="amount"
                                        value="${Number(row.amount || 0).toFixed(2)}">
                                    <button type="button" class="rpos-arq-det-del" title="Quitar o limpiar fila"
                                        data-arq-del-mop="${this.escape(mop)}"
                                        data-arq-del-idx="${rIdx}">&times;</button>
                                </div>
                            `).join("")}
                        </div>
                    </div>
                `;
            }).join("");

            rootEl.innerHTML = `
                <datalist id="rpos-arq-pos-list">
                    ${posTerminalOptions.map(p => `<option value="${this.escape(p)}"></option>`).join("")}
                </datalist>
                <datalist id="rpos-arq-bank-list">
                    ${bankOptions.map(b => `<option value="${this.escape(b)}"></option>`).join("")}
                </datalist>

                <div class="rpos-arq-topbar">
                    <div class="rpos-arq-meta">
                        <span class="rpos-arq-meta-pill">Perfil: <strong>${this.escape(snapshot.pos_profile)}</strong></span>
                        <span class="rpos-arq-meta-pill">Turno: <strong>${this.escape(snapshot.pos_opening_shift)}</strong></span>
                        <span class="rpos-arq-meta-pill">Cajero: <strong>${this.escape(snapshot.cashier_name || snapshot.cashier)}</strong></span>
                        <span class="rpos-arq-meta-pill">Facturas: <strong>${Number(snapshot.invoice_count || 0)}</strong> (${this.escape(formatCurrency(snapshot.total_sales))})</span>
                    </div>
                    <div class="rpos-arq-type-switch" role="group" aria-label="Tipo de Arqueo">
                        <button type="button" class="rpos-arq-type-btn ${countType === "Arqueo Parcial" ? "is-active" : ""}" data-arq-type="Arqueo Parcial">Arqueo Parcial</button>
                        <button type="button" class="rpos-arq-type-btn ${countType === "Arqueo de Cierre" ? "is-active" : ""}" data-arq-type="Arqueo de Cierre">Arqueo de Cierre</button>
                    </div>
                </div>

                <div class="rpos-arq-kpis">
                    <div class="rpos-arq-kpi">
                        <div class="rpos-arq-kpi-lbl">Efectivo Contado</div>
                        <div class="rpos-arq-kpi-val" data-arq-kpi-cash>${this.escape(formatCurrency(calc.cashTotal))}</div>
                        <div class="rpos-arq-kpi-sub">Billetes en Lempiras</div>
                    </div>
                    <div class="rpos-arq-kpi">
                        <div class="rpos-arq-kpi-lbl">Total Contado</div>
                        <div class="rpos-arq-kpi-val" data-arq-kpi-counted>${this.escape(formatCurrency(calc.totalCounted))}</div>
                        <div class="rpos-arq-kpi-sub">Efectivo + Tarjetas / Bancos</div>
                    </div>
                    <div class="rpos-arq-kpi">
                        <div class="rpos-arq-kpi-lbl">Total Esperado</div>
                        <div class="rpos-arq-kpi-val">${hideExpected ? "Oculto" : this.escape(formatCurrency(calc.totalExpected))}</div>
                        <div class="rpos-arq-kpi-sub">${hideExpected ? "Modo arqueo ciego" : "Apertura + Ventas + Movs."}</div>
                    </div>
                    <div class="rpos-arq-kpi ${hideExpected ? "" : calc.statusClass}" data-arq-kpi-status-box>
                        <div class="rpos-arq-kpi-lbl">Diferencia / Estado</div>
                        <div class="rpos-arq-kpi-val" data-arq-kpi-diff>${hideExpected ? "—" : this.escape(formatCurrency(calc.totalDiff))}</div>
                        <div class="rpos-arq-kpi-sub" data-arq-kpi-status>${hideExpected ? "Se valida al guardar" : this.escape(calc.status)}</div>
                    </div>
                </div>

                <div class="rpos-arq-grid">
                    <div>
                        <div class="rpos-arq-card">
                            <div class="rpos-arq-card-head">
                                <h4 class="rpos-arq-card-title"><span class="rpos-arq-step-badge">1</span> Conteo de Efectivo (Lempiras)</h4>
                                <button type="button" class="rpos-btn rpos-btn-soft" style="padding:4px 9px;font-size:11px;" data-arq-reset-denom>Limpiar</button>
                            </div>
                            <div class="rpos-arq-denom-group">Billetes</div>
                            <div class="rpos-arq-denom-list">${renderDenomRows(bills)}</div>
                            ${coins.length ? `
                                <div class="rpos-arq-denom-group">Monedas</div>
                                <div class="rpos-arq-denom-list">${renderDenomRows(coins)}</div>
                            ` : ""}
                            <div class="rpos-arq-denom-footer">
                                <span>Billetes: <strong data-arq-bills>${this.escape(formatCurrency(calc.billsTotal))}</strong></span>
                                <span>Total Efectivo: <strong data-arq-cash>${this.escape(formatCurrency(calc.cashTotal))}</strong></span>
                            </div>
                        </div>

                        ${renderNonCashCards()}
                    </div>

                    <div>
                        <div class="rpos-arq-card">
                            <div class="rpos-arq-card-head">
                                <h4 class="rpos-arq-card-title"><span class="rpos-arq-step-badge">2</span> Conciliación por Método de Pago</h4>
                                <span class="rpos-arq-sec-tag">Sistema vs Contado</span>
                            </div>
                            <table class="rpos-arq-table">
                                <thead>
                                    <tr>
                                        <th>Método</th>
                                        <th class="num">Apertura</th>
                                        <th class="num">Ventas</th>
                                        ${hideExpected ? "" : '<th class="num">Esperado</th>'}
                                        <th class="num">Contado (${this.escape(snapshot.currency || "L")})</th>
                                        ${hideExpected ? "" : '<th class="num">Diferencia</th>'}
                                    </tr>
                                </thead>
                                <tbody>
                                    ${calc.methods.map(m => `
                                        <tr>
                                            <td>
                                                <strong>${this.escape(m.mode_of_payment)}</strong>
                                                ${m.isCash ? '<span class="rpos-arq-cash-chip">Conteo físico</span>' : ""}
                                            </td>
                                            <td class="num">${this.escape(formatCurrency(m.opening_amount))}</td>
                                            <td class="num">${this.escape(formatCurrency(m.sales_amount))}</td>
                                            ${hideExpected ? "" : `<td class="num"><strong>${this.escape(formatCurrency(m.expected_amount))}</strong></td>`}
                                            <td class="num">
                                                <input type="number" step="0.01" min="0" aria-label="Monto contado: ${this.escape(m.mode_of_payment)}"
                                                    class="rpos-arq-counted-inp"
                                                    data-arq-mop-counted="${this.escape(m.mode_of_payment)}"
                                                    value="${m.counted_amount.toFixed(2)}"
                                                    readonly
                                                    title="${m.isCash ? "Se calcula automáticamente desde el conteo de billetes" : "Se calcula automáticamente desde el detalle de este método"}">
                                            </td>
                                            ${hideExpected ? "" : `<td class="num"><span class="rpos-posa-diff" data-arq-mop-diff="${this.escape(m.mode_of_payment)}"></span></td>`}
                                        </tr>
                                    `).join("")}
                                </tbody>
                            </table>
                        </div>

                        <div class="rpos-arq-card">
                            <div class="rpos-arq-card-head">
                                <h4 class="rpos-arq-card-title"><span class="rpos-arq-step-badge">3</span> Ingresos y Egresos del Turno</h4>
                                <span style="font-size:11.5px;color:var(--rpos-text, #334155);">
                                    +<strong style="color:var(--rpos-ink-green, #15803d);">${this.escape(formatCurrency(snapshot.total_income))}</strong> ·
                                    -<strong style="color:var(--rpos-ink-red, #b91c1c);">${this.escape(formatCurrency(snapshot.total_expense))}</strong>
                                </span>
                            </div>
                            <div class="rpos-arq-mv-form">
                                <select class="rpos-input" data-arq-mv-type aria-label="Tipo de movimiento">
                                    <option value="Retiro">Egreso / Retiro (-)</option>
                                    <option value="Ingreso">Ingreso Extra (+)</option>
                                </select>
                                <input type="number" step="0.01" min="0.01" class="rpos-input" data-arq-mv-amount aria-label="Monto del movimiento en lempiras" placeholder="Monto (L)">
                                <input type="text" class="rpos-input" data-arq-mv-note aria-label="Motivo del movimiento" placeholder="Motivo (ej. Compra de hielo / Fondo extra)">
                                <button type="button" class="rpos-btn rpos-btn-primary" data-arq-mv-add>Agregar</button>
                            </div>
                            <div class="rpos-arq-mv-list">
                                ${(snapshot.movements || []).length ? snapshot.movements.map(mv => `
                                    <div class="rpos-arq-mv-item">
                                        <div>
                                            <span class="rpos-badge ${mv.type_transaction === "Ingreso" ? "is-success" : "is-danger"}" style="margin-right:6px;">
                                                ${this.escape(mv.type_transaction)}
                                            </span>
                                            <span>${this.escape(mv.note || "Sin descripción")}</span>
                                            <span style="color:var(--rpos-muted, #64748b);font-size:11px;margin-left:6px;">(${this.escape(mv.name)})</span>
                                        </div>
                                        <strong style="font-variant-numeric:tabular-nums;color:${mv.type_transaction === "Ingreso" ? "#15803d" : "#b91c1c"};">
                                            ${mv.type_transaction === "Ingreso" ? "+" : "-"}${this.escape(formatCurrency(mv.amount))}
                                        </strong>
                                    </div>
                                `).join("") : `<div style="font-size:12px;color:var(--rpos-muted, #64748b);padding:4px 2px;">No hay ingresos ni retiros registrados en este turno.</div>`}
                            </div>
                        </div>

                        <div class="rpos-arq-card" style="margin-bottom:0;">
                            <div class="rpos-arq-card-head">
                                <h4 class="rpos-arq-card-title"><span class="rpos-arq-step-badge">4</span> Observaciones e Historial del Turno</h4>
                            </div>
                            <label for="rpos-arq-notes">Observaciones del arqueo</label>
                            <textarea id="rpos-arq-notes" class="rpos-input" rows="2" data-arq-notes placeholder="Observaciones del arqueo (motivo de diferencia, billetes deteriorados, cierre de datafono, etc.)">${this.escape(notesText)}</textarea>
                            ${(snapshot.recent_counts || []).length ? `
                                <div style="margin-top:8px;font-size:11.5px;color:var(--rpos-muted, #475569);">
                                    <strong>Arqueos previos en este turno:</strong>
                                    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:5px;">
                                        ${snapshot.recent_counts.map(rc => `
                                            <span style="display:inline-flex;align-items:center;gap:6px;background:var(--rpos-soft, #f1f5f9);border:1px solid var(--rpos-line, #cbd5e1);border-radius:6px;padding:3px 8px;">
                                                <strong>${this.escape(rc.name)}</strong> (${this.escape(rc.status)})
                                                <button type="button" class="rpos-btn rpos-btn-soft" style="padding:2px 6px;font-size:10px;" data-reprint-id="${this.escape(rc.name)}" data-reprint-fmt="ticket">Ticket</button>
                                                <button type="button" class="rpos-btn rpos-btn-soft" style="padding:2px 6px;font-size:10px;" data-reprint-id="${this.escape(rc.name)}" data-reprint-fmt="letter">Carta</button>
                                            </span>
                                        `).join("")}
                                    </div>
                                </div>
                            ` : ""}
                        </div>
                    </div>
                </div>
            `;

            const submitLabel = countType === "Arqueo de Cierre"
                ? "Guardar Arqueo y Cerrar Turno"
                : "Guardar Arqueo Parcial";
            footerEl.innerHTML = `
                <span style="font-size:12px;color:var(--rpos-muted, #475569);">
                    ${countType === "Arqueo de Cierre"
                    ? "Al guardar se registrará el arqueo y se generará automáticamente el Cierre de Turno POS."
                    : "El arqueo parcial queda guardado y validado sin cerrar el turno actual."}
                </span>
                <div style="display:flex;gap:8px;align-items:center;">
                    <button type="button" class="rpos-posa-btn-error" data-modal-close>Cancelar</button>
                    <button type="button" class="rpos-posa-btn-success" data-arq-submit>${submitLabel}</button>
                </div>
            `;

            footerEl.querySelectorAll("[data-modal-close]").forEach(btn => {
                btn.addEventListener("click", () => backdrop.remove());
            });

            rootEl.querySelectorAll("[data-arq-type]").forEach(btn => {
                btn.addEventListener("click", () => {
                    countType = btn.dataset.arqType;
                    renderWorkspace();
                });
            });

            rootEl.querySelector("[data-arq-reset-denom]")?.addEventListener("click", () => {
                const hasCounted = denomState.some(d => Number(d.quantity || 0) > 0);
                if (!hasCounted) return;
                frappe.confirm(
                    "¿Deseas reiniciar a cero todas las cantidades contadas de billetes y monedas?",
                    () => {
                        denomState.forEach(d => { d.quantity = 0; });
                        renderWorkspace();
                    }
                );
            });

            rootEl.querySelectorAll("[data-denom-dec]").forEach(btn => {
                btn.addEventListener("click", () => {
                    const idx = Number(btn.dataset.denomDec);
                    denomState[idx].quantity = Math.max(0, denomState[idx].quantity - 1);
                    const inp = rootEl.querySelector(`[data-denom-qty="${idx}"]`);
                    if (inp) inp.value = denomState[idx].quantity;
                    updateLiveDom();
                });
            });

            rootEl.querySelectorAll("[data-denom-inc]").forEach(btn => {
                btn.addEventListener("click", () => {
                    const idx = Number(btn.dataset.denomInc);
                    denomState[idx].quantity = Math.max(0, denomState[idx].quantity + 1);
                    const inp = rootEl.querySelector(`[data-denom-qty="${idx}"]`);
                    if (inp) inp.value = denomState[idx].quantity;
                    updateLiveDom();
                });
            });

            rootEl.querySelectorAll("[data-denom-qty]").forEach(inp => {
                inp.addEventListener("input", () => {
                    const idx = Number(inp.dataset.denomQty);
                    denomState[idx].quantity = Math.max(0, Math.floor(Number(inp.value || 0)));
                    updateLiveDom();
                });
            });

            rootEl.querySelectorAll("[data-arq-add-detail]").forEach(btn => {
                btn.addEventListener("click", () => {
                    const mop = btn.dataset.arqAddDetail;
                    if (!methodDetails[mop]) methodDetails[mop] = [];
                    methodDetails[mop].push({ pos_terminal: "", bank_name: "", reference: "", amount: 0 });
                    renderWorkspace();
                });
            });

            rootEl.querySelectorAll("[data-arq-det-field]").forEach(inp => {
                inp.addEventListener("input", () => {
                    const mop = inp.dataset.arqDetMop;
                    const idx = Number(inp.dataset.arqDetIdx);
                    const field = inp.dataset.arqDetField;
                    const row = methodDetails[mop]?.[idx];
                    if (!row) return;
                    if (field === "amount") {
                        row.amount = Math.max(0, Number(inp.value || 0));
                        updateLiveDom();
                    } else {
                        row[field] = inp.value;
                    }
                });
            });

            rootEl.querySelectorAll("[data-arq-del-mop]").forEach(btn => {
                btn.addEventListener("click", () => {
                    const mop = btn.dataset.arqDelMop;
                    const idx = Number(btn.dataset.arqDelIdx);
                    const rows = methodDetails[mop];
                    if (!rows) return;
                    if (rows.length > 1) {
                        rows.splice(idx, 1);
                    } else {
                        rows[0] = { pos_terminal: "", bank_name: "", reference: "", amount: 0 };
                    }
                    renderWorkspace();
                });
            });

            rootEl.querySelector("[data-arq-notes]")?.addEventListener("input", (e) => {
                notesText = e.target.value;
            });

            rootEl.querySelectorAll("[data-reprint-id]").forEach(btn => {
                btn.addEventListener("click", () => {
                    const prof = this.getActivePosProfileObj();
                    const fmt = btn.dataset.reprintFmt === "ticket"
                        ? (snapshot.print_formats?.ticket || "Arqueo de Caja - Ticket 80mm")
                        : (snapshot.print_formats?.letter || "Arqueo de Caja - Carta");
                    this.openPosaPrintView("Restaurant Cash Count", btn.dataset.reprintId, fmt, prof.letter_head);
                });
            });

            const arqMvAddBtn = rootEl.querySelector("[data-arq-mv-add]");
            arqMvAddBtn?.addEventListener("click", async () => {
                if (arqMvAddBtn.disabled) return;
                const typeTx = rootEl.querySelector("[data-arq-mv-type]")?.value || "Retiro";
                const amt = Number(rootEl.querySelector("[data-arq-mv-amount]")?.value || 0);
                const note = (rootEl.querySelector("[data-arq-mv-note]")?.value || "").trim();
                if (!(amt > 0)) {
                    frappe.show_alert({ message: "Ingresa un monto mayor que cero para el movimiento.", indicator: "orange" });
                    return;
                }
                if (!note) {
                    frappe.show_alert({ message: "Ingresa el motivo o descripción del ingreso/egreso.", indicator: "orange" });
                    return;
                }
                const prevText = arqMvAddBtn.textContent;
                arqMvAddBtn.disabled = true;
                arqMvAddBtn.textContent = "Guardando…";
                try {
                    const mvRes = await frappe.call({
                        method: "restaurant.cash.cash_count.register_cash_count_movement",
                        args: {
                            type_transaction: typeTx,
                            amount: amt,
                            note,
                            pos_opening_shift: snapshot.pos_opening_shift,
                        },
                        freeze: true,
                        freeze_message: "Registrando movimiento de efectivo...",
                    });
                    if (mvRes.message) {
                        snapshot = mvRes.message;
                        (snapshot.payment_methods || []).forEach(m => {
                            if (!Number(m.is_cash) && !methodDetails[m.mode_of_payment]) {
                                methodDetails[m.mode_of_payment] = [
                                    { pos_terminal: "", bank_name: "", reference: "", amount: 0 },
                                ];
                            }
                        });
                        frappe.show_alert({ message: `${this.escape(typeTx)} registrado y descontado/sumado en el arqueo.`, indicator: "green" });
                        renderWorkspace();
                    }
                } finally {
                    if (arqMvAddBtn.isConnected) {
                        arqMvAddBtn.disabled = false;
                        arqMvAddBtn.textContent = prevText;
                    }
                }
            });

            const arqSubmitBtn = footerEl.querySelector("[data-arq-submit]");
            arqSubmitBtn?.addEventListener("click", async () => {
                if (arqSubmitBtn.disabled) return;
                arqSubmitBtn.disabled = true;
                try {
                    const currentCalc = computeTotals();
                    const paymentDetailsPayload = [];
                    currentCalc.methods.forEach(m => {
                        if (m.isCash) return;
                        (methodDetails[m.mode_of_payment] || []).forEach(row => {
                            const amt = Math.max(0, Number(row.amount || 0));
                            const posTerm = (row.pos_terminal || "").trim();
                            const bankName = (row.bank_name || "").trim();
                            const ref = (row.reference || "").trim();
                            if (amt > 0 || posTerm || bankName || ref) {
                                paymentDetailsPayload.push({
                                    mode_of_payment: m.mode_of_payment,
                                    pos_terminal: posTerm,
                                    bank_name: bankName,
                                    reference: ref,
                                    amount: amt,
                                });
                            }
                        });
                    });
                    const payload = {
                        pos_opening_shift: snapshot.pos_opening_shift,
                        count_type: countType,
                        notes: notesText,
                        denominations: denomState.map(d => ({
                            denomination_type: d.denomination_type,
                            unit_value: d.unit_value,
                            denomination_label: d.denomination_label,
                            quantity: Math.max(0, Math.floor(Number(d.quantity || 0))),
                        })),
                        payment_methods: currentCalc.methods.map(m => ({
                            mode_of_payment: m.mode_of_payment,
                            counted_amount: m.counted_amount,
                        })),
                        payment_details: paymentDetailsPayload,
                    };

                    const saveRes = await frappe.call({
                        method: "restaurant.cash.cash_count.save_and_submit_cash_count",
                        args: { payload },
                        freeze: true,
                        freeze_message: countType === "Arqueo de Cierre"
                            ? "Validando arqueo y cerrando turno POS..."
                            : "Guardando y validando arqueo parcial...",
                    });
                    if (saveRes.message?.cash_count) {
                        frappe.show_alert({
                            message: `Arqueo ${this.escape(saveRes.message.cash_count.name)} guardado (${this.escape(saveRes.message.cash_count.status)}).`,
                            indicator: "green",
                        });
                        renderConfirmedState(saveRes.message);
                    }
                } finally {
                    arqSubmitBtn.disabled = false;
                }
            });

            updateLiveDom();
        };

        renderWorkspace();
    }
});
