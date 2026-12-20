// POS Profile opened from the Restaurant module: the native form with only what the restaurant uses.
(() => {
    const NATIVE_ONLY = [
        "country", "campaign", "posa_pos_awesome_settings", "pos_awesome_payments", "posa_pos_awesome_advance_settings",
        "hide_unavailable_items", "auto_add_item_to_cart", "validate_stock_on_save", "ignore_pricing_rule",
        "allow_discount_change", "allow_logout", "customer_groups", "security_section",
    ];
    const RESTAURANT_SECTIONS = [
        "restaurant_operation_section", "restaurant_interface_section", "restaurant_pricing_section",
        "restaurant_receipts_section", "restaurant_idle_section", "restaurant_display_section",
    ];
    // Fields of hidden POS Awesome sections that the restaurant does use, shown next to a related field.
    const MOVED = {
        posa_tax_inclusive: "selling_price_list",
        posa_max_discount_allowed: "restaurant_allow_global_discount",
        hide_expected_amount: "restaurant_share_open_orders",
    };
    const SUPERVISOR_FIELDS = new Set(["hide_images", "disable_rounded_total", "payments", "item_groups"]);
    const TAX_HELP = "Marcada: el cliente paga el precio del menú. Desmarcada: el impuesto se suma al cobrar.";

    const inRestaurant = () => document.body.classList.contains("restaurant-theme-context");
    const isProfileAdmin = () => frappe.session.user === "Administrator"
        || ["System Manager", "Accounts Manager"].some(role => frappe.user_roles.includes(role));

    function moveFields(frm, active) {
        Object.entries(MOVED).forEach(([fieldname, anchor]) => {
            const field = frm.fields_dict[fieldname]?.$wrapper;
            const target = frm.fields_dict[anchor]?.$wrapper;
            if (!field || !target) return;
            if (!field.data("restaurantHome")) {
                field.data("restaurantHome", $('<span class="hidden"></span>').insertBefore(field));
            }
            field.insertAfter(active ? target : field.data("restaurantHome"));
        });
    }

    function lockAccounting(frm, active) {
        frm.meta.fields.forEach(({ fieldname, fieldtype }) => {
            if (frappe.model.no_value_type.includes(fieldtype) && fieldtype !== "Table") return;
            const editable = SUPERVISOR_FIELDS.has(fieldname)
                || (fieldname.startsWith("restaurant_") && fieldname !== "restaurant_tip_account");
            if (!editable) frm.set_df_property(fieldname, "read_only", active ? 1 : 0);
        });
    }

    function arrange(frm) {
        const active = inRestaurant();
        // Desk keeps field properties per document, so each opened till is arranged once per context.
        const layout = `${frm.docname}|${active}`;
        if (frm._restaurantLayout !== layout) {
            frm._restaurantLayout = layout;
            frm.$wrapper.toggleClass("restaurant-pos-profile", active);
            NATIVE_ONLY.forEach(name => frm.fields_dict[name] && frm.set_df_property(name, "hidden", active ? 1 : 0));
            RESTAURANT_SECTIONS.forEach(name => frm.set_df_property(name, "hidden", active ? 0 : 1));
            if (frm.fields_dict.posa_tax_inclusive) {
                frm.set_df_property("posa_tax_inclusive", "description", active ? TAX_HELP : "");
            }
            moveFields(frm, active);
            if (!isProfileAdmin()) lockAccounting(frm, active);
        }
        if (!active) return;
        if (!frm.custom_buttons[__("Ir al Punto de Venta")] && !frm.is_new()) {
            frm.add_custom_button(__("Ir al Punto de Venta"), () => frappe.set_route("restaurant-pos")).addClass("btn-primary");
        }
    }

    async function getCompanyDefaults(company) {
        const { message } = await frappe.db.get_value("Company", company, ["write_off_account", "cost_center", "default_currency"]);
        return {
            write_off_account: message?.write_off_account || "",
            write_off_cost_center: message?.cost_center || "",
            cost_center: message?.cost_center || "",
            currency: message?.default_currency || "HNL",
        };
    }

    // The native form sends the document to the server while it loads, so a new till gets its values first.
    async function prepareNewTill(frm) {
        if (!inRestaurant() || !frm.is_new() || frm.doc.select_doc_for_series) return;
        const company = frm.doc.company ? await getCompanyDefaults(frm.doc.company) : {};
        Object.assign(frm.doc, { select_doc_for_series: "Sales Invoice", disable_rounded_total: 1 }, company);
    }

    async function onCompanyChange(frm) {
        if (!inRestaurant() || !frm.is_new() || !frm.doc.company) return;
        const company = frm.doc.company;
        const values = await getCompanyDefaults(company);
        if (frm.doc.company === company) await frm.set_value(values);
    }

    const printFormatQuery = (nativeType, restaurantType) => () => (
        { filters: { doc_type: inRestaurant() ? restaurantType : nativeType, disabled: 0 } }
    );

    frappe.ui.form.on("POS Profile", {
        setup(frm) {
            // In Restaurante the till chooses among the invoice designs of this app.
            frm.set_query("print_format", () => ({
                filters: inRestaurant()
                    ? { doc_type: "Sales Invoice", disabled: 0, name: ["like", "Restaurante Formato%"] }
                    : { doc_type: "POS Invoice", disabled: 0 },
            }));
            frm.set_query("cash_movements_format", printFormatQuery("Retiro de efectivo", "Retiro de efectivo"));
            frm.set_query("close_pos_format", printFormatQuery("POS Closing Shift", "POS Closing Shift"));
            frm.set_query("restaurant_precuenta_format", () => ({ filters: { doc_type: "Restaurant Order", disabled: 0 } }));
            frm.set_query("restaurant_default_preset", () => ({ filters: { enabled: 1 } }));
            frm.set_query("restaurant_tip_account", () => ({
                filters: { company: frm.doc.company, root_type: "Income", is_group: 0 },
            }));
        },
        before_load: prepareNewTill,
        refresh: arrange,
        company: onCompanyChange,
    });

    // The same form is reused when it is opened later from POS Awesome, and the route settles after the refresh.
    frappe.router.on("change", () => {
        if (window.cur_frm?.doctype === "POS Profile") arrange(window.cur_frm);
    });
})();
