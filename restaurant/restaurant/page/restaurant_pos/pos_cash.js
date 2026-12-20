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

        const loadPreview = async () => (await frappe.call({
            method: "restaurant.cash.cash_count.get_cash_count_preview",
            args: { pos_opening_shift: shift.name },
            freeze: true,
            freeze_message: "Cargando el arqueo de caja...",
        })).message;
        let snapshot = await loadPreview();
        if (!snapshot) return;

        const esc = (value) => this.escape(value == null ? "" : String(value));
        const money = (value) => Number(value || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const toNumber = (value) => Math.max(0, Number(value || 0)) || 0;
        const round2 = (value) => Number(Number(value || 0).toFixed(2));
        const userMoment = (value) => (value ? frappe.datetime.str_to_user(value) : "");
        const REFERENCE_LABELS = { check: "No. de cheque", card: "POS o lote", transfer: "No. de transferencia" };

        let countType = defaultType === "Arqueo Parcial" ? "Arqueo Parcial" : "Arqueo de Cierre";
        let fund = 0;
        let notes = "";
        let saved = null;
        let showImport = false;
        let showNewMovement = false;
        const imported = [];
        const denoms = (snapshot.denominations || []).map((d, idx, all) => ({
            code: all.length - idx,
            denomination_type: d.denomination_type,
            unit_value: Number(d.unit_value || 0),
            denomination_label: d.denomination_label,
            quantity: 0,
        }));
        const methods = () => snapshot.payment_methods || [];
        const details = {};
        methods().filter(m => !Number(m.is_cash)).forEach(m => { details[m.mode_of_payment] = [{ bank_name: "", reference: "", amount: 0 }]; });
        let activeTab = methods().find(m => Number(m.is_cash))?.mode_of_payment || methods()[0]?.mode_of_payment || "";
        const banks = snapshot.banks || [];

        const backdrop = this.createModal(
            "Arqueo de Caja",
            `<div class="rpos-arq" data-arq-root></div>`,
            `<div class="rpos-arq-footer" data-arq-footer></div>`,
            "1180px"
        );
        const rootEl = backdrop.querySelector("[data-arq-root]");
        const footerEl = backdrop.querySelector("[data-arq-footer]");

        const totals = () => {
            let bills = 0;
            let coins = 0;
            denoms.forEach(d => {
                const sub = d.quantity * d.unit_value;
                if (d.denomination_type === "Moneda") coins += sub; else bills += sub;
            });
            const counted = {};
            methods().forEach(m => {
                counted[m.mode_of_payment] = Number(m.is_cash)
                    ? round2(bills + coins)
                    : round2((details[m.mode_of_payment] || []).reduce((acc, row) => acc + toNumber(row.amount), 0));
            });
            const income = round2(fund + Object.values(counted).reduce((acc, v) => acc + v, 0));
            return { bills: round2(bills), coins: round2(coins), counted, income };
        };

        const movementRows = () => (snapshot.movements || []).filter(mv => imported.includes(mv.name));
        const movementTotals = () => movementRows().reduce((acc, mv) => {
            acc[mv.type_transaction === "Ingreso" ? "income" : "expense"] += Number(mv.amount || 0);
            return acc;
        }, { income: 0, expense: 0 });

        const systemOf = (mop) => saved?.payment_methods?.find(row => row.mode_of_payment === mop);
        const showSystem = () => Boolean(saved && Number(saved.show_system));
        const systemFund = () => (saved?.payment_methods || []).reduce((acc, row) => acc + Number(row.opening_amount || 0), 0);

        const renderHeader = () => `
            <section class="rpos-arq-head">
                <div class="rpos-arq-field"><span>Arqueo No.</span><strong>${saved ? esc(saved.name) : "Se asigna al grabar"}</strong></div>
                <div class="rpos-arq-field"><span>Fecha</span><strong>${esc(userMoment(saved ? saved.posting_date : frappe.datetime.now_datetime()))}</strong></div>
                <div class="rpos-arq-field"><span>Cajero</span><strong>${esc(snapshot.cashier_name || snapshot.cashier)}</strong></div>
                <div class="rpos-arq-field"><span>Estación</span><strong>${esc(snapshot.pos_profile)}</strong></div>
                <div class="rpos-arq-field"><span>Desde</span><strong>${esc(userMoment(snapshot.period_start_date))}</strong></div>
                <div class="rpos-arq-field"><span>Hasta</span><strong>${esc(userMoment(saved ? saved.posting_date : frappe.datetime.now_datetime()))}</strong></div>
                <div class="rpos-arq-field"><span>Moneda</span><strong>${esc(snapshot.currency || "HNL")}</strong></div>
                <div class="rpos-arq-type" role="group" aria-label="Tipo de arqueo">
                    ${["Arqueo Parcial", "Arqueo de Cierre"].map(type => `
                        <button type="button" class="${countType === type ? "is-active" : ""}" data-arq-type="${type}" ${saved ? "disabled" : ""}>${type}</button>
                    `).join("")}
                </div>
            </section>`;

        const renderSummary = (calc) => {
            const system = showSystem();
            const systemCell = (value) => system ? `<td class="num is-system">${money(value)}</td>` : "";
            return `
                <section class="rpos-arq-card rpos-arq-summary">
                    <table class="rpos-arq-table">
                        <thead><tr><th></th>${system ? '<th class="num">Según sistema</th>' : ""}<th class="num">Según cajero</th></tr></thead>
                        <tbody>
                            <tr>
                                <th scope="row">Fondo de caja</th>
                                ${systemCell(systemFund())}
                                <td class="num"><input type="number" min="0" step="0.01" class="rpos-arq-money" data-arq-fund value="${fund ? fund.toFixed(2) : ""}" placeholder="0.00" aria-label="Fondo de caja según cajero" ${saved ? "disabled" : ""}></td>
                            </tr>
                            ${methods().map(m => {
                                const row = systemOf(m.mode_of_payment);
                                return `<tr>
                                    <th scope="row">${esc(m.mode_of_payment)}</th>
                                    ${systemCell(row ? Number(row.expected_amount || 0) - Number(row.opening_amount || 0) : 0)}
                                    <td class="num"><span class="rpos-arq-readonly" data-arq-counted="${esc(m.mode_of_payment)}">${money(calc.counted[m.mode_of_payment])}</span></td>
                                </tr>`;
                            }).join("")}
                        </tbody>
                        <tfoot><tr>
                            <th scope="row">Total ingresos</th>
                            ${system ? `<td class="num is-system">${money(saved.total_expected)}</td>` : ""}
                            <td class="num"><strong data-arq-income>${money(calc.income)}</strong></td>
                        </tr></tfoot>
                    </table>
                    ${saved ? renderResult() : `<p class="rpos-arq-hint">Cuente el efectivo sin el fondo de caja. ${snapshot.total_expected === null
                        ? "Esta caja hace arqueo ciego: al grabar solo verá si cuadra."
                        : "Lo que dice el sistema aparece al grabar."}</p>`}
                </section>`;
        };

        const renderResult = () => {
            const tone = { Cuadrado: "is-ok", Sobrante: "is-over", Faltante: "is-short" }[saved.status] || "is-ok";
            return `
                <div class="rpos-arq-result ${tone}">
                    ${showSystem() ? `<div><span>Total caja (sistema)</span><strong>L ${money(saved.total_expected)}</strong></div>` : ""}
                    <div><span>Total caja (cajero)</span><strong>L ${money(saved.total_counted)}</strong></div>
                    <div class="rpos-arq-status"><span>${esc(saved.status)}</span>${showSystem() && saved.status !== "Cuadrado" ? `<strong>L ${money(Math.abs(saved.total_difference))}</strong>` : ""}</div>
                </div>`;
        };

        const renderCashTab = (calc) => `
            <table class="rpos-arq-table rpos-arq-denoms">
                <thead><tr><th>Cod</th><th>Denominación</th><th class="num">Cantidad</th><th class="num">Total</th></tr></thead>
                <tbody>
                    ${denoms.map((d, idx) => `
                        <tr>
                            <td>${d.code}</td>
                            <td>${esc(d.denomination_label)}</td>
                            <td class="num"><input type="number" min="0" step="1" class="rpos-arq-qty" data-arq-qty="${idx}" value="${d.quantity || ""}" placeholder="0" aria-label="Cantidad de ${esc(d.denomination_label)}" ${saved ? "disabled" : ""}></td>
                            <td class="num" data-arq-sub="${idx}">${money(d.quantity * d.unit_value)}</td>
                        </tr>`).join("")}
                </tbody>
            </table>
            <div class="rpos-arq-tab-foot">
                <span>Total billetes <strong data-arq-bills>${money(calc.bills)}</strong></span>
                <span>Total monedas <strong data-arq-coins>${money(calc.coins)}</strong></span>
                ${saved ? "" : `<button type="button" class="rpos-arq-btn is-soft" data-arq-reset>Reiniciar conteo</button>`}
            </div>`;

        const renderDetailTab = (m) => {
            const rows = details[m.mode_of_payment] || [];
            const refLabel = REFERENCE_LABELS[m.detail_kind] || "Referencia";
            return `
                <table class="rpos-arq-table">
                    <thead><tr><th>Banco</th><th>${refLabel}</th><th class="num">Monto</th><th></th></tr></thead>
                    <tbody>
                        ${rows.map((row, idx) => `
                            <tr>
                                <td>
                                    <select class="rpos-arq-input" data-arq-detail="bank_name" data-arq-row="${idx}" aria-label="Banco" ${saved ? "disabled" : ""}>
                                        <option value="">${banks.length ? "Seleccione el banco" : "No hay bancos registrados"}</option>
                                        ${banks.map(bank => `<option value="${esc(bank)}" ${bank === row.bank_name ? "selected" : ""}>${esc(bank)}</option>`).join("")}
                                    </select>
                                </td>
                                <td><input type="text" maxlength="100" class="rpos-arq-input" data-arq-detail="reference" data-arq-row="${idx}" value="${esc(row.reference)}" aria-label="${refLabel}" ${saved ? "disabled" : ""}></td>
                                <td class="num"><input type="number" min="0" step="0.01" class="rpos-arq-money" data-arq-detail="amount" data-arq-row="${idx}" value="${row.amount ? Number(row.amount).toFixed(2) : ""}" placeholder="0.00" aria-label="Monto" ${saved ? "disabled" : ""}></td>
                                <td>${saved ? "" : `<button type="button" class="rpos-arq-icon-btn" data-arq-del-row="${idx}" title="Quitar fila" aria-label="Quitar fila">&times;</button>`}</td>
                            </tr>`).join("")}
                    </tbody>
                </table>
                ${banks.length ? "" : `<p class="rpos-arq-hint">Registre los bancos en Restaurante › Catálogo › Bancos para poder elegirlos.</p>`}
                <div class="rpos-arq-tab-foot">
                    ${saved ? "<span></span>" : `<button type="button" class="rpos-arq-btn is-soft" data-arq-add-row>+ Nuevo</button>`}
                    <span>Total ${esc(m.mode_of_payment)} <strong data-arq-tab-total>${money(totals().counted[m.mode_of_payment])}</strong></span>
                </div>`;
        };

        const renderTabs = (calc) => {
            const current = methods().find(m => m.mode_of_payment === activeTab) || methods()[0];
            return `
                <section class="rpos-arq-card rpos-arq-tabs">
                    <div class="rpos-arq-tablist" role="tablist">
                        ${methods().map(m => `
                            <button type="button" role="tab" aria-selected="${m === current}" class="${m === current ? "is-active" : ""}" data-arq-tab="${esc(m.mode_of_payment)}">${esc(m.mode_of_payment)}</button>
                        `).join("")}
                    </div>
                    <div class="rpos-arq-tabpanel" role="tabpanel">
                        ${!current ? "" : Number(current.is_cash) ? renderCashTab(calc) : renderDetailTab(current)}
                    </div>
                </section>`;
        };

        const renderMovements = () => {
            const rows = movementRows();
            const pending = (snapshot.movements || []).filter(mv => !imported.includes(mv.name));
            const mt = movementTotals();
            return `
                <section class="rpos-arq-movements">
                    <div class="rpos-arq-card">
                        <table class="rpos-arq-table">
                            <thead><tr><th>Fecha</th><th>Código</th><th>Concepto</th><th>Tipo</th><th class="num">Monto</th><th>Autorizado por</th></tr></thead>
                            <tbody>
                                ${rows.length ? rows.map(mv => `
                                    <tr>
                                        <td>${esc(userMoment(mv.posting_date))}</td>
                                        <td>${esc(mv.name)}</td>
                                        <td>${esc(mv.note || "Sin concepto")}</td>
                                        <td><span class="rpos-arq-chip ${mv.type_transaction === "Ingreso" ? "is-in" : "is-out"}">${mv.type_transaction === "Ingreso" ? "Ingreso" : "Egreso"}</span></td>
                                        <td class="num">${money(mv.amount)}</td>
                                        <td>${esc(mv.cashier)}</td>
                                    </tr>`).join("") : `<tr><td colspan="6" class="rpos-arq-empty">Sin ingresos ni egresos en el arqueo.</td></tr>`}
                            </tbody>
                        </table>
                        ${saved ? "" : `
                            <div class="rpos-arq-actions">
                                <button type="button" class="rpos-arq-btn is-soft" data-arq-new-mv>+ Nuevo ingreso o egreso</button>
                                <button type="button" class="rpos-arq-btn is-soft" data-arq-import ${pending.length ? "" : "disabled"}>Importar movimientos (${pending.length})</button>
                            </div>`}
                        ${showNewMovement && !saved ? `
                            <div class="rpos-arq-inline">
                                <select class="rpos-arq-input" data-arq-mv-type aria-label="Tipo de movimiento">
                                    <option value="Retiro">Egreso (salida de efectivo)</option>
                                    <option value="Ingreso">Ingreso (entrada de efectivo)</option>
                                </select>
                                <input type="number" min="0.01" step="0.01" class="rpos-arq-money" data-arq-mv-amount placeholder="Monto" aria-label="Monto del movimiento">
                                <input type="text" maxlength="140" class="rpos-arq-input" data-arq-mv-note placeholder="Concepto" aria-label="Concepto del movimiento">
                                <button type="button" class="rpos-arq-btn is-green" data-arq-mv-save>Guardar</button>
                            </div>` : ""}
                        ${showImport && !saved ? `
                            <div class="rpos-arq-inline is-list">
                                <p>Movimientos registrados en este turno:</p>
                                ${pending.map(mv => `
                                    <label><input type="checkbox" data-arq-pick="${esc(mv.name)}" checked>
                                        ${esc(mv.name)} · ${mv.type_transaction === "Ingreso" ? "Ingreso" : "Egreso"} · ${esc(mv.note || "Sin concepto")} · L ${money(mv.amount)}</label>
                                `).join("")}
                                <button type="button" class="rpos-arq-btn is-green" data-arq-import-ok>Importar seleccionados</button>
                            </div>` : ""}
                        <p class="rpos-arq-hint">Al grabar, el sistema toma en cuenta todos los movimientos del turno.</p>
                    </div>
                    <div class="rpos-arq-card rpos-arq-side">
                        <div><span>Ingresos de caja</span><strong>L ${money(mt.income)}</strong></div>
                        <div><span>Total egresos</span><strong>L ${money(mt.expense)}</strong></div>
                        <label for="rpos-arq-notes">Observaciones</label>
                        <textarea id="rpos-arq-notes" class="rpos-arq-input" rows="3" maxlength="500" data-arq-notes ${saved ? "disabled" : ""}>${esc(notes)}</textarea>
                    </div>
                </section>`;
        };

        const renderPrevious = () => (snapshot.recent_counts || []).length && !saved ? `
            <div class="rpos-arq-previous">Arqueos anteriores del turno:
                ${snapshot.recent_counts.map(rc => `
                    <span>${esc(rc.name)} (${esc(rc.status)})
                        <button type="button" data-reprint="${esc(rc.name)}" data-fmt="ticket">Ticket</button>
                        <button type="button" data-reprint="${esc(rc.name)}" data-fmt="letter">Carta</button>
                    </span>`).join("")}
            </div>` : "";

        const renderFooter = () => {
            footerEl.innerHTML = `
                <span class="rpos-arq-footnote">${saved
                    ? (saved.pos_closing_shift ? `Turno cerrado con el cierre ${esc(saved.pos_closing_shift)}.` : "Arqueo parcial grabado; el turno sigue abierto.")
                    : (countType === "Arqueo de Cierre" ? "Al grabar se registra el arqueo y se cierra el turno." : "El arqueo parcial no cierra el turno.")}</span>
                <div class="rpos-arq-footer-actions">
                    <button type="button" class="rpos-arq-btn is-navy" data-arq-print="ticket" ${saved ? "" : "disabled"}>Imprimir ticket</button>
                    <button type="button" class="rpos-arq-btn is-navy" data-arq-print="letter" ${saved ? "" : "disabled"}>Imprimir carta</button>
                    ${saved ? "" : `<button type="button" class="rpos-arq-btn is-green" data-arq-save>Grabar</button>`}
                    <button type="button" class="rpos-arq-btn is-red" data-arq-exit>Salir</button>
                </div>`;
            footerEl.querySelectorAll("[data-arq-print]").forEach(btn => btn.addEventListener("click", () => {
                const formats = snapshot.print_formats || {};
                this.openPosaPrintView("Restaurant Cash Count", saved.name, formats[btn.dataset.arqPrint], this.getActivePosProfileObj().letter_head);
            }));
            footerEl.querySelector("[data-arq-exit]").addEventListener("click", () => {
                backdrop.remove();
                if (saved?.pos_closing_shift) {
                    this.bootstrap.opening_shift = null;
                    this.openShiftDialog();
                }
            });
            footerEl.querySelector("[data-arq-save]")?.addEventListener("click", save);
        };

        const refreshTotals = () => {
            const calc = totals();
            const set = (sel, value) => { const el = rootEl.querySelector(sel); if (el) el.textContent = value; };
            denoms.forEach((d, idx) => set(`[data-arq-sub="${idx}"]`, money(d.quantity * d.unit_value)));
            methods().forEach(m => set(`[data-arq-counted="${CSS.escape(m.mode_of_payment)}"]`, money(calc.counted[m.mode_of_payment])));
            set("[data-arq-bills]", money(calc.bills));
            set("[data-arq-coins]", money(calc.coins));
            set("[data-arq-income]", money(calc.income));
            set("[data-arq-tab-total]", money(calc.counted[activeTab]));
        };

        const render = () => {
            // Modes of payment can arrive with a refreshed snapshot; each non-cash one keeps a detail list.
            methods().filter(m => !Number(m.is_cash)).forEach(m => {
                if (!details[m.mode_of_payment]) details[m.mode_of_payment] = [{ bank_name: "", reference: "", amount: 0 }];
            });
            const calc = totals();
            rootEl.innerHTML = `
                ${renderHeader()}
                ${renderPrevious()}
                <div class="rpos-arq-grid">${renderSummary(calc)}${renderTabs(calc)}</div>
                ${renderMovements()}`;
            renderFooter();
            bind();
        };

        const bind = () => {
            const on = (sel, event, handler) => rootEl.querySelectorAll(sel).forEach(el => el.addEventListener(event, () => handler(el)));
            on("[data-arq-type]", "click", el => { countType = el.dataset.arqType; render(); });
            on("[data-arq-tab]", "click", el => { activeTab = el.dataset.arqTab; render(); });
            on("[data-arq-fund]", "input", el => { fund = toNumber(el.value); refreshTotals(); });
            on("[data-arq-qty]", "input", el => {
                denoms[Number(el.dataset.arqQty)].quantity = Math.floor(toNumber(el.value));
                refreshTotals();
            });
            on("[data-arq-reset]", "click", () => {
                if (!denoms.some(d => Number(d.quantity || 0) > 0)) return;
                frappe.confirm(
                    "¿Deseas reiniciar a cero todas las cantidades contadas de billetes y monedas?",
                    () => { denoms.forEach(d => { d.quantity = 0; }); render(); }
                );
            });
            on("[data-arq-detail]", "input", el => {
                const row = details[activeTab][Number(el.dataset.arqRow)];
                row[el.dataset.arqDetail] = el.dataset.arqDetail === "amount" ? toNumber(el.value) : el.value;
                refreshTotals();
            });
            on("[data-arq-add-row]", "click", () => { details[activeTab].push({ bank_name: "", reference: "", amount: 0 }); render(); });
            on("[data-arq-del-row]", "click", el => {
                const rows = details[activeTab];
                rows.splice(Number(el.dataset.arqDelRow), 1);
                if (!rows.length) rows.push({ bank_name: "", reference: "", amount: 0 });
                render();
            });
            on("[data-arq-notes]", "input", el => { notes = el.value; });
            on("[data-arq-new-mv]", "click", () => { showNewMovement = !showNewMovement; showImport = false; render(); });
            on("[data-arq-import]", "click", () => { showImport = !showImport; showNewMovement = false; render(); });
            on("[data-arq-import-ok]", "click", () => {
                rootEl.querySelectorAll("[data-arq-pick]:checked").forEach(box => imported.push(box.dataset.arqPick));
                showImport = false;
                render();
            });
            on("[data-arq-mv-save]", "click", saveMovement);
            on("[data-reprint]", "click", el => {
                const formats = snapshot.print_formats || {};
                this.openPosaPrintView("Restaurant Cash Count", el.dataset.reprint, formats[el.dataset.fmt], this.getActivePosProfileObj().letter_head);
            });
        };

        const saveMovement = async (btn) => {
            const type = rootEl.querySelector("[data-arq-mv-type]").value;
            const amount = toNumber(rootEl.querySelector("[data-arq-mv-amount]").value);
            const note = rootEl.querySelector("[data-arq-mv-note]").value.trim();
            if (!(amount > 0) || !note) {
                frappe.show_alert({ message: "Escriba el monto y el concepto del movimiento.", indicator: "orange" });
                return;
            }
            btn.disabled = true;
            try {
                const before = new Set((snapshot.movements || []).map(mv => mv.name));
                const res = await frappe.call({
                    method: "restaurant.cash.cash_count.register_cash_count_movement",
                    args: { type_transaction: type, amount, note, pos_opening_shift: snapshot.pos_opening_shift },
                    freeze: true,
                    freeze_message: "Registrando el movimiento de efectivo...",
                });
                if (!res.message) return;
                snapshot = res.message;
                (snapshot.movements || []).forEach(mv => { if (!before.has(mv.name)) imported.push(mv.name); });
                showNewMovement = false;
                frappe.show_alert({ message: type === "Ingreso" ? "Ingreso registrado." : "Egreso registrado.", indicator: "green" });
                render();
            } finally {
                if (btn.isConnected) btn.disabled = false;
            }
        };

        const save = async () => {
            const calc = totals();
            const paymentDetails = [];
            for (const m of methods().filter(row => !Number(row.is_cash))) {
                for (const row of details[m.mode_of_payment] || []) {
                    const amount = toNumber(row.amount);
                    if (!amount && !row.reference && !row.bank_name) continue;
                    if (amount && banks.length && !row.bank_name) {
                        frappe.show_alert({ message: `Seleccione el banco en ${this.escape(m.mode_of_payment)}.`, indicator: "orange" });
                        activeTab = m.mode_of_payment;
                        render();
                        return;
                    }
                    paymentDetails.push({ mode_of_payment: m.mode_of_payment, bank_name: row.bank_name, reference: row.reference.trim(), amount });
                }
            }
            const payload = {
                pos_opening_shift: snapshot.pos_opening_shift,
                count_type: countType,
                notes,
                counted_opening_amount: fund,
                denominations: denoms.map(d => ({
                    denomination_type: d.denomination_type,
                    unit_value: d.unit_value,
                    denomination_label: d.denomination_label,
                    quantity: d.quantity,
                })),
                payment_methods: methods().map(m => ({ mode_of_payment: m.mode_of_payment, counted_amount: calc.counted[m.mode_of_payment] })),
                payment_details: paymentDetails,
            };
            const submit = async () => {
                const res = await frappe.call({
                    method: "restaurant.cash.cash_count.save_and_submit_cash_count",
                    args: { payload },
                    freeze: true,
                    freeze_message: countType === "Arqueo de Cierre" ? "Grabando el arqueo y cerrando el turno..." : "Grabando el arqueo...",
                });
                if (!res.message?.cash_count) return;
                saved = res.message.cash_count;
                frappe.show_alert({ message: `Arqueo ${this.escape(saved.name)} grabado: ${this.escape(saved.status)}.`, indicator: saved.status === "Cuadrado" ? "green" : "orange" });
                render();
            };
            if (countType === "Arqueo de Cierre") {
                frappe.confirm("¿Grabar el arqueo y cerrar el turno de caja?", submit);
            } else {
                await submit();
            }
        };

        render();
    }
});
