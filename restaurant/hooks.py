app_name = "restaurant"
app_title = "Restaurante"
app_publisher = "Grintsys"
app_description = "Restaurant management module for LEAF ERP"
app_email = "juanm.padilla13@hotmail.com"
app_license = "MIT"

# Register scoped colors independently from the icon sprite cache.
app_include_css = [
    "/assets/restaurant/css/restaurant_theme.css?v=20261202.1",
    "/assets/restaurant/css/restaurant_floor.css?v=20261209.1",
]
app_include_js = [
    "/assets/restaurant/js/restaurant_icons.js",
    "/assets/restaurant/js/restaurant_theme.js?v=20261203.3",
    "/assets/restaurant/js/restaurant_floor.js?v=20261210.1",
    "/assets/restaurant/js/restaurant_list_sidebar.js?v=20261209.4",
    "/assets/restaurant/js/restaurant_report_view.js?v=20261202.2",
]

# Expose Honduras SAR ticket helpers to Jinja print formats and templates
jinja = {
    "methods": [
        "restaurant.checkout.sar_format.get_sar_ticket_context",
        "restaurant.checkout.sar_format.format_lempiras_in_words",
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
    "/assets/restaurant/js/restaurant_pwa.js",
]

# Install operational roles before schema sync and minimal link permissions after it.
before_migrate = "restaurant.setup.ensure_restaurant_roles"
after_migrate = "restaurant.setup.ensure_link_permissions"
after_install = "restaurant.setup.ensure_link_permissions"

# Extend the native Item form without replacing selling or stock controllers.
doctype_js = {"Item": "public/js/item_restaurant.js"}
doctype_list_js = {"Item": "public/js/item_restaurant_list.js"}
doc_events = {
    "Item": {
        "validate": "restaurant.catalog.item_configuration.validate_item",
        "on_update": "restaurant.catalog.item_configuration.sync_recipe_bundle_status",
    },
    "POS Profile": {
        "validate": [
            "restaurant.cash.payment_methods.fill_profile_cash_mode",
            "restaurant.checkout.accounts.validate_pos_profile_tip_account",
        ],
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
    ],
}
