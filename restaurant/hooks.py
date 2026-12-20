app_name = "restaurant"
app_title = "Restaurante"
app_publisher = "Grintsys"
app_description = "Restaurant management module for LEAF ERP"
app_email = "juanm.padilla13@hotmail.com"
app_license = "MIT"

# Register scoped colors independently from the icon sprite cache.
app_include_css = [
    "/assets/restaurant/css/restaurant_theme.css?v=20261215.1",
    "/assets/restaurant/css/restaurant_floor.css?v=20261209.1",
]
app_include_js = [
    "/assets/restaurant/js/restaurant_icons.js",
    "/assets/restaurant/js/restaurant_theme.js?v=20261217.1",
    "/assets/restaurant/js/restaurant_floor.js?v=20261210.1",
    "/assets/restaurant/js/restaurant_list_sidebar.js?v=20261209.4",
    "/assets/restaurant/js/restaurant_report_view.js?v=20261202.2",
]

# Expose Honduras SAR ticket helpers to Jinja print formats and templates
jinja = {
    "methods": [
        "restaurant.checkout.sar_format.get_sar_ticket_context",
        "restaurant.checkout.sar_format.format_lempiras_in_words",
        "restaurant.checkout.precuenta_format.get_precuenta_context",
        "restaurant.checkout.invoice_share.get_invoice_qr",
        "restaurant.cash.closing_report.get_closing_report",
        "restaurant.cash.cash_count_print.get_cash_count_print",
    ]
}

# Export restaurant configuration without including operational records.
fixtures = [
    {"dt": "Designation", "filters": [["name", "=", "Mesero"]]},
    {
        "dt": "Custom Field",
        "filters": [
            ["name", "in", [
                "Item-restaurant_tab", "Item-restaurant_pos_visible", "Item-restaurant_recipe_enabled",
                "Item-restaurant_options_enabled", "Item-restaurant_color",
                "Item-restaurant_configuration",
                "Item Group-restaurant_color",
                "Product Bundle-restaurant_managed",
                "Product Bundle Item-restaurant_input_uom",
                "Product Bundle Item-restaurant_input_factor",
                "Employee-restaurant_pos_section",
                "Employee-restaurant_pos_pin",
                "POS Profile-branch",
                "POS Profile-restaurant_tip_account",
                "POS Profile-restaurant_operation_section",
                "POS Profile-restaurant_default_preset",
                "POS Profile-restaurant_auto_validate_orders",
                "POS Profile-restaurant_share_open_orders",
                "POS Profile-restaurant_operation_column",
                "POS Profile-restaurant_tips_enabled",
                "POS Profile-restaurant_enable_self_order",
                "POS Profile-restaurant_self_order_channels",
                "POS Profile-restaurant_interface_section",
                "POS Profile-restaurant_show_category_images",
                "POS Profile-restaurant_group_by_category",
                "POS Profile-restaurant_interface_column",
                "POS Profile-restaurant_allow_category_search",
                "POS Profile-restaurant_large_scrollbars",
                "POS Profile-restaurant_pricing_section",
                "POS Profile-restaurant_price_display_mode",
                "POS Profile-restaurant_allow_line_discount",
                "POS Profile-restaurant_allow_global_discount",
                "POS Profile-restaurant_pricing_column",
                "POS Profile-restaurant_enable_promotions_coupons",
                "POS Profile-restaurant_enable_gift_cards",
                "POS Profile-restaurant_enable_loyalty_program",
                "POS Profile-restaurant_receipts_section",
                "POS Profile-restaurant_precuenta_format",
                "POS Profile-restaurant_allow_whatsapp_invoice",
                "POS Profile-restaurant_allow_email_invoice",
                "POS Profile-restaurant_receipts_column",
                "POS Profile-restaurant_enable_self_invoicing",
                "POS Profile-restaurant_idle_section",
                "POS Profile-restaurant_idle_wallpaper_enabled",
                "POS Profile-restaurant_idle_wallpaper_minutes",
                "POS Profile-restaurant_idle_wallpaper_show_clock",
                "POS Profile-restaurant_idle_column",
                "POS Profile-restaurant_idle_wallpaper_background",
                "POS Profile-restaurant_idle_wallpaper_logo",
                "POS Profile-restaurant_display_section",
                "POS Profile-restaurant_display_show_menu",
                "POS Profile-restaurant_display_seconds",
                "POS Profile-restaurant_display_column",
                "POS Profile-restaurant_display_image_1",
                "POS Profile-restaurant_display_image_2",
                "POS Profile-restaurant_display_image_3",
                "Sales Invoice-restaurant_section",
                "Sales Invoice-restaurant_order",
                "Sales Invoice-restaurant_order_number",
                "Sales Invoice-restaurant_table_label",
                "Sales Invoice-restaurant_service_type",
                "Sales Invoice-restaurant_waiter_name",
            ]],
        ],
    },
    {"dt": "Custom HTML Block", "filters": [["name", "=", "Restaurant Dashboard"]]},
]

# Preserve links to the welcome page used before the app rename.
website_redirects = [
    {"source": "/leaf-restaurant-welcome", "target": "/restaurant-welcome"},
    {"source": r"/leaf-restaurant-welcome\.html", "target": "/restaurant-welcome"},
]

# Populate SEO, Open Graph, and default favicon through Frappe's native website context hook.
update_website_context = "restaurant.website_seo.apply_website_context"

# Enable PWA manifest metadata and static-shell Service Worker on Frappe web pages (/login, /privacidad).
web_include_js = [
    "/assets/restaurant/js/restaurant_pwa.js?v=4",
]

# Install operational roles before schema sync and minimal link permissions after it.
before_migrate = "restaurant.setup.ensure_restaurant_roles"
after_migrate = "restaurant.setup.ensure_link_permissions"
after_install = "restaurant.setup.ensure_link_permissions"

# Extend the native Item form without replacing selling or stock controllers.
doctype_js = {"Item": "public/js/item_restaurant.js", "POS Profile": "public/js/pos_profile_restaurant.js"}
doctype_list_js = {"Item": "public/js/item_restaurant_list.js"}
permission_query_conditions = {
    "Employee": "restaurant.pos_auth.waiter_employee_query",
}

has_permission = {
    "Employee": "restaurant.pos_auth.waiter_employee_permission",
}

doc_events = {
    "Employee": {
        "before_validate": "restaurant.pos_auth.validate_waiter_employee",
    },
    "Item": {
        "validate": "restaurant.catalog.item_configuration.validate_item",
        "on_update": "restaurant.catalog.item_configuration.sync_recipe_bundle_status",
    },
    "POS Profile": {
        "validate": [
            "restaurant.pos_settings.config.validate_profile_editor",
            "restaurant.pos_settings.config.validate_profile_images",
            "restaurant.cash.payment_methods.fill_profile_cash_mode",
            "restaurant.checkout.accounts.validate_pos_profile_tip_account",
            "restaurant.pos_context.validate_pos_profile_branch",
        ],
        "on_trash": "restaurant.pos_settings.config.prevent_supervisor_profile_deletion",
    },
    "Product Bundle": {
        "validate": "restaurant.catalog.item_configuration.validate_managed_bundle",
        "on_trash": "restaurant.catalog.item_configuration.prevent_managed_recipe_deletion",
    },
    "Restaurant Order": {
        "after_insert": "restaurant.kitchen.kds.publish_kds_realtime_update",
        "on_update": "restaurant.kitchen.kds.publish_kds_realtime_update",
        "on_trash": "restaurant.kitchen.kds.publish_kds_realtime_update",
    },
    "Restaurant Cash Count": {
        "on_submit": "restaurant.integrations.notifications.on_cash_count_submit",
    },
    "POS Closing Shift": {
        "on_submit": "restaurant.integrations.notifications.on_closing_shift_submit",
    },
    "Sales Invoice": {
        "on_cancel": "restaurant.checkout.invoice_events.reopen_order_after_invoice_cancel",
        "validate": [
            "restaurant.pos.validate_restaurant_invoice_stock",
        ],
    },
}

# Retry pending external Telegram alerts without blocking primary transactions.
scheduler_events = {
    "hourly": [
        "restaurant.integrations.notifications.retry_pending_notifications",
        "restaurant.integrations.notifications.email_error_summary",
    ],
}
