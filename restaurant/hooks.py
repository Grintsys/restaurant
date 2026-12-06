app_name = "restaurant"
app_title = "Restaurante"
app_publisher = "Grintsys"
app_description = "Restaurant management module for LEAF ERP"
app_email = "juanm.padilla13@hotmail.com"
app_license = "MIT"

# Register scoped colors independently from the icon sprite cache.
app_include_css = ["/assets/restaurant/css/restaurant_theme.css?v=20261202.1"]
app_include_js = [
    "/assets/restaurant/js/restaurant_icons.js",
    "/assets/restaurant/js/restaurant_theme.js?v=20261203.3",
    "/assets/restaurant/js/restaurant_report_view.js?v=20261202.2",
]

# Includes in <head>
# ------------------

# include js, css files in header of desk.html
# app_include_css = "/assets/restaurant/css/restaurant.css"
# app_include_js = "/assets/restaurant/js/restaurant.js"

# include js, css files in header of web template
# web_include_css = "/assets/restaurant/css/restaurant.css"
# web_include_js = "/assets/restaurant/js/restaurant.js"

# include custom scss in every website theme (without file extension ".scss")
# website_theme_scss = "restaurant/public/scss/website"

# include js, css files in header of web form
# webform_include_js = {"doctype": "public/js/doctype.js"}
# webform_include_css = {"doctype": "public/css/doctype.css"}

# include js in page
# page_js = {"page" : "public/js/file.js"}

# include js in doctype views
# doctype_js = {"doctype" : "public/js/doctype.js"}
# doctype_list_js = {"doctype" : "public/js/doctype_list.js"}
# doctype_tree_js = {"doctype" : "public/js/doctype_tree.js"}
# doctype_calendar_js = {"doctype" : "public/js/doctype_calendar.js"}

# Home Pages
# ----------

# application home page (will override Website Settings)
# home_page = "login"

# website user home page (by Role)
# role_home_page = {
# 	"Role": "home_page"
# }

# Generators
# ----------

# automatically create page for each record of this doctype
# website_generators = ["Web Page"]

# Jinja
# ----------

# Expose Honduras SAR ticket helpers to Jinja print formats and templates
jinja = {
    "methods": [
        "restaurant.sar_format.get_sar_ticket_context",
        "restaurant.sar_format.format_lempiras_in_words",
    ]
}

# Installation
# ------------

# before_install = "restaurant.install.before_install"
# after_install = "restaurant.install.after_install"

# Uninstallation
# ------------

# before_uninstall = "restaurant.uninstall.before_uninstall"
# after_uninstall = "restaurant.uninstall.after_uninstall"

# Integration Setup
# ------------------
# To set up dependencies/integrations with other apps
# Name of the app being installed is passed as an argument

# before_app_install = "restaurant.utils.before_app_install"
# after_app_install = "restaurant.utils.after_app_install"

# Integration Cleanup
# -------------------
# To clean up dependencies/integrations with other apps
# Name of the app being uninstalled is passed as an argument

# before_app_uninstall = "restaurant.utils.before_app_uninstall"
# after_app_uninstall = "restaurant.utils.after_app_uninstall"

# Desk Notifications
# ------------------
# See frappe.core.notifications.get_notification_config

# notification_config = "restaurant.notifications.get_notification_config"

# Permissions
# -----------
# Permissions evaluated in scripted ways

# permission_query_conditions = {
# 	"Event": "frappe.desk.doctype.event.event.get_permission_query_conditions",
# }
#
# has_permission = {
# 	"Event": "frappe.desk.doctype.event.event.has_permission",
# }

# DocType Class
# ---------------
# Override standard doctype classes

# override_doctype_class = {
# 	"ToDo": "custom_app.overrides.CustomToDo"
# }

# Document Events
# ---------------
# Hook on document methods and events

# doc_events = {
# 	"*": {
# 		"on_update": "method",
# 		"on_cancel": "method",
# 		"on_trash": "method"
# 	}
# }

# Scheduled Tasks
# ---------------

# scheduler_events = {
# 	"all": [
# 		"restaurant.tasks.all"
# 	],
# 	"daily": [
# 		"restaurant.tasks.daily"
# 	],
# 	"hourly": [
# 		"restaurant.tasks.hourly"
# 	],
# 	"weekly": [
# 		"restaurant.tasks.weekly"
# 	],
# 	"monthly": [
# 		"restaurant.tasks.monthly"
# 	],
# }

# Testing
# -------

# before_tests = "restaurant.install.before_tests"

# Overriding Methods
# ------------------------------
#
# override_whitelisted_methods = {
# 	"frappe.desk.doctype.event.event.get_events": "restaurant.event.get_events"
# }
#
# each overriding function accepts a `data` argument;
# generated from the base implementation of the doctype dashboard,
# along with any modifications made in other Frappe apps
# override_doctype_dashboards = {
# 	"Task": "restaurant.task.get_dashboard_data"
# }

# exempt linked doctypes from being automatically cancelled
#
# auto_cancel_exempted_doctypes = ["Auto Repeat"]

# Ignore links to specified DocTypes when deleting documents
# -----------------------------------------------------------

# ignore_links_on_delete = ["Communication", "ToDo"]

# Request Events
# ----------------
# before_request = ["restaurant.utils.before_request"]
# after_request = ["restaurant.utils.after_request"]

# Job Events
# ----------
# before_job = ["restaurant.utils.before_job"]
# after_job = ["restaurant.utils.after_job"]

# User Data Protection
# --------------------

# user_data_fields = [
# 	{
# 		"doctype": "{doctype_1}",
# 		"filter_by": "{filter_by}",
# 		"redact_fields": ["{field_1}", "{field_2}"],
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_2}",
# 		"filter_by": "{filter_by}",
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_3}",
# 		"strict": False,
# 	},
# 	{
# 		"doctype": "{doctype_4}"
# 	}
# ]

# Authentication and authorization
# --------------------------------

# auth_hooks = [
# 	"restaurant.auth.validate"
# ]

# Export restaurant configuration without including operational records.
fixtures = [
    {"dt": "Designation", "filters": [["name", "=", "Mesero"]]},
    {
        "dt": "Custom Field",
        "filters": [
            ["name", "in", [
                "Item-restaurant_tab", "Item-restaurant_recipe_enabled",
                "Item-restaurant_options_enabled", "Item-restaurant_color",
                "Item-restaurant_configuration",
                "Item Group-restaurant_color",
                "Product Bundle-restaurant_managed",
                "Product Bundle Item-restaurant_input_uom",
                "Product Bundle Item-restaurant_input_factor",
                "Employee-restaurant_pos_section",
                "Employee-restaurant_pos_pin",
                "POS Profile-branch",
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

# Install operational roles before schema sync and minimal link permissions after it.
before_migrate = "restaurant.setup.ensure_restaurant_roles"
after_migrate = "restaurant.setup.ensure_link_permissions"
after_install = "restaurant.setup.ensure_link_permissions"
extend_bootinfo = "restaurant.setup.sync_restaurant_dashboard_block"

# Extend the native Item form without replacing selling or stock controllers.
doctype_js = {"Item": "public/js/item_restaurant.js"}
doctype_list_js = {"Item": "public/js/item_restaurant_list.js"}
doc_events = {
    "Item": {
        "validate": "restaurant.item_configuration.validate_item",
        "on_update": "restaurant.item_configuration.sync_recipe_bundle_status",
    },
    "Product Bundle": {
        "validate": "restaurant.item_configuration.validate_managed_bundle",
        "on_trash": "restaurant.item_configuration.prevent_managed_recipe_deletion",
    },
    "Restaurant Order": {
        "after_insert": "restaurant.kds.publish_kds_realtime_update",
        "on_update": "restaurant.kds.publish_kds_realtime_update",
        "on_trash": "restaurant.kds.publish_kds_realtime_update",
    },
    "Sales Invoice": {
        "on_cancel": "restaurant.invoice_events.reopen_order_after_invoice_cancel",
        "validate": [
            "restaurant.pos.validate_restaurant_invoice_stock",
        ],
    },
}
