frappe.pages["restaurant-commands"].on_page_load = function (wrapper) {
    wrapper.restaurant_commands = new RestaurantCommandsPage(wrapper);
};
frappe.pages["restaurant-commands"].on_page_show = function (wrapper) {
    wrapper.restaurant_commands.show();
};

class RestaurantCommandsPage {
    constructor(wrapper) {
        this.wrapper = wrapper;
        $(wrapper).addClass("restaurant-commands-page");
        this.page = frappe.ui.make_app_page({ parent: wrapper, title: "Comandas", single_column: false });
        this.root = $('<div class="rc-page"></div>').appendTo(this.page.body)[0];
        this.search = "";
        this.listFilters = [];
        this.rows = [];
        this.hasNext = false;
        this.pageLength = frappe.restaurant_list.PAGE_LENGTHS[0];
        this.requestId = 0;
        frappe.restaurant_list.setupPageHead({
            page: this.page,
            doctype: "Restaurant Command",
            viewLabel: "Vista de comandas",
            viewIcon: "list",
            onRefresh: () => this.load(),
        });
        this.root.innerHTML = `
            <div class="rc-tools"><input class="form-control rc-search" type="search" maxlength="140" placeholder="Buscar comanda o sucursal" aria-label="Buscar comanda o sucursal"></div>
            <div class="rc-table-wrap" aria-busy="true"></div>
            <div class="rc-paging"></div>`;
        this.root.querySelector(".rc-search").addEventListener("input", event => {
            this.search = event.target.value;
            // Immediately invalidate old responses, even during the debounce.
            ++this.requestId;
            clearTimeout(this.timer);
            this.timer = setTimeout(() => this.load(), 250);
        });
        this.root.addEventListener("click", event => {
            const target = event.target.closest("[data-action]");
            if (!target) return;
            const action = target.dataset.action;
            if (action === "edit") this.openEditor(target.dataset.name);
            if (action === "new") this.openEditor();
            if (this.loading) return;
            if (action === "page-length") { this.pageLength = Number(target.dataset.value); this.load(); }
            if (action === "load-more" && this.hasNext) this.load(this.rows.length);
            if (action === "retry") this.load();
        });
    }

    escape(value) {
        return frappe.utils.escape_html(String(value == null ? "" : value));
    }

    show() {
        if (!this.sidebarReady) {
            this.sidebarReady = frappe.restaurant_list.mountSidebar({
                page: this.page,
                doctype: "Restaurant Command",
                onChange: filters => { this.listFilters = filters; this.load(); },
            });
        }
        return this.load();
    }

    async load(start = 0) {
        clearTimeout(this.timer);
        const requestId = ++this.requestId;
        const wrap = this.root.querySelector(".rc-table-wrap");
        this.loading = true;
        wrap.setAttribute("aria-busy", "true");
        if (!start) {
            wrap.innerHTML = frappe.leaf_loader
                ? `<div class="rc-loading">${frappe.leaf_loader.html("Cargando comandas…")}</div>`
                : '<div class="rc-loading" role="status">Cargando comandas…</div>';
        }
        this.renderPaging();
        try {
            const response = await frappe.call({
                method: "restaurant.pos_settings.commands.get_commands",
                args: { search: this.search, start, page_length: this.pageLength, filters: JSON.stringify(this.listFilters) },
            });
            if (requestId !== this.requestId) return;
            const context = response.message;
            this.canCreate = context.can_create;
            if (context.can_create) this.page.set_primary_action("Agregar Comanda", () => this.openEditor(), "add");
            else this.page.clear_primary_action();
            this.rows = start ? this.rows.concat(context.items) : context.items;
            this.hasNext = context.has_next;
            this.renderTable();
        } catch (error) {
            if (requestId !== this.requestId) return;
            if (!start) {
                this.rows = [];
                this.hasNext = false;
                wrap.innerHTML = '<div class="rc-error" role="alert">No se pudieron cargar las comandas. <button type="button" class="btn btn-default btn-sm" data-action="retry">Reintentar</button></div>';
            }
        } finally {
            if (requestId === this.requestId) {
                this.loading = false;
                wrap.setAttribute("aria-busy", "false");
                this.renderPaging();
            }
        }
    }

    printerLabel(row) {
        const printer = row.printer_name || row.printer_ip;
        const address = row.printer_ip ? `${row.printer_ip}:${row.printer_port || 9100}` : "";
        return `${row.print_mode || ""}${printer ? ` · ${printer}` : ""}${row.printer_name && address ? ` (${address})` : ""}`;
    }

    renderTable() {
        const wrap = this.root.querySelector(".rc-table-wrap");
        if (!this.rows.length) {
            const filtered = Boolean(this.search.trim() || this.listFilters.length);
            wrap.innerHTML = frappe.restaurant_list.emptyStateHtml({
                message: filtered ? "No se encontraron comandas con estos filtros. Quita los filtros para ver todas." : "Aún no has creado una comanda",
                actionLabel: this.canCreate ? (filtered ? "Crear una nueva comanda" : "Crea tu primera comanda") : "",
                action: "new",
            });
            return;
        }
        wrap.innerHTML = `<table class="table rc-table">
            <thead><tr><th>Comanda</th><th>Sucursal</th><th>Impresora</th><th>Grupos asignados</th><th>Estado</th><th><span class="sr-only">Acciones</span></th></tr></thead>
            <tbody>${this.rows.map(row => `
                <tr><td><strong>${this.escape(row.command_name)}</strong></td><td>${this.escape(row.branch)}</td>
                <td><span class="rc-chip">${this.escape(this.printerLabel(row))}</span></td>
                <td><div class="rc-chips">${row.groups.map(group => `<span class="rc-chip">${this.escape(group)}</span>`).join("")}</div></td>
                <td><span class="rc-state ${row.enabled ? "" : "is-disabled"}">${row.enabled ? "Activa" : "Inactiva"}</span></td>
                <td><button type="button" class="btn btn-default btn-sm" data-action="edit" data-name="${this.escape(row.name)}">${row.can_write ? "Editar" : "Ver"}</button></td></tr>
            `).join("")}</tbody></table>`;
    }

    renderPaging() {
        this.root.querySelector(".rc-paging").innerHTML = this.rows.length
            ? frappe.restaurant_list.pagingHtml({ pageLength: this.pageLength, showMore: this.hasNext && !this.loading })
            : "";
    }

    async openEditor(name = null) {
        if (this.opening) return;
        this.opening = true;
        let context;
        try {
            context = (await frappe.call({ method: "restaurant.pos_settings.commands.get_editor_context", args: { name } })).message;
        } finally { this.opening = false; }
        const doc = context.doc;
        const selected = new Set((doc.groups || []).map(row => row.item_group));
        const known = new Set(context.groups.map(group => group.name));
        const unavailable = [...selected].filter(group => !known.has(group));
        // Keep saved hidden selections until the user has permission to edit them.
        const editable = context.can_write && !unavailable.length;
        const modes = context.print_modes;
        const isNetwork = `eval:doc.print_mode==${JSON.stringify(modes.network)}`;
        const notScreen = `eval:doc.print_mode!==${JSON.stringify(modes.screen)}`;
        let saving = false;
        const dialog = new frappe.ui.Dialog({
            title: name ? "Editar comanda" : "Nueva comanda",
            size: "large",
            fields: [
                { fieldname: "command_name", fieldtype: "Data", label: "Nombre o descripción de la comanda", reqd: 1, default: doc.command_name || "", read_only: !editable },
                { fieldname: "branch", fieldtype: "Link", label: "Sucursal", options: "Branch", reqd: 1, default: doc.branch || "", read_only: !editable },
                { fieldname: "enabled", fieldtype: "Check", label: "Activa", default: name ? doc.enabled : 1, read_only: !editable },
                { fieldname: "printer_section", fieldtype: "Section Break", label: "Impresora de la estación" },
                { fieldname: "print_mode", fieldtype: "Select", label: "¿Dónde se imprime?", reqd: 1, options: modes.options.join("\n"), default: doc.print_mode || modes.computer, read_only: !editable,
                    description: "Esta computadora: al enviar se abre su ventana de impresión y ahí eliges la impresora instalada. Red: el ticket va directo a la IP de la impresora térmica." },
                { fieldname: "auto_print_on_send", fieldtype: "Check", label: "Imprimir automáticamente al pulsar Enviar", default: name ? (doc.auto_print_on_send ?? 1) : 1, read_only: !editable, depends_on: notScreen },
                { fieldname: "paper_width_mm", fieldtype: "Select", label: "Ancho de papel", options: "80mm\n58mm", default: doc.paper_width_mm || "80mm", read_only: !editable, depends_on: notScreen },
                { fieldname: "print_logo", fieldtype: "Check", label: "Imprimir el logo de la empresa", default: doc.print_logo || 0, read_only: !editable, depends_on: notScreen,
                    description: "Usa el logo de la ficha de la empresa. Conviene un logo pequeño y de buen contraste." },
                { fieldname: "print_recipe", fieldtype: "Check", label: "Imprimir los componentes de la receta", default: doc.print_recipe || 0, read_only: !editable, depends_on: notScreen,
                    description: "Debajo de cada platillo con receta se imprimen sus componentes, con la cantidad según lo pedido." },
                { fieldname: "printer_col", fieldtype: "Column Break" },
                { fieldname: "printer_name", fieldtype: "Data", label: "Nombre de la impresora", description: "Para identificarla, por ejemplo: Epson cocina.", default: doc.printer_name || "", read_only: !editable, depends_on: isNetwork },
                { fieldname: "printer_ip", fieldtype: "Data", label: "Dirección IP de la impresora", description: "IP fija de la impresora en la red del local, por ejemplo 192.168.1.200.", default: doc.printer_ip || "", read_only: !editable, depends_on: isNetwork, mandatory_depends_on: isNetwork },
                { fieldname: "printer_port", fieldtype: "Int", label: "Puerto de la impresora", description: "Casi todas las impresoras de tickets usan 9100.", default: doc.printer_port || 9100, read_only: !editable, depends_on: isNetwork },
                { fieldname: "groups_section", fieldtype: "Section Break", label: "Grupos asignados" },
                { fieldname: "group_picker", fieldtype: "HTML" },
            ],
            primary_action_label: "Guardar",
            primary_action: async values => {
                if (!editable || saving) return;
                if (!selected.size) { frappe.msgprint("Selecciona al menos un grupo para la comanda."); return; }
                saving = true;
                dialog.disable_primary_action();
                try {
                    await frappe.call({
                        method: "restaurant.pos_settings.commands.save_command",
                        args: { document: {
                            doctype: "Restaurant Command", ...(name ? { name, modified: doc.modified } : {}),
                            ...values, groups: [...selected].map(item_group => ({ item_group })),
                        } },
                        freeze: true, freeze_message: "Guardando comanda…",
                    });
                    dialog.hide();
                    frappe.show_alert({ message: "Comanda guardada", indicator: "green" });
                    await this.load();
                } catch (error) {
                    // Keep inputs and selections available after a server validation error.
                } finally { saving = false; dialog.enable_primary_action(); }
            },
            secondary_action_label: "Cancelar",
            secondary_action: () => { if (!saving) dialog.hide(); },
        });
        const picker = dialog.fields_dict.group_picker.$wrapper[0];
        picker.classList.add("rc-picker");
        picker.innerHTML = `
            <p class="text-muted">Marca los grupos que recibirá esta comanda. La selección es exacta: marcar un grupo padre no marca sus subgrupos. Puedes asignar un grupo a varias comandas.</p>
            <div class="rc-picker-tools"><input type="search" class="form-control" placeholder="Buscar grupo" aria-label="Buscar grupo"><span role="status" aria-live="polite" data-selected-count></span></div>
            <div class="rc-group-list"></div>
            ${unavailable.length ? '<p class="text-warning">Hay grupos asignados que no puedes consultar. Solicita acceso antes de editar esta comanda.</p>' : ""}`;
        const list = picker.querySelector(".rc-group-list");
        const updateCount = () => { picker.querySelector("[data-selected-count]").textContent = `${selected.size} seleccionados`; };
        const renderGroups = search => {
            const filtered = context.groups.filter(group => group.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
            list.innerHTML = filtered.length ? filtered.map(group => `
                <label class="rc-group-option"><input type="checkbox" value="${this.escape(group.name)}" ${selected.has(group.name) ? "checked" : ""} ${editable ? "" : "disabled"}>
                <span><strong>${this.escape(group.name)}</strong>${group.parent_item_group ? `<small>${this.escape(group.parent_item_group)}</small>` : (group.parent_item_group === "" ? '<small>Grupo raíz</small>' : "")}</span>
                ${group.is_group ? '<span class="rc-parent">Grupo padre</span>' : ""}</label>
            `).join("") : '<p class="rc-empty">No hay grupos disponibles para esta búsqueda.</p>';
        };
        picker.querySelector('input[type="search"]').addEventListener("input", event => renderGroups(event.target.value));
        list.addEventListener("change", event => {
            if (!editable || !event.target.matches('input[type="checkbox"]')) return;
            if (event.target.checked) selected.add(event.target.value); else selected.delete(event.target.value);
            updateCount();
        });
        renderGroups("");
        updateCount();
        dialog.show();
        if (!editable) dialog.get_primary_btn().hide();
    }
}
