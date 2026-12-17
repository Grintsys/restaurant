/* Restaurant POS, part of restaurant_pos.bundle.js: pre-bill, payment screen, SAR invoice and receipt. */
globalThis.LeafPosParts.push((Base) => class extends Base {

    /* 9. Non-fiscal pre-bill for the customer */
    async openPrecuentaModal(orderId = null) {
        if (!orderId) {
            if (!this.currentOrder.items.length) {
                frappe.msgprint("Agrega platillos a la cuenta antes de generar la Pre-cuenta.");
                return;
            }
            const saved = await this.persistCurrentOrderSilently();
            if (!saved) return;
            orderId = this.currentOrder.name;
        }
        if (!orderId) return;

        const isCurrentOrd = orderId === this.currentOrder?.name;
        const targetOrd = isCurrentOrd
            ? this.currentOrder
            : (this.bootstrap?.orders || []).find(o => o.name === orderId);
        const res = await frappe.call({
            method: "restaurant.pos.get_precuenta_data",
            type: "POST",
            freeze: true,
            args: {
                order_name: orderId,
                tip_percentage: targetOrd?.tip_percentage,
                tip_amount: targetOrd?.tip_amount,
            },
        });
        const data = res.message;
        const ord = data.order;
        this.upsertOrderInBootstrap(ord);
        if (this.currentOrder === targetOrd && this.currentOrder?.name === ord.name) {
            this.currentOrder = JSON.parse(JSON.stringify(ord));
            this.render();
        }

        const backdrop = this.createModal(
            `Pre-cuenta · ${this.escape(ord.order_name)}`,
            `
                <div class="rpos-receipt-paper" id="rpos-printable-precuenta">
                    <h4>${this.escape(data.company_name)}</h4>
                    <div style="text-align:center;font-size:11.5px;">RTN: ${this.escape(data.company_rtn)}</div>
                    <div style="text-align:center;font-weight:800;margin:6px 0;padding:3px;background:var(--rpos-soft, #f1f5f9);border:1px solid var(--rpos-line, #cbd5e1);">
                        PRE-CUENTA (NO ES FACTURA FISCAL)
                    </div>
                    <div><strong>Fecha:</strong> ${this.escape(data.printed_at)}</div>
                    <div><strong>Cuenta:</strong> ${this.escape(ord.order_name)} (${this.escape(ord.name)})</div>
                    ${ord.reference_note ? `<div><strong>Referencia:</strong> ${this.escape(ord.reference_note)}</div>` : ""}
                    <div><strong>Mesa:</strong> ${this.escape(ord.table_label || ord.service_type)} · <strong>Invitados:</strong> ${ord.guests || 1}</div>
                    <div><strong>Mesero:</strong> ${this.escape(ord.waiter_name || "General")}</div>
                    <div><strong>Cliente:</strong> ${this.escape(ord.customer_name)}</div>
                    <div><strong>RTN Cliente:</strong> ${this.escape(ord.tax_id || "______________________")}</div>
                    <div class="rpos-receipt-hr"></div>
                    ${(ord.items || []).map(it => `
                        <div style="display:flex;justify-content:space-between;font-weight:700;">
                            <span>${it.qty} x ${this.escape(it.item_name)}</span>
                            <span>${this.formatMoney(it.amount)}</span>
                        </div>
                        ${it.options_summary ? `<div style="font-size:11px;padding-left:14px;">- ${this.escape(it.options_summary)}</div>` : ""}
                    `).join("")}
                    <div class="rpos-receipt-hr"></div>
                    <div style="display:flex;justify-content:space-between;"><span>Subtotal:</span><span>${this.formatMoney(ord.subtotal)}</span></div>
                    <div style="display:flex;justify-content:space-between;"><span>Importe Exento:</span><span>${this.formatMoney(ord.exempt_amount)}</span></div>
                    <div style="display:flex;justify-content:space-between;"><span>Importe Gravado 15%:</span><span>${this.formatMoney(ord.taxed_amount_15)}</span></div>
                    <div style="display:flex;justify-content:space-between;"><span>ISV 15%:</span><span>${this.formatMoney(ord.isv_15)}</span></div>
                    <div style="display:flex;justify-content:space-between;"><span>ISV 18%:</span><span>${this.formatMoney(ord.isv_18)}</span></div>
                    <div style="display:flex;justify-content:space-between;">
                        <span>Servicio sugerido / Propina ${ord.tip_percentage > 0 ? `(${ord.tip_percentage}%)` : ""}:</span>
                        <span>${this.formatMoney(ord.tip_amount)}</span>
                    </div>
                    <div class="rpos-receipt-hr"></div>
                    <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:800;">
                        <span>TOTAL SUGERIDO:</span>
                        <span>${this.formatMoney(ord.grand_total)}</span>
                    </div>
                    <div class="rpos-receipt-hr"></div>
                    <div style="font-size:11px;text-align:center;margin-top:8px;">
                        Verifique sus datos para factura con RTN.<br>¡Gracias por su visita!
                    </div>
                </div>
            `,
            `
                <button type="button" class="rpos-btn-secondary" data-precuenta-tip>Ajustar Propina</button>
                <button type="button" class="rpos-btn-primary" data-precuenta-print>🖨 Imprimir Pre-cuenta</button>
                ${this.canInvoice() ? '<button type="button" class="rpos-btn-green" data-precuenta-pay>Pasar a Facturar</button>' : ""}
            `,
            "520px"
        );

        const resumeOrder = async (action) => {
            backdrop.remove();
            if (this.currentOrder?.name !== ord.name) {
                await this.loadOrderIntoCaja(ord);
                if (this.currentOrder?.name !== ord.name) return;
            }
            return action();
        };

        backdrop.querySelector("[data-precuenta-tip]").addEventListener("click", () =>
            resumeOrder(() => this.openTipModal())
        );

        backdrop.querySelector("[data-precuenta-print]").addEventListener("click", () => {
            const html = backdrop.querySelector("#rpos-printable-precuenta").outerHTML;
            const win = window.open("", "_blank", "width=420,height=640");
            if (win) {
                win.document.write(`<html><head><title>Pre-cuenta ${this.escape(ord.order_name)}</title></head><body style="font-family:monospace;padding:12px;">${html}</body></html>`);
                win.document.close();
                win.focus();
                win.print();
            }
        });

        backdrop.querySelector("[data-precuenta-pay]")?.addEventListener("click", () =>
            resumeOrder(() => this.openPaymentModal())
        );
    }

    /* 10. Full-screen payment and SAR fiscal invoice issuing */
    async openPaymentModal() {
        if (!this.canInvoice()) {
            frappe.msgprint("No tienes permiso para cobrar ni emitir facturas SAR. Solicita al cajero o supervisor.");
            return;
        }
        if (!this.currentOrder.items.length) {
            frappe.msgprint("Agrega al menos un platillo o bebida antes de proceder al pago.");
            return;
        }
        if (!(await this.persistCurrentOrderSilently())) return;
        this.recalculateLocalTotals();
        this.paymentScreenState = {
            step: "pay",
            tenderedBuffer: "",
            payments: [],
            selectedIndex: -1,
            replaceOnType: false,
            invoiceToggle: true,
            invoice: null,
            finishedOrder: null,
        };
        this.render();
    }

    paymentLinesTotal(st) {
        return this.roundMoney((st?.payments || []).reduce((sum, p) => sum + Number(p.amount || 0), 0));
    }

    setSelectedPaymentAmount(st, amount) {
        // Without a selected line the typed amount waits for the next payment method.
        const line = (st.payments || [])[st.selectedIndex];
        if (line) line.amount = this.roundMoney(Math.max(0, amount));
    }

    isCashMode(mop) {
        const row = (this.bootstrap?.modes_of_payment || []).find(m => m.name === mop);
        return row?.type ? row.type === "Cash" : String(mop || "").toLowerCase().includes("efectivo");
    }

    renderPaymentScreenView() {
        const st = this.paymentScreenState;
        if (!st) return "";

        if (st.step === "done") {
            const cfg = this.getRposConfig();
            const paidTotal = Number(st.invoice?.grand_total ?? st.finishedOrder?.grand_total ?? 0);
            const [intPart, decPart] = paidTotal.toFixed(2).split(".");
            return `
                <div class="rpos-pay-success-screen" data-invoice-key="${this.escape(st.invoice?.name || String(paidTotal))}">
                    <div class="rpos-pay-success-body">
                        <div class="rpos-pay-success-badge" aria-hidden="true">
                            <svg class="rpos-pay-success-svg" viewBox="0 0 120 120">
                                <circle class="rpos-pay-success-fill" cx="60" cy="60" r="52" />
                                <circle class="rpos-pay-success-ring" cx="60" cy="60" r="52" />
                                <polyline class="rpos-pay-success-check" points="35 61 52 78 86 44" />
                            </svg>
                        </div>
                        <h2 class="rpos-pay-success-title">Importe pagado</h2>
                        <div class="rpos-pay-success-amount">
                            <span class="rpos-pay-success-currency">L</span><span>${this.escape(intPart)}</span><span class="rpos-pay-success-decimals">,${this.escape(decPart)}</span>
                        </div>
                        ${st.invoice?.name ? `<div class="rpos-pay-success-meta">Factura Fiscal SAR: <strong>${this.escape(st.invoice.name)}</strong> · Cliente: ${this.escape(st.invoice.customer_name || "Consumidor Final")}</div>` : ""}
                        ${cfg.enable_self_invoicing && st.invoice?.name ? `
                            <div class="rpos-pay-success-self-invoice">
                                <button type="button" data-action="pay-screen-self-invoice" class="rpos-pay-success-self-invoice-btn">
                                    🧾 Datos de Autofacturación (QR / URL)
                                </button>
                            </div>
                        ` : ""}
                    </div>
                    <div style="display:flex;flex-wrap:wrap;gap:12px;padding-top:16px;">
                        <button type="button" data-action="pay-screen-back-done" style="flex:1;min-width:120px;height:52px;justify-content:center;font-size:14px;font-weight:700;background:var(--rpos-soft, #f1f5f9);border:1px solid var(--rpos-line, #cbd5e1);color:var(--rpos-text, #1e293b);border-radius:7px;cursor:pointer;">
                            ‹ Regresar
                        </button>
                        <button type="button" data-action="pay-screen-print-invoice" style="flex:1;min-width:120px;height:52px;justify-content:center;font-size:14px;font-weight:700;background:var(--rpos-soft, #f1f5f9);border:1px solid var(--rpos-line, #cbd5e1);color:var(--rpos-text, #1e293b);border-radius:7px;cursor:pointer;">
                            🖨 Imprimir
                        </button>
                        ${cfg.allow_email_invoice !== 0 ? `
                            <button type="button" data-action="pay-screen-email-receipt" style="flex:1;min-width:140px;height:52px;justify-content:center;font-size:14px;font-weight:700;background:var(--rpos-soft, #f1f5f9);border:1px solid var(--rpos-line, #cbd5e1);color:var(--rpos-text, #1e293b);border-radius:7px;cursor:pointer;">
                                ✉️ Enviar por Correo
                            </button>
                        ` : ""}
                        ${cfg.allow_whatsapp_invoice ? `
                            <button type="button" data-action="pay-screen-whatsapp-receipt" style="flex:1;min-width:150px;height:52px;justify-content:center;font-size:14px;font-weight:700;background:var(--rpos-tint-green, #effbe9);border:1px solid #a4ce87;color:var(--rpos-ink-green, #2f8500);border-radius:7px;cursor:pointer;">
                                💬 Enviar por WhatsApp
                            </button>
                        ` : ""}
                        <button type="button" class="rpos-btn-primary" data-action="pay-screen-continue" style="flex:1.2;min-width:140px;height:52px;justify-content:center;font-size:14px;font-weight:700;background:#2F8500;border-color:#236600;">
                            Continuar
                        </button>
                    </div>
                </div>
            `;
        }

        const cfg = this.getRposConfig();
        this.recalculateLocalTotals();
        const grand = this.getCheckoutPreviewTotal(st);
        const paidLines = st.payments || [];
        const summary = this.paymentScreenSummary(st);
        const [intPart, decPart] = grand.toFixed(2).split(".");
        const moneyParts = (amount) => {
            const [whole, cents] = Number(amount || 0).toFixed(2).split(".");
            return `<span class="rpos-pay-cur">L</span>${this.escape(Number(whole).toLocaleString("es-HN"))}<span class="rpos-pay-cents">,${this.escape(cents)}</span>`;
        };

        const rawMops = this.bootstrap?.modes_of_payment || [];
        const mopCards = rawMops.length
            ? rawMops.map(m => ({ label: m.name, mop: m.name }))
            : [{ label: "Efectivo", mop: "Efectivo" }];

        return `
            <div class="rpos-pay-screen">
                <div class="rpos-pay-left">
                    <div class="rpos-pay-methods">
                        ${mopCards.map(mc => `
                            <button type="button" class="rpos-pay-method" data-action="pay-screen-mop" data-mop="${this.escape(mc.mop)}" data-mop-label="${this.escape(mc.label)}">
                                <span class="rpos-pay-method-icon">${this.paymentMethodIcon(mc.mop)}</span>
                                <span>${this.escape(mc.label)}</span>
                            </button>
                        `).join("")}
                        ${st.couponCode ? `<div style="padding:6px 10px;background:var(--rpos-tint-green, #effbe9);border:1px solid #a4ce87;border-radius:6px;font-size:12px;font-weight:700;color:var(--rpos-ink-green, #2f8500);">Cupón: ${this.escape(st.couponCode)}</div>` : ""}
                        ${st.giftCardCode ? `<div style="padding:6px 10px;background:var(--rpos-tint-blue, #eff6ff);border:1px solid #bfdbfe;border-radius:6px;font-size:12px;font-weight:700;color:var(--rpos-ink-blue, #002456);">Certificado: ${this.escape(st.giftCardMaskedCode)} (${this.formatMoney(st.giftCardAmount)})</div>` : ""}
                    </div>

                    <div class="rpos-pay-actions">
                        <div class="rpos-pay-actions-row">
                            <button type="button" class="rpos-pay-action-btn" data-action="open-customer-modal" title="${this.escape(this.currentOrder.customer_name || "Cliente")}">
                                <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5Z"/></svg>
                                <span>${this.escape(this.currentOrder.customer_name || "Cliente")}</span>
                            </button>
                            <button type="button" class="rpos-pay-action-btn ${st.invoiceToggle ? "is-on" : ""}" data-action="pay-screen-fiscal-modal">
                                <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2V3Zm4 5h6M9 12h6M9 16h4"/></svg>
                                <span>Recibo/Factura</span>
                            </button>
                        </div>
                        <div class="rpos-pay-extras">
                            ${cfg.tips_enabled !== 0 ? `
                                <button type="button" class="rpos-pay-extra-btn" data-action="open-tip-modal">
                                    ${this.paymentExtraIcon("tip")}<span>Propina ${Number(this.currentOrder.tip_amount) > 0 ? `(${this.formatMoney(this.currentOrder.tip_amount)})` : ""}</span>
                                </button>
                            ` : ""}
                            ${cfg.allow_global_discount !== 0 ? `
                                <button type="button" class="rpos-pay-extra-btn" data-action="pay-screen-global-discount">
                                    ${this.paymentExtraIcon("discount")}<span>Descuento global${st.globalDiscountPct > 0 ? ` (${st.globalDiscountPct}%)` : ""}</span>
                                </button>
                            ` : ""}
                            ${cfg.enable_promotions_coupons ? `<button type="button" class="rpos-pay-extra-btn" data-action="pay-screen-coupon">${this.paymentExtraIcon("coupon")}<span>Cupón</span></button>` : ""}
                            ${cfg.enable_gift_cards ? `<button type="button" class="rpos-pay-extra-btn" data-action="pay-screen-gift-card">${this.paymentExtraIcon("gift")}<span>Certificado de regalo</span></button>` : ""}
                            ${cfg.enable_loyalty_program ? `<button type="button" class="rpos-pay-extra-btn" data-action="pay-screen-loyalty">${this.paymentExtraIcon("loyalty")}<span>Puntos de lealtad</span></button>` : ""}
                        </div>

                        <div class="rpos-pay-keypad">
                            ${["1", "2", "3"].map(k => `<button type="button" class="rpos-key" data-action="pay-screen-key" data-pay-key="${k}">${k}</button>`).join("")}
                            <button type="button" class="rpos-key is-add" data-action="pay-screen-add" data-add="10">+10</button>
                            ${["4", "5", "6"].map(k => `<button type="button" class="rpos-key" data-action="pay-screen-key" data-pay-key="${k}">${k}</button>`).join("")}
                            <button type="button" class="rpos-key is-add" data-action="pay-screen-add" data-add="20">+20</button>
                            ${["7", "8", "9"].map(k => `<button type="button" class="rpos-key" data-action="pay-screen-key" data-pay-key="${k}">${k}</button>`).join("")}
                            <button type="button" class="rpos-key is-add" data-action="pay-screen-add" data-add="50">+50</button>
                            <button type="button" class="rpos-key is-sign" data-action="pay-screen-key" data-pay-key="+/-" disabled title="Un pago no puede ser negativo">+/-</button>
                            <button type="button" class="rpos-key" data-action="pay-screen-key" data-pay-key="0">0</button>
                            <button type="button" class="rpos-key is-dot" data-action="pay-screen-key" data-pay-key=".">,</button>
                            <button type="button" class="rpos-key is-back" data-action="pay-screen-key" data-pay-key="BACK">⌫</button>
                        </div>
                        <div class="rpos-pay-footer-btns">
                            <button type="button" class="rpos-pay-back-btn" data-action="pay-screen-back">Regresar</button>
                            <button type="button" class="rpos-pay-validate-btn" data-action="pay-screen-validate" ${summary.canValidate ? "" : "disabled"}>Validar</button>
                        </div>
                    </div>
                </div>

                <div class="rpos-pay-right ${paidLines.length ? "" : "is-empty"}">
                    <div class="rpos-pay-total">
                        <span class="rpos-pay-total-cur">L</span><span>${this.escape(Number(intPart).toLocaleString("es-HN"))}</span><span class="rpos-pay-total-cents">,${this.escape(decPart)}</span>
                    </div>
                    ${paidLines.length ? "" : `<div class="rpos-pay-hint">Elige un método de pago. Puedes escribir el monto antes o después de elegirlo.</div>`}
                    ${paidLines.length ? `
                    <div class="rpos-pay-lines">
                        ${paidLines.map((p, idx) => `
                            <div class="rpos-pay-line ${idx === st.selectedIndex ? "is-selected" : ""}" data-action="pay-screen-select-line" data-index="${idx}">
                                <span class="rpos-pay-line-label">${this.escape(p.label || p.mode_of_payment)}</span>
                                <span class="rpos-pay-line-amount">${moneyParts(p.amount)}</span>
                                <button type="button" class="rpos-pay-line-remove" data-action="pay-screen-remove-line" data-index="${idx}" title="Quitar este pago" aria-label="Quitar este pago">×</button>
                            </div>
                        `).join("")}
                    </div>
                    ` : ""}
                    ${summary.cashShortForChange ? `
                        <div class="rpos-pay-warning">Solo el efectivo puede dar cambio. Reduce el monto de tarjeta o transferencia.</div>
                    ` : ""}
                    ${paidLines.length ? `
                        <div class="rpos-pay-balance ${summary.change > 0 ? "is-change" : summary.remaining > 0 ? "is-due" : "is-even"}">
                            <span>${summary.change > 0 ? "Cambio" : summary.remaining > 0 ? "Restante" : "Total cubierto"}</span>
                            <span class="rpos-pay-balance-amount">${moneyParts(summary.change > 0 ? summary.change : summary.remaining)}</span>
                        </div>
                    ` : ""}
                </div>
            </div>
        `;
    }

    paymentScreenSummary(st) {
        // Display only: the server recomputes the invoice and rejects change not covered by cash.
        const due = Math.max(0, this.roundMoney(this.getCheckoutPreviewTotal(st) - (st.giftCardAmount || 0)));
        const paid = this.paymentLinesTotal(st);
        const cash = this.roundMoney((st.payments || [])
            .filter(p => this.isCashMode(p.mode_of_payment))
            .reduce((sum, p) => sum + Number(p.amount || 0), 0));
        const remaining = Math.max(0, this.roundMoney(due - paid));
        const change = Math.max(0, this.roundMoney(paid - due));
        const cashShortForChange = change > cash;
        const hasLines = (st.payments || []).some(p => Number(p.amount || 0) > 0);
        return {
            due, paid, remaining, change, cashShortForChange,
            canValidate: remaining <= 0 && !cashShortForChange && (hasLines || due === 0),
        };
    }

    paymentExtraIcon(kind) {
        const paths = {
            tip: '<path d="M12 20s-7-4.4-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5C19 15.6 12 20 12 20Z"/>',
            discount: '<path d="M3 12V4h8l10 10-8 8L3 12Z"/><circle cx="7.5" cy="7.5" r="1.5"/><path d="m9.5 16.5 5-5"/>',
            coupon: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4V7Z"/><path d="M10 7v10" stroke-dasharray="2 2"/>',
            gift: '<rect x="3" y="9" width="18" height="12" rx="1"/><path d="M3 13h18M12 9v12M12 9S10 4 7.5 5.5 9 9 12 9Zm0 0s2-5 4.5-3.5S15 9 12 9Z"/>',
            loyalty: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"/>',
        };
        return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[kind] || ""}</svg>`;
    }

    paymentMethodIcon(mop) {
        const row = (this.bootstrap?.modes_of_payment || []).find(m => m.name === mop) || {};
        const name = String(mop || "").toLowerCase();
        const svg = (body) => `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
        if (row.type === "Cash" || name.includes("efectivo") || name.includes("cash")) {
            return svg('<rect x="3" y="8" width="26" height="16" rx="2"/><circle cx="16" cy="16" r="4"/><path d="M7 12v0M25 20v0"/>');
        }
        if (name.includes("tarjeta") || name.includes("card") || name.includes("crédito") || name.includes("credito") || name.includes("débito")) {
            return svg('<rect x="3" y="7" width="26" height="18" rx="2.5"/><path d="M3 12h26M7 20h6"/>');
        }
        if (name.includes("transfer")) {
            return svg('<path d="M5 11h20l-5-5M27 21H7l5 5"/>');
        }
        if (name.includes("cheque")) {
            return svg('<rect x="3" y="8" width="26" height="16" rx="2"/><path d="M7 14h10M7 19h6M20 19l5-5"/>');
        }
        if (name.includes("giro") || name.includes("banc") || row.type === "Bank") {
            return svg('<path d="M4 12 16 5l12 7H4Z"/><path d="M7 13v9M12.5 13v9M19.5 13v9M25 13v9M4 25h24"/>');
        }
        return svg('<path d="M5 9h20a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5V9Z"/><path d="M5 9l16-4v4M21 17h3"/>');
    }

    async handlePaymentScreenAction(action, el) {
        const st = this.paymentScreenState;
        if (!st) return;

        if (action === "pay-screen-back") {
            this.paymentScreenState = null;
            this.render();
            return;
        }
        if (action === "pay-screen-mop") {
            // A typed amount with no line selected becomes this payment; otherwise it takes the balance.
            const typed = st.selectedIndex < 0 && st.tenderedBuffer ? this.roundMoney(Number(st.tenderedBuffer)) : null;
            const amount = typed ?? this.paymentScreenSummary(st).remaining;
            st.payments = [...(st.payments || []), {
                mode_of_payment: el.dataset.mop,
                label: el.dataset.mopLabel || el.dataset.mop,
                amount,
            }];
            st.selectedIndex = st.payments.length - 1;
            st.tenderedBuffer = "";
            st.replaceOnType = true;
            this.render();
            return;
        }
        if (action === "pay-screen-select-line") {
            if (el.closest("[data-action='pay-screen-remove-line']")) return;
            st.selectedIndex = Number(el.dataset.index);
            st.tenderedBuffer = "";
            st.replaceOnType = true;
            this.render();
            return;
        }
        if (action === "pay-screen-key") {
            // data-pay-key, not data-key: data-key buttons also drive the order line keypad.
            const k = el.dataset.payKey;
            if (k === "+/-") return;
            // The first key after choosing a line replaces its amount, as on a cash register.
            let buffer = st.replaceOnType ? "" : (st.tenderedBuffer || "");
            st.replaceOnType = false;
            if (k === "BACK") {
                buffer = buffer.slice(0, -1);
            } else if (k === ".") {
                if (!buffer.includes(".")) buffer = (buffer || "0") + ".";
            } else if (!/\.\d{2}$/.test(buffer)) {
                buffer += k;
            }
            st.tenderedBuffer = buffer;
            this.setSelectedPaymentAmount(st, Number(buffer || 0));
            this.render();
            return;
        }
        if (action === "pay-screen-add") {
            const addVal = Number(el.dataset.add || 0);
            const line = (st.payments || [])[st.selectedIndex];
            const current = line ? Number(line.amount || 0) : Number(st.tenderedBuffer || 0);
            st.tenderedBuffer = this.roundMoney(current + addVal).toFixed(2);
            st.replaceOnType = false;
            this.setSelectedPaymentAmount(st, Number(st.tenderedBuffer));
            this.render();
            return;
        }
        if (action === "pay-screen-remove-line") {
            const index = Number(el.dataset.index);
            st.payments = (st.payments || []).filter((_payment, idx) => idx !== index);
            st.selectedIndex = st.payments.length - 1;
            st.tenderedBuffer = "";
            st.replaceOnType = true;
            this.render();
            return;
        }
        if (action === "pay-screen-fiscal-modal") {
            return this.openFiscalPaymentModal();
        }
        if (action === "pay-screen-global-discount") {
            frappe.prompt([{ fieldname: "pct", fieldtype: "Float", label: "Descuento Global (%)", default: st.globalDiscountPct || 0 }], vals => {
                st.globalDiscountPct = Math.min(100, Math.max(0, Number(vals.pct || 0)));
                this.render();
            }, "Aplicar Descuento Global", "Aplicar");
            return;
        }
        if (action === "pay-screen-coupon") {
            frappe.prompt([{ fieldname: "code", fieldtype: "Data", label: "Código de Cupón", reqd: 1 }], async vals => {
                if (this.payActionBusy) return;
                this.payActionBusy = true;
                try {
                    const res = await frappe.call({
                        method: "restaurant.pos.validate_coupon_code",
                        args: { coupon_code: vals.code },
                        freeze: true,
                        freeze_message: "Validando cupón...",
                    });
                    const info = res.message || {};
                    st.couponCode = info.coupon_code;
                    if (info.discount_percentage > 0) st.globalDiscountPct = info.discount_percentage;
                    frappe.show_alert({ message: `Cupón ${this.escape(info.coupon_code)} aplicado`, indicator: "green" });
                    this.render();
                } finally {
                    this.payActionBusy = false;
                }
            }, "Validar Cupón / Promoción", "Aplicar");
            return;
        }
        if (action === "pay-screen-gift-card") {
            frappe.prompt([
                { fieldname: "code", fieldtype: "Data", label: "Código de Certificado de Regalo", reqd: 1 },
                { fieldname: "amount", fieldtype: "Currency", label: "Monto a redimir (L)", default: this.currentOrder.grand_total, reqd: 1 },
            ], async vals => {
                if (this.payActionBusy) return;
                this.payActionBusy = true;
                try {
                    const res = await frappe.call({
                        method: "restaurant.pos.validate_gift_card",
                        args: { card_code: vals.code },
                        freeze: true,
                        freeze_message: "Validando certificado de regalo...",
                    });
                    const gc = res.message || {};
                    const redeem = Math.min(Number(vals.amount || 0), Number(gc.balance || 0), this.getCheckoutPreviewTotal(st));
                    if (redeem <= 0) {
                        frappe.msgprint("Ingresa un monto mayor que cero para aplicar el certificado.");
                        return;
                    }
                    st.giftCardCode = vals.code;
                    st.giftCardMaskedCode = gc.masked_code;
                    st.tenderedBuffer = "";
                    st.giftCardAmount = redeem;
                    frappe.show_alert({ message: `Certificado ${this.escape(gc.masked_code)} validado (${this.formatMoney(redeem)})`, indicator: "green" });
                    this.render();
                } finally {
                    this.payActionBusy = false;
                }
            }, "Canjear Certificado de Regalo", "Validar");
            return;
        }
        if (action === "pay-screen-loyalty") {
            if (this.payActionBusy) return;
            this.payActionBusy = true;
            let lp = {};
            try {
                const res = await frappe.call({
                    method: "restaurant.pos.get_customer_loyalty_points",
                    args: { customer: this.currentOrder.customer, company: this.bootstrap?.company?.name },
                    freeze: true,
                    freeze_message: "Consultando puntos disponibles...",
                });
                lp = res.message || {};
            } finally {
                this.payActionBusy = false;
            }
            if (!lp.loyalty_points) {
                frappe.msgprint(`El cliente actual no tiene puntos disponibles (${this.escape(lp.loyalty_program || "Sin programa asignado")}).`);
                return;
            }
            frappe.prompt([{ fieldname: "pts", fieldtype: "Int", label: `Puntos a redimir (Disponibles: ${lp.loyalty_points})`, default: lp.loyalty_points }], vals => {
                st.loyaltyPoints = Math.min(lp.loyalty_points, Math.max(0, Number(vals.pts || 0)));
                frappe.show_alert({ message: `${st.loyaltyPoints} puntos aplicados`, indicator: "green" });
                this.render();
            }, "Programa de Lealtad", "Aplicar");
            return;
        }
        if (action === "pay-screen-validate") {
            if (this.payBusy) return;
            this.recalculateLocalTotals();
            const summary = this.paymentScreenSummary(st);
            if (summary.remaining > 0) {
                frappe.msgprint(`Falta cobrar ${this.formatMoney(summary.remaining)}. Agrega otro método de pago.`);
                return;
            }
            if (summary.cashShortForChange) {
                frappe.msgprint("Solo el efectivo puede dar cambio. Cobra con tarjeta o transferencia solo el saldo pendiente y el resto en efectivo.");
                return;
            }
            const payments = (st.payments || [])
                .filter(p => Number(p.amount || 0) > 0)
                .map(p => ({ mode_of_payment: p.mode_of_payment, amount: this.roundMoney(p.amount) }));
            const validateBtn = this.wrapper?.querySelector('[data-action="pay-screen-validate"]');
            const prevValidateText = validateBtn ? validateBtn.textContent : "";
            this.payBusy = true;
            if (validateBtn) {
                validateBtn.disabled = true;
                validateBtn.textContent = "Validando…";
            }
            let res = null;
            try {
                res = await this.submitCheckout({
                    order_name: this.currentOrder.name,
                    customer: this.currentOrder.customer,
                    tax_id: this.currentOrder.tax_id || "",
                    tip_percentage: this.currentOrder.tip_percentage || 0,
                    tip_amount: this.currentOrder.tip_amount || 0,
                    global_discount_percentage: st.globalDiscountPct || 0,
                    coupon_code: st.couponCode || "",
                    gift_card_code: st.giftCardCode || "",
                    gift_card_amount: st.giftCardAmount || 0,
                    loyalty_points: st.loyaltyPoints || 0,
                    payments,
                });
            } finally {
                this.payBusy = false;
                if (validateBtn && validateBtn.isConnected) {
                    validateBtn.disabled = false;
                    validateBtn.textContent = prevValidateText;
                }
            }
            if (!res) return;

            const invoice = res.message.invoice;
            const finishedOrder = res.message.order;
            this.bootstrap.areas = res.message.areas || this.bootstrap.areas;
            this.upsertOrderInBootstrap(finishedOrder);
            st.step = "done";
            st.invoice = invoice;
            st.finishedOrder = finishedOrder;
            this.render();
            return;
        }
        if (action === "pay-screen-print-invoice") {
            if (st.invoice && st.finishedOrder) {
                this.showInvoiceReceiptModal(st.invoice, st.finishedOrder);
            }
            return;
        }
        if (action === "pay-screen-email-receipt") {
            if (!st.invoice?.name) return;
            frappe.prompt([{ fieldname: "email", fieldtype: "Data", label: "Correo electrónico del cliente", reqd: 1 }], async vals => {
                await frappe.call({
                    method: "restaurant.pos.send_invoice_email",
                    args: { invoice_name: st.invoice.name, recipient_email: vals.email },
                    freeze: true,
                    freeze_message: "Enviando comprobante por correo...",
                });
                frappe.show_alert({ message: `Factura ${this.escape(st.invoice.name)} enviada a ${this.escape(vals.email)}`, indicator: "green" });
            }, "Enviar Factura por Correo", "Enviar");
            return;
        }
        if (action === "pay-screen-whatsapp-receipt") {
            if (!st.invoice?.name) return;
            frappe.prompt([{ fieldname: "phone", fieldtype: "Data", label: "Número WhatsApp (opcional con código de país)" }], async vals => {
                if (this.payActionBusy) return;
                this.payActionBusy = true;
                try {
                    const res = await frappe.call({
                        method: "restaurant.pos.get_whatsapp_invoice_share_link",
                        args: { invoice_name: st.invoice.name, phone: vals.phone || "" },
                        freeze: true,
                        freeze_message: "Preparando enlace de WhatsApp...",
                    });
                    if (res.message?.url) window.open(res.message.url, "_blank", "noopener");
                } finally {
                    this.payActionBusy = false;
                }
            }, "Compartir Factura por WhatsApp", "Abrir WhatsApp");
            return;
        }
        if (action === "pay-screen-self-invoice") {
            if (!st.invoice?.name || this.payActionBusy) return;
            this.payActionBusy = true;
            let info = {};
            try {
                const res = await frappe.call({
                    method: "restaurant.pos.get_self_invoicing_receipt_data",
                    args: { invoice_name: st.invoice.name },
                    freeze: true,
                    freeze_message: "Cargando comprobante fiscal...",
                });
                info = res.message || {};
            } finally {
                this.payActionBusy = false;
            }
            frappe.msgprint({
                title: `Autofacturación · ${this.escape(info.invoice)}`,
                indicator: "blue",
                message: `
                    <div><strong>Empresa:</strong> ${this.escape(info.company)}</div>
                    <div><strong>Cliente:</strong> ${this.escape(info.customer)} (RTN: ${this.escape(info.tax_id || "N/A")})</div>
                    <div><strong>CAI:</strong> ${this.escape(info.cai || "N/A")}</div>
                    <div><strong>Total:</strong> ${this.escape(info.currency)} ${Number(info.grand_total || 0).toFixed(2)}</div>
                    <div style="margin-top:8px;"><strong>URL Comprobante:</strong> <a href="${this.escape(info.portal_url)}" target="_blank">${this.escape(info.portal_url)}</a></div>
                `,
            });
            return;
        }
        if (action === "pay-screen-back-done" || action === "pay-screen-continue") {
            this.paymentScreenState = null;
            this.currentOrder = this.createBlankOrder();
            this.selectedLineIndex = -1;
            this.render();
        }
    }

    async openFiscalPaymentModal() {
        this.recalculateLocalTotals();
        const customers = this.bootstrap?.customers || [];
        const mops = this.bootstrap?.modes_of_payment || [{ name: "Efectivo" }, { name: "Tarjetas de credito" }, { name: "Transferencia bancaria" }];

        const backdrop = this.createModal(
            `Facturación Fiscal SAR y Pago · ${this.escape(this.currentOrder.order_name)}`,
            `
                <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:12px;">
                    <div class="rpos-field">
                        <label for="rpos-pay-customer">Cliente a facturar *</label>
                        <select id="rpos-pay-customer" data-pay-customer>
                            ${customers.map(c => `
                                <option value="${this.escape(c.name)}"
                                    data-rtn="${this.escape(c.tax_id || "")}"
                                    data-tax-cat="${this.escape(c.tax_category || "Contribuyente")}"
                                    data-cr-exo="${this.escape(c.custom_constancia_exonerado || "")}"
                                    data-carnet="${this.escape(c.custom_carnet_diplomatico || "")}"
                                    data-reg-sag="${this.escape(c.custom_registro_sag || "")}"
                                    ${this.currentOrder.customer === c.name ? "selected" : ""}>
                                    ${this.escape(c.customer_name)}
                                </option>
                            `).join("")}
                        </select>
                    </div>
                    <div class="rpos-field">
                        <label for="rpos-pay-rtn">RTN del Cliente (Control Fiscal SAR)</label>
                        <input id="rpos-pay-rtn" type="text" data-pay-rtn maxlength="60" placeholder="0801..." value="${this.escape(this.currentOrder.tax_id || "")}">
                    </div>
                </div>

                <p>El sistema asigna automáticamente el CAI y el correlativo fiscal al emitir la factura.</p>

                <div style="display:grid;grid-template-columns:${this.getRposConfig().tips_enabled !== 0 ? "1fr 1fr" : "1fr"};gap:12px;">
                    <div class="rpos-field">
                        <label for="rpos-pay-mop">Método de pago</label>
                        <select id="rpos-pay-mop" data-pay-mop>
                            ${mops.map((m, idx) => `<option value="${this.escape(m.name)}" ${idx === 0 ? "selected" : ""}>${this.escape(m.name)}</option>`).join("")}
                        </select>
                    </div>
                    ${this.getRposConfig().tips_enabled !== 0 ? `
                        <div class="rpos-field">
                            <label for="rpos-pay-tip">Servicio sugerido / Propina (L)</label>
                            <input id="rpos-pay-tip" type="number" step="0.01" min="0" data-pay-tip value="${Number(this.currentOrder.tip_amount || 0).toFixed(2)}">
                        </div>
                    ` : `<input type="hidden" data-pay-tip value="0">`}
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                    <div class="rpos-field">
                        <label for="rpos-pay-tendered">Monto recibido (L)</label>
                        <input id="rpos-pay-tendered" type="number" step="0.01" min="0" data-pay-tendered value="${Number(this.currentOrder.grand_total).toFixed(2)}">
                    </div>
                    <div class="rpos-field">
                        <label for="rpos-pay-change">Cambio a entregar</label>
                        <input id="rpos-pay-change" type="text" data-pay-change readonly value="L 0.00" style="color:var(--rpos-ink-green, #16a34a);font-weight:800;">
                    </div>
                </div>

                <div style="margin:6px 0;">
                    <label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--rpos-muted, #475569);cursor:pointer;">
                        <input type="checkbox" data-pay-is-exo> Factura Exonerada (OC Exenta / Constancia SAR / Reg. Sec. Agro)
                    </label>
                    <div data-pay-exo-box style="display:none;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;padding:10px;background:var(--rpos-soft, #f8fafc);border:1px dashed #94a3b8;border-radius:6px;">
                        <div class="rpos-field" style="margin:0;">
                            <label for="rpos-pay-oc-exenta">No. OC Exenta</label>
                            <input id="rpos-pay-oc-exenta" type="text" data-pay-oc-exenta placeholder="Opcional">
                        </div>
                        <div class="rpos-field" style="margin:0;">
                            <label for="rpos-pay-cr-exo">No. CR Exonerado</label>
                            <input id="rpos-pay-cr-exo" type="text" data-pay-cr-exo placeholder="Constancia Exonerados">
                        </div>
                        <div class="rpos-field" style="margin:0;">
                            <label for="rpos-pay-reg-sag">No. Reg. Sec. Agro (SAG)</label>
                            <input id="rpos-pay-reg-sag" type="text" data-pay-reg-sag placeholder="Registro SAG">
                        </div>
                        <div class="rpos-field" style="margin:0;">
                            <label for="rpos-pay-carnet">No. Carnet Diplomático</label>
                            <input id="rpos-pay-carnet" type="text" data-pay-carnet placeholder="Opcional">
                        </div>
                    </div>
                </div>

                <div style="background:var(--rpos-soft, #f8fafc);border:1px solid var(--rpos-line, #cbd5e1);border-radius:8px;padding:12px;margin-top:6px;">
                    <div style="display:flex;justify-content:space-between;font-size:13px;color:var(--rpos-muted, #475569);">
                        <span data-pay-subtotal-title>Subtotal gravado / exento:</span>
                        <span data-pay-subtotal-label>${this.formatMoney(this.currentOrder.subtotal)}</span>
                    </div>
                    <div style="display:flex;justify-content:space-between;font-size:13px;color:var(--rpos-muted, #475569);">
                        <span data-pay-tax-breakdown>ISV 15% (${this.formatMoney(this.currentOrder.isv_15)}) + ISV 18% (${this.formatMoney(this.currentOrder.isv_18)}):</span>
                        <span data-pay-tax-label>${this.formatMoney(this.currentOrder.tax_amount)}</span>
                    </div>
                    <div data-pay-discount-row style="display:none;justify-content:space-between;font-size:13px;color:var(--rpos-ink-teal, #0f766e);">
                        <span data-pay-discount-title>Descuento global:</span>
                        <span data-pay-discount-label>-L 0.00</span>
                    </div>
                    <div style="display:flex;justify-content:space-between;font-size:18px;font-weight:800;color:var(--rpos-text, #0f172a);margin-top:6px;padding-top:6px;border-top:1px solid var(--rpos-line, #cbd5e1);">
                        <span>Total Factura SAR:</span>
                        <span data-pay-grand-label>${this.formatMoney(this.currentOrder.grand_total)}</span>
                    </div>
                </div>
            `,
            `
                <button type="button" class="rpos-btn-secondary" data-modal-close>Volver</button>
                <button type="button" class="rpos-btn-green" data-pay-submit>✓ Emitir Factura SAR y Cobrar</button>
            `,
            "640px"
        );

        const custSel = backdrop.querySelector("[data-pay-customer]");
        const rtnInp = backdrop.querySelector("[data-pay-rtn]");
        const exoChk = backdrop.querySelector("[data-pay-is-exo]");
        const exoBox = backdrop.querySelector("[data-pay-exo-box]");
        const ocInp = backdrop.querySelector("[data-pay-oc-exenta]");
        const crInp = backdrop.querySelector("[data-pay-cr-exo]");
        const sagInp = backdrop.querySelector("[data-pay-reg-sag]");
        const carnetInp = backdrop.querySelector("[data-pay-carnet]");
        const tipInp = backdrop.querySelector("[data-pay-tip]");
        const tenderedInp = backdrop.querySelector("[data-pay-tendered]");
        const changeInp = backdrop.querySelector("[data-pay-change]");
        const subtotalTitleLbl = backdrop.querySelector("[data-pay-subtotal-title]");
        const subtotalLbl = backdrop.querySelector("[data-pay-subtotal-label]");
        const taxBreakdownLbl = backdrop.querySelector("[data-pay-tax-breakdown]");
        const taxLbl = backdrop.querySelector("[data-pay-tax-label]");
        const discRow = backdrop.querySelector("[data-pay-discount-row]");
        const discTitleLbl = backdrop.querySelector("[data-pay-discount-title]");
        const discLbl = backdrop.querySelector("[data-pay-discount-label]");
        const grandLbl = backdrop.querySelector("[data-pay-grand-label]");
        const activeGlobalDiscPct = Number(this.paymentScreenState?.globalDiscountPct || 0);

        const syncCustomerExo = () => {
            const opt = custSel.selectedOptions[0];
            if (!opt) return;
            if (opt.dataset.rtn !== undefined) rtnInp.value = opt.dataset.rtn || "";
            const isExo = (opt.dataset.taxCat || "") === "Exonerado";
            exoChk.checked = isExo;
            exoBox.style.display = isExo ? "grid" : "none";
            crInp.value = isExo ? (opt.dataset.crExo || "") : "";
            sagInp.value = isExo ? (opt.dataset.regSag || "") : "";
            carnetInp.value = isExo ? (opt.dataset.carnet || "") : "";
            if (typeof refreshPaymentMath === "function") {
                const { grand } = refreshPaymentMath();
                tenderedInp.value = grand.toFixed(2);
                refreshPaymentMath();
            }
        };

        const refreshPaymentMath = () => {
            const tip = this.roundMoney(Math.max(0, Number(tipInp.value || 0)));
            const breakdown = this.computeCheckoutPreviewBreakdown({
                isExonerated: exoChk.checked,
                tipAmount: tip,
                globalDiscountPct: activeGlobalDiscPct,
            });
            subtotalTitleLbl.textContent = exoChk.checked
                ? "Subtotal exonerado:"
                : "Subtotal gravado / exento:";
            subtotalLbl.textContent = this.formatMoney(breakdown.subtotal);
            taxBreakdownLbl.textContent = `ISV 15% (${this.formatMoney(breakdown.isv15)}) + ISV 18% (${this.formatMoney(breakdown.isv18)}):`;
            taxLbl.textContent = this.formatMoney(breakdown.taxAmount);
            if (breakdown.discountPct > 0) {
                discRow.style.display = "flex";
                discTitleLbl.textContent = `Descuento global (${breakdown.discountPct}%):`;
                discLbl.textContent = `-${this.formatMoney(breakdown.discountAmount)}`;
            } else {
                discRow.style.display = "none";
            }
            const grand = breakdown.grandTotal;
            grandLbl.textContent = this.formatMoney(grand);
            const tendered = Math.max(0, Number(tenderedInp.value || 0));
            const change = Math.max(0, this.roundMoney(tendered - grand));
            changeInp.value = this.formatMoney(change);
            return { tip, grand, tendered };
        };

        exoChk.addEventListener("change", () => {
            exoBox.style.display = exoChk.checked ? "grid" : "none";
            const { grand } = refreshPaymentMath();
            tenderedInp.value = grand.toFixed(2);
            refreshPaymentMath();
        });
        syncCustomerExo();

        custSel.addEventListener("change", syncCustomerExo);
        tipInp.addEventListener("input", () => {
            const { grand } = refreshPaymentMath();
            tenderedInp.value = grand.toFixed(2);
            refreshPaymentMath();
        });
        tenderedInp.addEventListener("input", refreshPaymentMath);

        const paySubmitBtn = backdrop.querySelector("[data-pay-submit]");
        paySubmitBtn.addEventListener("click", async () => {
            if (this.payBusy || paySubmitBtn.disabled) return;
            const { tip, grand, tendered } = refreshPaymentMath();
            if (tendered < grand) {
                frappe.msgprint("El monto recibido no puede ser menor al total de la factura.");
                return;
            }
            const mop = backdrop.querySelector("[data-pay-mop]").value;
            this.payBusy = true;
            paySubmitBtn.disabled = true;
            try {
                const st = this.paymentScreenState;
                const dueAfterGift = Math.max(0, this.roundMoney(grand - Number(st?.giftCardAmount || 0)));
                const res = await this.submitCheckout({
                    order_name: this.currentOrder.name,
                    customer: custSel.value,
                    tax_id: rtnInp.value.trim(),
                    tip_percentage: 0,
                    tip_amount: tip,
                    global_discount_percentage: activeGlobalDiscPct,
                    coupon_code: st?.couponCode || "",
                    gift_card_code: st?.giftCardCode || "",
                    gift_card_amount: st?.giftCardAmount || 0,
                    loyalty_points: st?.loyaltyPoints || 0,
                    tax_category: exoChk.checked ? "Exonerado" : "Contribuyente",
                    custom_orden_compra_exenta: exoChk.checked ? ocInp.value.trim() : "",
                    custom_constancia_exonerado: exoChk.checked ? crInp.value.trim() : "",
                    custom_registro_sag: exoChk.checked ? sagInp.value.trim() : "",
                    custom_carnet_diplomatico: exoChk.checked ? carnetInp.value.trim() : "",
                    payments: (tendered > 0 && dueAfterGift > 0) ? [{ mode_of_payment: mop, amount: tendered }] : [],
                });
                if (!res) return;

                backdrop.remove();
                const invoice = res.message.invoice;
                const finishedOrder = res.message.order;
                this.bootstrap.areas = res.message.areas || this.bootstrap.areas;
                this.upsertOrderInBootstrap(finishedOrder);
                if (this.paymentScreenState) {
                    this.paymentScreenState.step = "done";
                    this.paymentScreenState.invoice = invoice;
                    this.paymentScreenState.finishedOrder = finishedOrder;
                    this.render();
                } else {
                    this.currentOrder = this.createBlankOrder();
                    this.selectedLineIndex = -1;
                    this.render();
                    this.showInvoiceReceiptModal(invoice, finishedOrder);
                }
            } finally {
                this.payBusy = false;
                paySubmitBtn.disabled = false;
            }
        });
    }

    showInvoiceReceiptModal(invoice, order) {
        const printFormat = invoice?.print_format || this.getActivePosProfileObj().print_format || "Restaurante Formato 1";
        const baseUrl = frappe.urllib.get_base_url();
        const previewUrl = `${baseUrl}/printview?doctype=${encodeURIComponent("Sales Invoice")}&name=${encodeURIComponent(invoice.name)}&format=${encodeURIComponent(printFormat)}&no_letterhead=1`;
        const backdrop = this.createModal(
            `Factura Fiscal SAR · ${this.escape(invoice.name)}`,
            `
                <div style="display:flex;justify-content:center;background:var(--rpos-fill, #e2e8f0);padding:12px;border-radius:8px;max-height:70vh;overflow:auto;">
                    <iframe
                        id="rpos-sar-ticket-frame"
                        src="${this.escape(previewUrl)}"
                        title="Ticket SAR ${this.escape(invoice.name)}"
                        style="width:330px;min-height:540px;height:66vh;border:1px solid var(--rpos-line, #cbd5e1);background:var(--rpos-surface, #ffffff);box-shadow:0 4px 16px rgba(15,23,42,0.12);"
                    ></iframe>
                </div>
            `,
            `
                <button type="button" class="rpos-btn-secondary" data-inv-desk>Ver factura completa</button>
                <button type="button" class="rpos-btn-primary" data-inv-print>🖨 Imprimir Factura SAR</button>
                <button type="button" class="rpos-btn-green" data-modal-close>${this.paymentScreenState?.step === "done" ? "Cerrar" : "Continuar"}</button>
            `,
            "460px"
        );

        backdrop.querySelector("[data-inv-desk]").addEventListener("click", () => {
            backdrop.remove();
            frappe.set_route("Form", "Sales Invoice", invoice.name);
        });
        backdrop.querySelector("[data-inv-print]").addEventListener("click", () => {
            const frame = backdrop.querySelector("#rpos-sar-ticket-frame");
            try {
                if (frame?.contentWindow) {
                    frame.contentWindow.focus();
                    frame.contentWindow.print();
                    return;
                }
            } catch (e) {
                // Fallback to new window printview if iframe print is blocked.
            }
            this.openPosaPrintView("Sales Invoice", invoice.name, printFormat, 1);
        });
    }

    async clearCurrentOrderContents() {
        const hasItems = Boolean(this.currentOrder?.items?.length);
        const hasSavedName = Boolean(this.currentOrder?.name);
        const hasActiveItems = (this.currentOrder?.items || []).some(r => !r.is_cancelled && r.kds_status !== "Cancelado");
        if (!hasActiveItems && !hasSavedName) {
            this.currentOrder = this.createBlankOrder();
            this.selectedLineIndex = -1;
            this.numpadBuffer = "";
            this.render();
            frappe.show_alert({ message: "La orden ya está vacía", indicator: "blue" });
            return;
        }
        const hasSentItems = (this.currentOrder?.items || []).some(r => this.isSentToKitchenLine(r));
        if (hasSavedName && hasSentItems) {
            let payload = null;
            if (this.requiresSupervisorAuth()) {
                payload = await this.requestSupervisorAuthModal(
                    "Vaciar orden confirmada",
                    "restaurant.pos.clear_pos_order",
                    {
                        order_name: this.currentOrder.name,
                        expected_modified: this.currentOrder.modified || "",
                    },
                    {
                        orderLabel: this.currentOrder.order_name || this.currentOrder.name,
                        requireReason: true,
                    }
                );
                if (!payload) return;
            } else {
                const reason = await new Promise(resolve => {
                    frappe.prompt(
                        [{ fieldname: "reason", fieldtype: "Small Text", label: "Motivo para vaciar la orden", reqd: 1 }],
                        vals => resolve((vals.reason || "").trim()),
                        "Vaciar orden confirmada",
                        "Confirmar"
                    );
                });
                if (!reason) return;
                const res = await frappe.call({
                    method: "restaurant.pos.clear_pos_order",
                    type: "POST",
                    args: {
                        order_name: this.currentOrder.name,
                        reason,
                        expected_modified: this.currentOrder.modified || "",
                    },
                    freeze: true,
                    freeze_message: "Vaciando orden...",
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
        } else if (hasSavedName) {
            const confirmed = await new Promise(resolve => {
                frappe.confirm(
                    "¿Deseas quitar todos los productos de la cuenta actual?",
                    () => resolve(true),
                    () => resolve(false)
                );
            });
            if (!confirmed) return;
            const res = await frappe.call({
                method: "restaurant.pos.clear_pos_order",
                type: "POST",
                args: {
                    order_name: this.currentOrder.name,
                    expected_modified: this.currentOrder.modified || "",
                },
                freeze: true,
                freeze_message: "Vaciando borrador...",
            });
            if (res.message?.order) {
                this.currentOrder = res.message.order;
                this.upsertOrderInBootstrap(res.message.order);
            }
            if (res.message?.areas) {
                this.bootstrap.areas = res.message.areas;
            }
        } else {
            const confirmed = await new Promise(resolve => {
                frappe.confirm(
                    "¿Deseas quitar todos los productos agregados a la cuenta actual?",
                    () => resolve(true),
                    () => resolve(false)
                );
            });
            if (!confirmed) return;
            this.currentOrder.items = [];
            this.currentOrder.tip_percentage = 0;
            this.currentOrder.tip_amount = 0;
        }
        this.selectedLineIndex = -1;
        this.numpadBuffer = "";
        this.recalculateLocalTotals();
        this.render();
        frappe.show_alert({
            message: "Contenido de la orden vaciado correctamente",
            indicator: "green",
        });
    }

    resetCajaForNextOrder(render = true) {
        this.currentOrder = this.createBlankOrder();
        this.ticketOpen = false;
        this.selectedLineIndex = -1;
        this.numpadBuffer = "";
        this.selectedOrderPreviewName = "";
        if (render) this.render();
    }
});
