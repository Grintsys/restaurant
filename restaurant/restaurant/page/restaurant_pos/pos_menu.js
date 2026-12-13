/* Restaurant POS, part of restaurant_pos.bundle.js: POS menu, idle screen, dark mode, customer display and print view. */
globalThis.LeafPosParts.push((Base) => class extends Base {

    openPosMenuModal() {
        const shift = this.bootstrap?.opening_shift;
        const shiftCode = shift?.pos_profile
            ? String(shift.pos_profile).slice(0, 18)
            : "LNA";
        const themeLabel = this.darkMode ? "Cambiar al modo claro" : "Cambiar al modo oscuro";

        const existing = document.querySelector(".rpos-modal-backdrop");
        if (existing) existing.remove();

        const backdrop = document.createElement("div");
        backdrop.className = "rpos-modal-backdrop";
        backdrop.innerHTML = `
            <div class="rpos-modal rpos-pos-menu-modal" style="max-width:760px;">
                <div class="rpos-modal-header rpos-pos-menu-header">
                    <span class="rpos-menu-status-pill" title="${shift ? `Turno activo: ${this.escape(shift.name)}` : "Sin turno activo"}">
                        <span class="rpos-menu-status-dot ${shift ? "is-online" : ""}"></span>
                        <span>${this.escape(shiftCode)}</span>
                    </span>
                    <button type="button" class="rpos-icon-btn" data-modal-close>×</button>
                </div>
                <div class="rpos-modal-body">
                    <div class="rpos-pos-menu-grid">
                        ${!this.getPermissions().is_waiter_only ? `
                        <button type="button" class="rpos-pos-menu-tile" data-menu-tile="customer-display">
                            <span class="rpos-pos-menu-icon" aria-hidden="true">
                                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <rect x="2" y="3" width="20" height="14" rx="2"/>
                                    <line x1="8" y1="21" x2="16" y2="21"/>
                                    <line x1="12" y1="17" x2="12" y2="21"/>
                                </svg>
                            </span>
                            <span>Pantalla del cliente</span>
                        </button>
                        ` : ""}

                        <button type="button" class="rpos-pos-menu-tile" data-menu-tile="toggle-theme">
                            <span class="rpos-pos-menu-icon" aria-hidden="true">
                                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                                </svg>
                            </span>
                            <span>${this.escape(themeLabel)}</span>
                        </button>

                        ${!this.getPermissions().is_waiter_only ? `
                        <button type="button" class="rpos-pos-menu-tile" data-menu-tile="cash-movement">
                            <span class="rpos-pos-menu-icon" aria-hidden="true">
                                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <rect x="2" y="6" width="20" height="12" rx="2"/>
                                    <circle cx="12" cy="12" r="2.5"/>
                                    <path d="M6 12h.01M18 12h.01"/>
                                </svg>
                            </span>
                            <span>Entrada/salida de efectivo</span>
                        </button>

                        <button type="button" class="rpos-pos-menu-tile" data-menu-tile="cash-count">
                            <span class="rpos-pos-menu-icon" aria-hidden="true">
                                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <rect x="4" y="2" width="16" height="20" rx="2"/>
                                    <line x1="8" y1="6" x2="16" y2="6"/>
                                    <line x1="8" y1="11" x2="10" y2="11"/>
                                    <line x1="12" y1="11" x2="16" y2="11"/>
                                    <line x1="8" y1="15" x2="10" y2="15"/>
                                    <line x1="12" y1="15" x2="16" y2="15"/>
                                    <line x1="8" y1="19" x2="16" y2="19"/>
                                </svg>
                            </span>
                            <span>Arqueo de caja</span>
                        </button>
                        ` : ""}

                        <button type="button" class="rpos-pos-menu-tile" data-menu-tile="reprint-commands">
                            <span class="rpos-pos-menu-icon" aria-hidden="true">
                                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <polyline points="6 9 6 2 18 2 18 9"/>
                                    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
                                    <rect x="6" y="14" width="12" height="8"/>
                                </svg>
                            </span>
                            <span>Reimprimir Comandas</span>
                        </button>

                        ${this.getPermissions().can_access_backend ? `
                        <button type="button" class="rpos-pos-menu-tile" data-menu-tile="backend">
                            <span class="rpos-pos-menu-icon" aria-hidden="true">
                                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <polyline points="15 18 9 12 15 6"/>
                                </svg>
                            </span>
                            <span>Panel administrativo</span>
                        </button>
                        ` : ""}

                        ${!this.getPermissions().is_waiter_only ? `
                        <button type="button" class="rpos-pos-menu-tile is-danger" data-menu-tile="close-register">
                            <span class="rpos-pos-menu-icon" aria-hidden="true">
                                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>
                                </svg>
                            </span>
                            <span>Cerrar caja registradora</span>
                        </button>
                        ` : ""}
                    </div>
                </div>
            </div>
        `;

        backdrop.querySelectorAll("[data-modal-close]").forEach(btn => {
            btn.addEventListener("click", () => backdrop.remove());
        });
        document.body.appendChild(backdrop);

        backdrop.querySelectorAll("[data-menu-tile]").forEach(btn => {
            btn.addEventListener("click", async () => {
                const tile = btn.dataset.menuTile;
                backdrop.remove();
                if (tile === "customer-display") return this.openCustomerDisplayModal();
                if (tile === "toggle-theme") return this.toggleDarkMode();
                if (tile === "cash-movement") return this.openCashMovementModal();
                if (tile === "cash-count") return this.openCashCountModal("Arqueo de Cierre");
                if (tile === "reprint-commands") return this.openReprintCommandsModal();
                if (tile === "backend") {
                    frappe.set_route("Workspaces", "Restaurante");
                    return;
                }
                if (tile === "close-register") return this.openCloseRegisterModal();
            });
        });
    }

    getWallpaperSettings() {
        const bootstrapIdle = this.bootstrap?.idle_wallpaper || {};
        const rposCfg = this.bootstrap?.rpos_config || {};
        const defaults = {
            enabled: bootstrapIdle.enabled ?? true,
            idle_minutes: (bootstrapIdle.timeout_seconds || rposCfg.idle_wallpaper_timeout || 120) / 60,
            background_url: bootstrapIdle.background_url || rposCfg.idle_wallpaper_background_url || "/assets/restaurant/images/background-light.svg",
            logo_url: bootstrapIdle.logo_url || rposCfg.idle_wallpaper_logo_url || this.bootstrap?.company?.company_logo || "",
            show_clock: bootstrapIdle.show_clock !== undefined ? Boolean(bootstrapIdle.show_clock) : (rposCfg.idle_wallpaper_show_clock !== undefined ? Boolean(rposCfg.idle_wallpaper_show_clock) : true),
        };
        return defaults;
    }

    setupIdleWallpaperManager() {
        if (this._idleEventsBound) {
            this.resetIdleTimer();
            return;
        }
        this._idleEventsBound = true;

        const onUserActivity = () => {
            if (document.getElementById("rpos-idle-screensaver")) {
                this.dismissIdleWallpaper();
            }
            this.resetIdleTimer();
        };

        const activityEvents = ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "pointerdown"];
        activityEvents.forEach(evt => {
            window.addEventListener(evt, onUserActivity, { passive: true });
        });

        this.resetIdleTimer();
    }

    resetIdleTimer() {
        if (this._idleTimer) {
            clearTimeout(this._idleTimer);
            this._idleTimer = null;
        }
        const settings = this.getWallpaperSettings();
        if (!settings.enabled) return;

        const minutes = Number(settings.idle_minutes || 0);
        if (minutes <= 0) return;

        const ms = Math.max(5000, minutes * 60 * 1000);
        this._idleTimer = setTimeout(() => {
            if (frappe.get_route()?.[0] === "restaurant-pos") {
                this.showIdleWallpaper();
            }
        }, ms);
    }

    formatIdleClock(date = new Date()) {
        const pad = (n) => String(n).padStart(2, "0");
        const hh = pad(date.getHours());
        const mm = pad(date.getMinutes());
        const ss = pad(date.getSeconds());

        const days = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
        const months = [
            "enero", "febrero", "marzo", "abril", "mayo", "junio",
            "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
        ];

        return {
            time: `${hh}:${mm}:${ss}`,
            day: days[date.getDay()],
            date: `${date.getDate()}, ${months[date.getMonth()]}, ${date.getFullYear()}`,
        };
    }

    startIdleClock() {
        this.stopIdleClock();
        const update = () => {
            const timeEl = document.getElementById("rpos-idle-live-time");
            const dayEl = document.getElementById("rpos-idle-live-day");
            const dateEl = document.getElementById("rpos-idle-live-date");
            if (!timeEl) return;
            const info = this.formatIdleClock();
            timeEl.textContent = info.time;
            if (dayEl) dayEl.textContent = info.day;
            if (dateEl) dateEl.textContent = info.date;
        };
        update();
        this._idleClockTimer = setInterval(update, 1000);
    }

    stopIdleClock() {
        if (this._idleClockTimer) {
            clearInterval(this._idleClockTimer);
            this._idleClockTimer = null;
        }
    }

    showIdleWallpaper(overrideSettings = null) {
        const existing = document.getElementById("rpos-idle-screensaver");
        if (existing) return;

        const settings = overrideSettings || this.getWallpaperSettings();
        const bgUrl = settings.background_url || "/assets/restaurant/images/background-light.svg";
        const logoUrl = settings.logo_url || "";
        const showClock = settings.show_clock !== false;
        const companyName = this.bootstrap?.company?.name || "LEAF RESTAURANT";

        const screensaver = document.createElement("div");
        screensaver.id = "rpos-idle-screensaver";
        screensaver.className = "rpos-idle-screensaver";
        screensaver.innerHTML = `
            <div class="rpos-idle-inner">
                ${showClock ? `
                    <div class="rpos-idle-top">
                        <div class="rpos-idle-clock-box">
                            <span class="rpos-idle-time" id="rpos-idle-live-time"></span>
                            <div class="rpos-idle-date-box">
                                <div class="rpos-idle-day" id="rpos-idle-live-day"></div>
                                <div class="rpos-idle-date" id="rpos-idle-live-date"></div>
                            </div>
                        </div>
                    </div>
                ` : `<div class="rpos-idle-top"></div>`}
                <div class="rpos-idle-center">
                    ${logoUrl ? `
                        <img src="${this.escape(logoUrl)}" class="rpos-idle-logo" alt="Logo corporativo">
                    ` : `
                        <div class="rpos-idle-badge">
                            <span class="rpos-brand-leaf" aria-hidden="true">${this.brandLeafLogoHtml()}</span>
                            <h1 class="rpos-idle-brand-title">${this.escape(companyName)}</h1>
                        </div>
                    `}
                </div>
                <div class="rpos-idle-footer">
                    <div class="rpos-idle-prompt">
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
                        <span>Toque o presione cualquier tecla para continuar</span>
                    </div>
                </div>
            </div>
        `;

        if (bgUrl) {
            screensaver.style.backgroundImage = `url("${bgUrl}")`;
            screensaver.style.backgroundSize = "cover";
            screensaver.style.backgroundPosition = "center";
            screensaver.style.backgroundRepeat = "no-repeat";
        }

        const dismiss = (e) => {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            this.dismissIdleWallpaper();
        };

        screensaver.addEventListener("click", dismiss);
        screensaver.addEventListener("touchstart", dismiss, { passive: false });

        document.body.appendChild(screensaver);
        if (showClock) {
            this.startIdleClock();
        }
    }

    dismissIdleWallpaper() {
        this.stopIdleClock();
        const screensaver = document.getElementById("rpos-idle-screensaver");
        if (screensaver) {
            screensaver.classList.add("is-fading-out");
            setTimeout(() => screensaver.remove(), 250);
        }
        this.resetIdleTimer();
    }

    toggleDarkMode() {
        this.darkMode = !this.darkMode;
        try {
            window.localStorage?.setItem("rpos_dark_mode", this.darkMode ? "1" : "0");
        } catch (e) {
            // Ignore storage restrictions
        }
        this.shell.classList.toggle("is-dark-mode", Boolean(this.darkMode));
        this.render();
    }

    buildCustomerDisplayHtml() {
        this.recalculateLocalTotals();
        const ord = this.currentOrder;
        const catalogMap = new Map((this.bootstrap?.items || []).map(i => [i.item_code, i]));

        return `
            <div id="rpos-customer-display-box" style="display:grid;grid-template-columns:1fr 1fr;min-height:460px;height:100%;background:#f1f5f9;border-radius:10px;overflow:hidden;border:1px solid #cbd5e1;font-family:sans-serif;">
                <div style="background:#ffffff;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;padding:32px;border-right:1px solid #e2e8f0;">
                    <div style="width:96px;height:96px;border-radius:50%;border:6px solid #cbd5e1;display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:900;color:#64748b;margin-bottom:14px;">
                        L
                    </div>
                    <div style="font-size:20px;font-weight:800;color:#334155;letter-spacing:0.5px;">${this.escape(this.bootstrap?.company?.name || "LEAF RESTAURANT")}</div>
                    <div style="position:absolute;bottom:18px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:6px 14px;font-size:12px;color:#64748b;">
                        Con la tecnología de <strong style="color:#2F8500;">LEAF ERP</strong>
                    </div>
                </div>
                <div style="display:flex;flex-direction:column;justify-content:space-between;padding:18px;background:#f8fafc;">
                    <div style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-bottom:12px;">
                        ${(ord.items || []).length ? ord.items.map(it => {
            const catItem = catalogMap.get(it.item_code);
            const img = catItem?.image || "";
            return `
                                <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
                                    <div style="display:flex;align-items:center;gap:10px;">
                                        ${img ? `<img src="${this.escape(img)}" alt="" style="width:42px;height:42px;object-fit:cover;border-radius:6px;">` : `<div style="width:42px;height:42px;border-radius:6px;background:#e2e8f0;display:flex;align-items:center;justify-content:center;font-weight:800;color:#475569;">${this.escape((it.item_name || "P").slice(0, 2).toUpperCase())}</div>`}
                                        <div>
                                            <div style="font-weight:700;font-size:14px;color:#0f172a;">${this.escape(it.item_name)}</div>
                                            <div style="font-size:12px;color:#64748b;">${it.qty} x ${this.formatMoney(it.rate)} / ${this.escape(it.uom || "Unidades")}</div>
                                            ${it.options_summary ? `<div style="font-size:11.5px;color:#475569;font-style:italic;">- ${this.escape(it.options_summary)}</div>` : ""}
                                        </div>
                                    </div>
                                    <div style="font-weight:800;font-size:14.5px;color:#0f172a;white-space:nowrap;">${this.formatMoney(it.amount)}</div>
                                </div>
                            `;
        }).join("") : `
                            <div style="flex:1;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:14px;text-align:center;">
                                Bienvenido. Sus productos aparecerán aquí en tiempo real.
                            </div>
                        `}
                    </div>
                    <div style="border-top:1px solid #cbd5e1;padding-top:12px;">
                        <div style="display:flex;justify-content:space-between;font-size:13.5px;color:#64748b;margin-bottom:4px;">
                            <span>Subtotal</span>
                            <span>${this.formatMoney(ord.subtotal)}</span>
                        </div>
                        <div style="display:flex;justify-content:space-between;font-size:13.5px;color:#64748b;margin-bottom:8px;">
                            <span>Impuestos</span>
                            <span>${this.formatMoney(ord.tax_amount)}</span>
                        </div>
                        <div style="display:flex;justify-content:space-between;font-size:28px;font-weight:800;color:#0f172a;">
                            <span>Total</span>
                            <span>${this.formatMoney(ord.grand_total)}</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    syncCustomerDisplayLive() {
        try {
            if (this.customerDisplayWindow && !this.customerDisplayWindow.closed) {
                const container = this.customerDisplayWindow.document.getElementById("leaf-live-cust-root");
                if (container) {
                    container.innerHTML = this.buildCustomerDisplayHtml();
                }
            }
        } catch (e) {
            // Ignore cross-window errors
        }
    }

    openCustomerDisplayModal() {
        const companyName = this.bootstrap?.company?.name || "LEAF RESTAURANT";
        const backdrop = this.createModal(
            `Pantalla del cliente · ${this.escape(companyName)}`,
            this.buildCustomerDisplayHtml(),
            `
                <button type="button" class="rpos-btn-secondary" data-modal-close>Cerrar vista previa</button>
                <button type="button" class="rpos-btn-primary" data-cust-disp-popup style="background:#714b67;border-color:#714b67;">Abrir en pantalla secundaria en vivo</button>
            `,
            "920px"
        );

        backdrop.querySelector("[data-cust-disp-popup]").addEventListener("click", () => {
            const win = window.open("", "LeafCustomerDisplay", "width=1024,height=680");
            if (win) {
                this.customerDisplayWindow = win;
                win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Pantalla del cliente - ${this.escape(companyName)}</title></head><body style="margin:0;height:100vh;background:#f1f5f9;"><div id="leaf-live-cust-root" style="height:100vh;">${this.buildCustomerDisplayHtml()}</div></body></html>`);
                win.document.close();
                backdrop.remove();
            }
        });
    }

    openPosaPrintView(doctype, docname, printFormat, letterHead) {
        if (!docname || !printFormat) return;
        const baseUrl = frappe.urllib.get_base_url();
        const url = `${baseUrl}/printview?doctype=${encodeURIComponent(doctype)}&name=${encodeURIComponent(docname)}&trigger_print=1&format=${encodeURIComponent(printFormat)}&no_letterhead=${encodeURIComponent(letterHead || 0)}`;
        const printWindow = window.open(url, "Print");
        if (printWindow) {
            printWindow.addEventListener("load", () => {
                printWindow.print();
            }, true);
        }
    }

    getActivePosProfileObj() {
        const profiles = this.bootstrap?.pos_profiles || [];
        const shift = this.bootstrap?.opening_shift;
        if (shift) return profiles.find(p => p.name === shift.pos_profile) || {};
        return profiles.find(p => p.company === this.bootstrap?.company?.name) || {};
    }
});
