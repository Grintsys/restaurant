"""Idempotent seed data for running the Playwright end-to-end suite on a disposable test site."""

import json
import os

import frappe
from frappe import _
from frappe.utils import cint, flt
from frappe.utils.password import update_password

from restaurant.setup import ensure_link_permissions
from restaurant.tests.fixtures import (
    QA_CASH_MOP,
    QA_CUSTOMER,
    _ensure_bank_mode,
    _ensure_cash_mode,
    _ensure_customer,
    _ensure_stages,
    _leaf,
    ensure_cai_for_prefix,
    ensure_item_tax,
    get_test_sales_tax_template,
    get_test_tax_account,
    get_test_tip_account,
)

FORBIDDEN_SITES = frozenset({"development", "production", "prod", "erp", "site1.local"})
DEFAULT_COMPANY_NAME = "Empresa Demostrativa"
DEFAULT_COMPANY_SUFFIX = "ED"
DEFAULT_POS_PROFILE = "POS 01 HNL"
PRIMARY_SAR_PREFIX = "000-001-01-.########"
FALLBACK_SAR_PREFIX = "000-098-01-.########"
SEED_AREA_NAME = "Salón Principal E2E"

DEFAULT_ORDER_PRESETS = (
    ("Comer en el local", "#cce3fd", "#3b82f6", 1, 0, 0),
    ("Para llevar", "#fef0a6", "#eab308", 0, 0, 1),
    ("Entrega", "#fcd5b5", "#f97316", 0, 1, 1),
)


def seed():
    """Populate a test site with the baseline masters and users required by the 25 Playwright tests."""
    _assert_safe_test_site()
    password = _read_password()

    company_name = os.environ.get("E2E_COMPANY_NAME", DEFAULT_COMPANY_NAME).strip() or DEFAULT_COMPANY_NAME
    company_suffix = os.environ.get("E2E_COMPANY_SUFFIX", DEFAULT_COMPANY_SUFFIX).strip() or DEFAULT_COMPANY_SUFFIX
    branch_name = os.environ.get("E2E_BRANCH", "DEMO-REST Sucursal Centro").strip()
    item_group = os.environ.get("E2E_ITEM_GROUP", "BISTRO").strip()
    price_list = os.environ.get("E2E_PRICE_LIST", "Venta estándar").strip()
    item_primary = os.environ.get("E2E_ITEM", "BALEADA").strip()
    item_secondary = os.environ.get("E2E_ITEM_2", "Cerveza Imperial 355 ml").strip()
    ingredients = [
        code.strip()
        for code in os.environ.get("E2E_INGREDIENTS", "TAJA-001,CJ-001").split(",")
        if code.strip()
    ]

    original_user = frappe.session.user
    frappe.set_user("Administrator")
    try:
        ensure_link_permissions()
        uom = _ensure_currency_and_stock_defaults()
        company, abbr = _ensure_hnl_company(company_name, company_suffix)
        tax_templates = _ensure_tax_templates(company, abbr)
        _ensure_selling_price_list(price_list)
        seeded_items = _ensure_branch_and_catalog(
            abbr=abbr,
            uom=uom,
            branch_name=branch_name,
            item_group=item_group,
            price_list=price_list,
            item_primary=item_primary,
            item_secondary=item_secondary,
            ingredients=ingredients,
        )
        pos_profile, sar_prefix = _ensure_pos_profile_and_cai(company, price_list, branch_name)
        area_name, free_tables = _ensure_floor_and_settings(branch_name)
        users = _ensure_e2e_users(company, password)
        frappe.db.commit()
        frappe.clear_cache()
    finally:
        frappe.set_user(original_user)

    summary = {
        "site": frappe.local.site,
        "company": company,
        "company_suffix": abbr,
        "price_list": price_list,
        "pos_profile": pos_profile,
        "sar_prefix": sar_prefix,
        "tax_templates": tax_templates,
        "branch": branch_name,
        "item_group": item_group,
        "items": seeded_items,
        "area": area_name,
        "free_tables": free_tables,
        "users": users,
    }
    print(json.dumps(summary, ensure_ascii=False))
    return summary


def _assert_safe_test_site():
    site = (getattr(frappe.local, "site", None) or "").strip()
    site_lower = site.lower()
    if (
        not site
        or site_lower in FORBIDDEN_SITES
        or site_lower.endswith(".grintsys.cloud")
        or not cint(frappe.conf.get("allow_tests"))
    ):
        frappe.throw(
            _("El guion semilla de E2E solo puede ejecutarse en un sitio temporal de pruebas con allow_tests activo."),
            frappe.PermissionError,
        )


def _read_password():
    password = os.environ.get("E2E_PASSWORD", "").strip()
    if len(password) < 12:
        frappe.throw(
            _("Debes definir una contraseña temporal de al menos 12 caracteres en la variable E2E_PASSWORD."),
            frappe.ValidationError,
        )
    return password


def _ensure_currency_and_stock_defaults():
    if not frappe.db.exists("Currency", "HNL"):
        frappe.get_doc({
            "doctype": "Currency",
            "currency_name": "HNL",
            "symbol": "L",
            "fraction": "Centavo",
            "fraction_units": 100,
            "smallest_currency_fraction_value": 0.01,
            "number_format": "#,###.##",
            "enabled": 1,
        }).insert(ignore_permissions=True)
    elif not cint(frappe.db.get_value("Currency", "HNL", "enabled")):
        frappe.db.set_value("Currency", "HNL", "enabled", 1)

    for uom_name in ("Nos.", "Nos"):
        if not frappe.db.exists("UOM", uom_name):
            frappe.get_doc({
                "doctype": "UOM",
                "uom_name": uom_name,
                "enabled": 1,
            }).insert(ignore_permissions=True)
        elif not cint(frappe.db.get_value("UOM", uom_name, "enabled")):
            frappe.db.set_value("UOM", uom_name, "enabled", 1)

    stock_settings = frappe.get_single("Stock Settings")
    stock_settings.item_naming_by = "Item Code"
    if not stock_settings.stock_uom or not frappe.db.exists("UOM", stock_settings.stock_uom):
        stock_settings.stock_uom = "Nos."
    if stock_settings.meta.has_field("enable_restaurant_profile"):
        stock_settings.enable_restaurant_profile = 1
    stock_settings.save(ignore_permissions=True)
    frappe.db.set_default("stock_uom", stock_settings.stock_uom)

    if not frappe.db.exists("Designation", "Mesero"):
        frappe.get_doc({"doctype": "Designation", "designation_name": "Mesero"}).insert(ignore_permissions=True)

    return "Nos."


def _ensure_hnl_company(company_name, company_suffix):
    existing_by_name = frappe.db.get_value(
        "Company", company_name, ["name", "abbr", "default_currency"], as_dict=True
    )
    if existing_by_name:
        company = existing_by_name.name
        abbr = existing_by_name.abbr
    else:
        existing_by_abbr = frappe.db.get_value(
            "Company",
            {"abbr": company_suffix, "default_currency": "HNL"},
            ["name", "abbr"],
            as_dict=True,
        )
        if existing_by_abbr:
            company = existing_by_abbr.name
            abbr = existing_by_abbr.abbr
        else:
            country = "Honduras" if frappe.db.exists("Country", "Honduras") else "United States"
            doc = frappe.get_doc({
                "doctype": "Company",
                "company_name": company_name,
                "abbr": company_suffix,
                "default_currency": "HNL",
                "country": country,
            }).insert(ignore_permissions=True)
            company = doc.name
            abbr = doc.abbr

    frappe.db.set_single_value("Global Defaults", "default_company", company)
    frappe.db.set_single_value("Global Defaults", "default_currency", "HNL")
    frappe.db.set_default("company", company)
    frappe.db.set_default("currency", "HNL")
    return company, abbr


def _ensure_tax_templates(company, abbr):
    try:
        from erpnext.accounts.doctype.tax_category.tax_category import setup_standard_sales_tax_templates

        setup_standard_sales_tax_templates(company)
    except ImportError:
        pass

    expected = (("ISV15%", 15.0), ("ISV18%", 18.0), ("EXENTO", 0.0))
    resolved = []
    for title, rate in expected:
        target_name = f"{title} - {abbr}"
        existing = frappe.db.get_value("Item Tax Template", {"company": company, "title": title}, "name")
        if not existing and frappe.db.exists("Item Tax Template", target_name):
            existing = target_name

        if not existing:
            tax_account = get_test_tax_account(company, 15 if rate == 0 else int(rate))
            doc = frappe.get_doc({
                "doctype": "Item Tax Template",
                "title": title,
                "company": company,
                "buying": 1,
                "selling": 1,
                "disabled": 0,
                "taxes": [{"tax_type": tax_account, "tax_rate": flt(rate)}],
            }).insert(ignore_permissions=True)
            existing = doc.name
        else:
            frappe.db.set_value("Item Tax Template", existing, {"selling": 1, "disabled": 0})
        resolved.append(existing)

    default_sales_tax = frappe.db.get_value(
        "Sales Taxes and Charges Template",
        {"company": company, "disabled": 0, "is_default": 1},
        "name",
    )
    if not default_sales_tax:
        tpl_name = get_test_sales_tax_template(company, included_in_print_rate=1, include_18=True)
        frappe.db.set_value("Sales Taxes and Charges Template", tpl_name, {"is_default": 1, "disabled": 0})

    return resolved


def _ensure_selling_price_list(price_list_name):
    if not frappe.db.exists("Price List", price_list_name):
        frappe.get_doc({
            "doctype": "Price List",
            "price_list_name": price_list_name,
            "currency": "HNL",
            "selling": 1,
            "buying": 0,
            "enabled": 1,
        }).insert(ignore_permissions=True)
    else:
        frappe.db.set_value(
            "Price List",
            price_list_name,
            {"currency": "HNL", "selling": 1, "enabled": 1},
        )

    frappe.db.set_single_value("Selling Settings", "selling_price_list", price_list_name)
    frappe.db.set_default("selling_price_list", price_list_name)


def _ensure_pos_profile_and_cai(company, price_list_name, branch_name):
    _ensure_customer()
    customer = frappe.db.get_value("Customer", {"customer_name": QA_CUSTOMER, "disabled": 0}, "name")
    if not customer:
        customer = frappe.db.get_value("Customer", {"disabled": 0}, "name")

    _ensure_cash_mode(company)
    _ensure_bank_mode(company)

    other_using_primary = frappe.db.get_value(
        "POS Profile",
        {"prefix": PRIMARY_SAR_PREFIX, "company": ["!=", company]},
        "name",
    )
    sar_prefix = FALLBACK_SAR_PREFIX if other_using_primary else PRIMARY_SAR_PREFIX

    existing_profile = frappe.db.get_value(
        "POS Profile",
        {"company": company, "disabled": 0},
        "name",
        order_by="creation asc",
    )
    tip_account = get_test_tip_account(company)
    warehouse = _leaf("Warehouse", company=company)
    company_defaults = frappe.get_cached_value(
        "Company", company, ["write_off_account", "cost_center"], as_dict=True
    )

    if not existing_profile:
        profile = frappe.get_doc({
            "doctype": "POS Profile",
            "name": DEFAULT_POS_PROFILE,
            "company": company,
            "branch": branch_name,
            "currency": "HNL",
            "warehouse": warehouse,
            "customer": customer,
            "selling_price_list": price_list_name,
            "select_doc_for_series": "Sales Invoice",
            "prefix": sar_prefix,
            "write_off_account": company_defaults.write_off_account,
            "write_off_cost_center": company_defaults.cost_center,
            "cost_center": company_defaults.cost_center,
            "write_off_limit": 1,
            "disable_rounded_total": 1,
            "payments": [{"mode_of_payment": QA_CASH_MOP, "default": 1}],
            "restaurant_tip_account": tip_account,
        })
        profile.insert(ignore_permissions=True, set_name=DEFAULT_POS_PROFILE)
        profile_name = profile.name
    else:
        profile = frappe.get_doc("POS Profile", existing_profile)
        changed = False
        if not profile.branch:
            profile.branch = branch_name
            changed = True
        if profile.selling_price_list != price_list_name:
            profile.selling_price_list = price_list_name
            changed = True
        if not profile.prefix:
            profile.prefix = sar_prefix
            changed = True
        else:
            sar_prefix = profile.prefix
        if not profile.warehouse and warehouse:
            profile.warehouse = warehouse
            changed = True
        if not profile.customer and customer:
            profile.customer = customer
            changed = True
        if not getattr(profile, "restaurant_tip_account", None) and tip_account:
            profile.restaurant_tip_account = tip_account
            changed = True
        if not any(row.mode_of_payment == QA_CASH_MOP for row in profile.payments):
            profile.append("payments", {"mode_of_payment": QA_CASH_MOP, "default": 1})
            changed = True
        if changed:
            profile.save(ignore_permissions=True)
        profile_name = profile.name

    ensure_cai_for_prefix(sar_prefix, label="CAI-E2E-POS-01-HNL")
    return profile_name, sar_prefix


def _ensure_branch_and_catalog(
    *,
    abbr,
    uom,
    branch_name,
    item_group,
    price_list,
    item_primary,
    item_secondary,
    ingredients,
):
    if not frappe.db.exists("Branch", branch_name):
        frappe.get_doc({"doctype": "Branch", "branch": branch_name}).insert(ignore_permissions=True)

    root_group = frappe.db.get_value(
        "Item Group", {"is_group": 1, "parent_item_group": ["is", "not set"]}, "name"
    )
    if not frappe.db.exists("Item Group", item_group):
        frappe.get_doc({
            "doctype": "Item Group",
            "item_group_name": item_group,
            "parent_item_group": root_group,
            "is_group": 0,
        }).insert(ignore_permissions=True)

    seeded = []
    seeded.append(
        _ensure_pos_sale_item(
            preferred_code="E2E-BALEADA",
            item_name=item_primary,
            item_group=item_group,
            uom=uom,
            tax_template=f"ISV15% - {abbr}",
            tax_rate=15,
            price_list=price_list,
            rate=50.0,
        )
    )
    seeded.append(
        _ensure_pos_sale_item(
            preferred_code="E2E-CERVEZA-IMPERIAL",
            item_name=item_secondary,
            item_group=item_group,
            uom=uom,
            tax_template=f"ISV18% - {abbr}",
            tax_rate=18,
            price_list=price_list,
            rate=45.0,
        )
    )

    for code in ingredients:
        seeded.append(_ensure_stock_ingredient(code, item_group=item_group, uom=uom))

    # Keep any pre-existing sales items on a shared test site valid across all companies.
    for existing_sale_item in frappe.get_all(
        "Item",
        filters={"disabled": 0, "is_sales_item": 1},
        pluck="name",
    ):
        ensure_item_tax(existing_sale_item, rate=15)

    return seeded


def _ensure_pos_sale_item(*, preferred_code, item_name, item_group, uom, tax_template, tax_rate, price_list, rate):
    existing_code = frappe.db.get_value(
        "Item",
        {"item_name": item_name, "disabled": 0, "is_sales_item": 1},
        "name",
    )
    if not existing_code and frappe.db.exists("Item", preferred_code):
        existing_code = preferred_code

    if not existing_code:
        item = frappe.get_doc({
            "doctype": "Item",
            "item_code": preferred_code,
            "item_name": item_name,
            "item_group": item_group,
            "stock_uom": uom,
            "is_stock_item": 0,
            "is_sales_item": 1,
            "is_purchase_item": 0,
            "disabled": 0,
            "restaurant_pos_visible": 1,
            "restaurant_options_enabled": 0,
            "restaurant_recipe_enabled": 0,
            "standard_rate": 0,
            "taxes": [{"item_tax_template": tax_template}],
        }).insert(ignore_permissions=True)
        item_code = item.name
    else:
        item = frappe.get_doc("Item", existing_code)
        changed = False
        for fieldname, expected in (
            ("item_name", item_name),
            ("disabled", 0),
            ("is_sales_item", 1),
            ("restaurant_pos_visible", 1),
            ("restaurant_options_enabled", 0),
        ):
            if item.get(fieldname) != expected:
                item.set(fieldname, expected)
                changed = True
        if not any(row.item_tax_template == tax_template for row in item.taxes):
            item.append("taxes", {"item_tax_template": tax_template})
            changed = True
        if changed:
            item.save(ignore_permissions=True)
        item_code = item.name

    ensure_item_tax(item_code, rate=tax_rate)

    existing_price = frappe.db.get_value(
        "Item Price",
        {"item_code": item_code, "price_list": price_list, "selling": 1},
        "name",
    )
    if not existing_price:
        frappe.get_doc({
            "doctype": "Item Price",
            "item_code": item_code,
            "price_list": price_list,
            "uom": item.stock_uom,
            "currency": "HNL",
            "selling": 1,
            "buying": 0,
            "price_list_rate": flt(rate),
        }).insert(ignore_permissions=True)
    elif flt(frappe.db.get_value("Item Price", existing_price, "price_list_rate")) <= 0:
        frappe.db.set_value("Item Price", existing_price, "price_list_rate", flt(rate))

    return item_code


def _ensure_stock_ingredient(item_code, *, item_group, uom):
    if not frappe.db.exists("Item", item_code):
        frappe.get_doc({
            "doctype": "Item",
            "item_code": item_code,
            "item_name": f"Ingrediente {item_code}",
            "item_group": item_group,
            "stock_uom": uom,
            "is_stock_item": 1,
            "is_sales_item": 0,
            "is_purchase_item": 1,
            "disabled": 0,
            "restaurant_pos_visible": 0,
        }).insert(ignore_permissions=True)
    else:
        frappe.db.set_value(
            "Item",
            item_code,
            {"is_stock_item": 1, "disabled": 0, "has_variants": 0, "is_fixed_asset": 0},
        )
    return item_code


def _ensure_floor_and_settings(branch_name):
    _ensure_stages()

    if not frappe.db.count("Restaurant Order Preset", {"enabled": 1}):
        for name, bg, border, is_def, req_cust, sched in DEFAULT_ORDER_PRESETS:
            if frappe.db.exists("Restaurant Order Preset", {"preset_name": name}):
                continue
            frappe.get_doc({
                "doctype": "Restaurant Order Preset",
                "preset_name": name,
                "color_bg": bg,
                "color_border": border,
                "is_default": is_def,
                "enabled": 1,
                "require_customer": req_cust,
                "enable_scheduling": sched,
                "slot_interval_minutes": 20,
                "schedule_start_time": "12:00",
                "schedule_end_time": "22:00",
            }).insert(ignore_permissions=True)

    area_name = frappe.db.get_value("Restaurant Area", {"area_name": SEED_AREA_NAME}, "name")
    if not area_name:
        area_doc = frappe.get_doc({
            "doctype": "Restaurant Area",
            "area_name": SEED_AREA_NAME,
            "branch": branch_name,
            "display_order": 1,
            "capacity": 24,
            "status": "Activa",
            "icon": "Salón",
            "allow_open_accounts": 1,
            "color": "#3B78FF",
        }).insert(ignore_permissions=True)
        area_name = area_doc.name
    else:
        frappe.db.set_value(
            "Restaurant Area",
            area_name,
            {"status": "Activa", "branch": branch_name, "allow_open_accounts": 1},
        )

    existing_tables = frappe.get_all(
        "Restaurant Table",
        filters={"restaurant_area": area_name},
        fields=["name", "table_number", "status"],
        order_by="creation asc",
    )
    by_number = {str(row.table_number): row for row in existing_tables}
    for number in ("1", "2", "3"):
        if number not in by_number:
            doc = frappe.get_doc({
                "doctype": "Restaurant Table",
                "restaurant_area": area_name,
                "table_number": number,
                "seats": 4,
                "shape": "Cuadrada",
                "status": "Disponible",
                "display_order": int(number),
            }).insert(ignore_permissions=True)
            by_number[number] = frappe._dict(name=doc.name, table_number=number, status="Disponible")

    free_tables = []
    for row in by_number.values():
        open_order = frappe.db.exists(
            "Restaurant Order",
            {"restaurant_table": row.name, "status": "En curso"},
        )
        if not open_order and row.status != "Disponible":
            frappe.db.set_value("Restaurant Table", row.name, "status", "Disponible")
            row.status = "Disponible"
        if row.status == "Disponible" and not open_order:
            free_tables.append(row.name)

    return area_name, len(free_tables)


def _ensure_e2e_users(company, password):
    specs = (
        {
            "email": os.environ.get("E2E_CASHIER_USER", "cajero.prueba@leaf.local").strip(),
            "first_name": "Cajero",
            "last_name": "Prueba",
            "roles": ("Desk User", "Restaurant Cashier", "Restaurant User"),
            "has_employee": True,
            "designation": None,
            "employee_permission_scope": None,
        },
        {
            "email": os.environ.get("E2E_WAITER_USER", "mesero.prueba@leaf.local").strip(),
            "first_name": "Mesero",
            "last_name": "Prueba",
            "roles": ("Desk User", "Restaurant User"),
            "has_employee": True,
            "designation": "Mesero",
            "employee_permission_scope": "all",
        },
        {
            "email": os.environ.get("E2E_ADMIN_USER", "supervisor.prueba@leaf.local").strip(),
            "first_name": "Supervisor",
            "last_name": "Prueba",
            "roles": ("Desk User", "Restaurant Manager", "Restaurant User"),
            "has_employee": True,
            "designation": None,
            "employee_permission_scope": "Employee",
        },
        {
            "email": os.environ.get("E2E_CATALOG_USER", "admin.catalogo@leaf.local").strip(),
            "first_name": "Admin",
            "last_name": "Catalogo",
            "roles": (
                "Accounts Manager",
                "Accounts User",
                "Desk User",
                "Item Manager",
                "Sales Master Manager",
                "Stock Manager",
            ),
            "has_employee": False,
            "designation": None,
            "employee_permission_scope": None,
        },
    )

    gender = frappe.db.get_value("Gender", {}, "name")
    if not gender:
        gender = frappe.get_doc({"doctype": "Gender", "gender": "Other"}).insert(ignore_permissions=True).name

    configured = []
    for spec in specs:
        email = spec["email"]
        user = _upsert_user(email, spec["first_name"], spec["last_name"], spec["roles"])
        update_password(user.name, password)

        employee_name = None
        if spec["has_employee"]:
            employee_name = _ensure_employee(
                user_email=user.name,
                first_name=spec["first_name"],
                last_name=spec["last_name"],
                company=company,
                gender=gender,
                designation=spec["designation"],
            )

        for perm_name in frappe.get_all("User Permission", filters={"user": user.name}, pluck="name"):
            frappe.delete_doc("User Permission", perm_name, ignore_permissions=True, force=True)

        if spec["has_employee"]:
            _insert_user_permission(user.name, "Company", company, applicable_for=None)
            if spec["employee_permission_scope"] == "all":
                _insert_user_permission(user.name, "Employee", employee_name, applicable_for=None)
            elif spec["employee_permission_scope"]:
                _insert_user_permission(
                    user.name,
                    "Employee",
                    employee_name,
                    applicable_for=spec["employee_permission_scope"],
                )

        frappe.clear_cache(user=user.name)
        configured.append({"user": user.name, "employee": employee_name})

    return configured


def _upsert_user(email, first_name, last_name, roles):
    if not frappe.db.exists("User", email):
        user = frappe.get_doc({
            "doctype": "User",
            "email": email,
            "first_name": first_name,
            "last_name": last_name,
            "enabled": 1,
            "user_type": "System User",
            "language": "es",
            "send_welcome_email": 0,
            "roles": [{"role": role} for role in roles],
        })
        user.flags.no_welcome_mail = True
        user.insert(ignore_permissions=True)
        return user

    user = frappe.get_doc("User", email)
    user.enabled = 1
    user.user_type = "System User"
    user.language = "es"
    user.set("roles", [{"role": role} for role in roles])
    user.flags.no_welcome_mail = True
    user.save(ignore_permissions=True)
    return user


def _ensure_employee(*, user_email, first_name, last_name, company, gender, designation):
    existing = frappe.db.get_value("Employee", {"user_id": user_email}, "name")
    if existing:
        updates = {"company": company, "status": "Active", "create_user_permission": 0}
        if designation:
            updates["designation"] = designation
        frappe.db.set_value("Employee", existing, updates)
        return existing

    payload = {
        "doctype": "Employee",
        "first_name": first_name,
        "last_name": last_name,
        "company": company,
        "gender": gender,
        "date_of_birth": "1995-01-01",
        "date_of_joining": "2024-01-01",
        "status": "Active",
        "user_id": user_email,
        "create_user_permission": 0,
    }
    if designation:
        payload["designation"] = designation
    return frappe.get_doc(payload).insert(ignore_permissions=True).name


def _insert_user_permission(user_email, allow, for_value, *, applicable_for=None):
    filters = {
        "user": user_email,
        "allow": allow,
        "for_value": for_value,
        "apply_to_all_doctypes": 0 if applicable_for else 1,
    }
    if applicable_for:
        filters["applicable_for"] = applicable_for
    if frappe.db.exists("User Permission", filters):
        return
    payload = {"doctype": "User Permission", **filters}
    frappe.get_doc(payload).insert(ignore_permissions=True)
