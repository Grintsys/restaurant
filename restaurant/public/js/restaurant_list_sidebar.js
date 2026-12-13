// Native Frappe list chrome (left "Filter By" sidebar, empty state and 20/100/500/2500 paging)
// for the restaurant's own list pages. The sidebar itself is frappe.views.ListSidebar; this file
// only adapts a page's filters to the small list-view API that sidebar expects.
(() => {
    if (frappe.restaurant_list) return;

    const PAGE_LENGTHS = [20, 100, 500, 2500];

    class PageFilterArea {
        constructor(doctype, onChange) {
            this.doctype = doctype;
            this.onChange = onChange;
            this.filters = [];
            this.timer = null;
            this.filter_list = {
                get_filter: (fieldname) => (this.has(fieldname) ? { remove: () => this.remove(fieldname) } : null),
            };
        }

        has(fieldname) {
            return this.filters.some((row) => row[1] === fieldname);
        }

        get() {
            return this.filters.map((row) => [...row]);
        }

        value(fieldname) {
            const row = this.filters.find((item) => item[1] === fieldname);
            return row ? row[3] : undefined;
        }

        add(doctype, fieldname, operator, value) {
            const rows = Array.isArray(doctype) ? doctype : [[doctype, fieldname, operator, value]];
            for (const raw of rows) {
                const row = raw.length === 3 ? [this.doctype, ...raw] : raw.slice(0, 4);
                this.filters = this.filters.filter((item) => item[1] !== row[1]);
                this.filters.push(row);
            }
            return this.changed();
        }

        remove(fieldname) {
            if (!this.has(fieldname)) return Promise.resolve();
            this.filters = this.filters.filter((row) => row[1] !== fieldname);
            return this.changed();
        }

        clear() {
            if (!this.filters.length) return Promise.resolve();
            this.filters = [];
            return this.changed();
        }

        changed() {
            // The native sidebar removes a filter and adds its replacement in a row: reload once.
            clearTimeout(this.timer);
            this.timer = setTimeout(() => this.onChange(this.get()), 0);
            return Promise.resolve();
        }
    }

    frappe.restaurant_list = {
        PAGE_LENGTHS,

        async mountSidebar({ page, doctype, onChange }) {
            await frappe.require("list.bundle.js");
            await frappe.model.with_doctype(doctype);
            const filterArea = new PageFilterArea(doctype, onChange);
            const listView = {
                doctype,
                view: "List",
                meta: frappe.get_meta(doctype),
                settings: frappe.listview_settings[doctype] || {},
                list_view_settings: null,
                filter_area: filterArea,
                get_filters_for_args: () => filterArea.get(),
                get_filter_value: (fieldname) => filterArea.value(fieldname),
            };
            new frappe.views.ListSidebar({
                doctype,
                stats: ["_user_tags"],
                parent: page.sidebar,
                page,
                list_view: listView,
            });
            return filterArea;
        },

        // Native page head actions, as in any LEAF DocType list: view switcher, refresh and "..." menu.
        async setupPageHead({ page, doctype, viewLabel, viewIcon, onRefresh }) {
            const views = page.add_custom_button_group(viewLabel, viewIcon);
            page.add_custom_menu_item(views, "Vista de lista", () => frappe.set_route("List", doctype), true, null, "list");
            page.add_custom_menu_item(views, "Vista de reporte", () => frappe.set_route("List", doctype, "Report"), true, null, "small-file");
            page.add_action_icon("refresh", onRefresh, "", "Actualizar");
            await frappe.require("list.bundle.js");
            await frappe.model.with_doctype(doctype);
            // Reuse Frappe's own list menu so labels, permissions and shortcuts stay identical to native lists.
            const host = Object.assign(Object.create(frappe.views.ListView.prototype), {
                doctype,
                page,
                meta: frappe.get_meta(doctype),
                hide_sidebar: false,
                list_view_settings: {},
                refresh_columns: (meta, settings) => { host.list_view_settings = settings || {}; onRefresh(); },
                // Native CSS only hides the sidebar on List/ routes; these pages use their own toggle button.
                toggle_side_bar: () => page.wrapper.find(".sidebar-toggle-btn").first().click(),
            });
            // Same load as the native list: missing settings become an empty object.
            host.list_view_settings = (await frappe.xcall("frappe.desk.listview.get_list_settings", { doctype }).catch(() => null)) || {};
            host.get_menu_items().forEach((item) => {
                if (item.condition && item.condition() === false) return;
                page.add_menu_item(item.label, item.action, item.standard, item.shortcut);
            });
        },

        emptyStateHtml({ message, actionLabel, action }) {
            const button = actionLabel
                ? `<p><button type="button" class="btn btn-primary btn-sm" data-action="${frappe.utils.escape_html(action)}">${frappe.utils.escape_html(actionLabel)}</button></p>`
                : "";
            return `<div class="no-result text-muted flex justify-center align-center">
                <div class="msg-box no-border">
                    <div><img src="/assets/frappe/images/ui-states/list-empty-state.svg" alt="" class="null-state"></div>
                    <p>${frappe.utils.escape_html(message)}</p>
                    ${button}
                </div>
            </div>`;
        },

        pagingHtml({ pageLength, showMore }) {
            const buttons = PAGE_LENGTHS.map((value) => `<button type="button"
                class="btn btn-default btn-sm btn-paging ${value === pageLength ? "btn-info" : ""}"
                data-action="page-length" data-value="${value}">${value}</button>`).join("");
            return `<div class="list-paging-area level">
                <div class="level-left"><div class="btn-group">${buttons}</div></div>
                <div class="level-right">${showMore ? `<button type="button" class="btn btn-default btn-more btn-sm" data-action="load-more">${__("Load More")}</button>` : ""}</div>
            </div>`;
        },
    };
})();
