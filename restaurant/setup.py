"""Idempotent installation of restaurant-specific operational roles."""

import frappe


def ensure_restaurant_roles():
    """Create the operational roles without changing existing users or business records."""
    for role_name in ("Restaurant Manager", "Restaurant Cashier", "Restaurant Direct Cashier", "Restaurant User"):
        if not frappe.db.exists("Role", role_name):
            frappe.get_doc({
                "doctype": "Role", "role_name": role_name, "desk_access": 1,
            }).insert()


# Link targets each role may pick in a field without opening the record.
# Supervisors also pick the Currency of cash denominations and, in the Restaurant reports, the Company filter and the UOM column of product sales.
LINK_SELECT_DOCTYPES = {
    "Restaurant Manager": ("Branch", "Company"),
    "Restaurant User": ("Branch", "Employee", "Item Group"),
}


# Supervisors configure their till; validate_profile_editor keeps accounting, taxes and fiscal data out of reach.
EDIT_DOCTYPES = {"Restaurant Manager": ("POS Profile",)}

# Operational masters can be maintained by the supervisor. Shared financial and
# communication settings can be inspected; their administration stays with system roles.
SUPERVISOR_MASTER_PERMISSIONS = {
    "Employee": {"read", "select", "create", "write"},
    "Designation": {"select"},
    "Department": {"select"},
    "Gender": {"select"},
    "Salutation": {"select"},
    "Holiday List": {"select"},
    "Item": {"read", "select", "create", "write", "report"},
    "Item Group": {"read", "select", "create", "write"},
    "Item Price": {"read", "select", "create", "write", "report"},
    "Product Bundle": {"read", "select", "create", "write"},
    "Restaurant Option Group": {"read", "select", "create", "write", "report"},
    "Currency": {"read", "select"},
    "UOM": {"read", "select"},
    "Item Tax Template": {"read", "select"},
    "Warehouse": {"select"},
    "Account": {"select"},
    "Cost Center": {"select"},
    "Brand": {"select"},
    "Manufacturer": {"select"},
    "Item Attribute": {"select"},
    "Country": {"select"},
    "Asset Category": {"select"},
    "Customs Tariff Number": {"select"},
    "Quality Inspection Template": {"select"},
    "Price List": {"read", "select"},
    "Mode of Payment": {"read", "select", "create", "write"},
    "Bank": {"read", "select", "create", "write", "report"},
    "Customer": {"read", "select", "create", "write", "report"},
    "Restaurant Telegram Settings": {"read", "create", "write"},
    "Print Format": {"select"},
    "Campaign": {"select"},
    "Supplier": {"read", "select"},
    "Purchase Order": {"read", "select"},
    "BOM": {"read", "select"},
    "Work Order": {"read", "select"},
}


def ensure_link_permissions():
    """Install this app's select and edit policy, preserving other roles' rules."""
    ensure_restaurant_roles()
    policies = [(LINK_SELECT_DOCTYPES, {"select"}), (EDIT_DOCTYPES, {"select", "read", "write"})]
    targets = [
        (role_name, doctype, granted)
        for doctypes_by_role, granted in policies
        for role_name, doctypes in doctypes_by_role.items()
        for doctype in doctypes
    ]
    install_permission_targets(targets)
    ensure_supervisor_permissions()
    ensure_cashier_permissions()
    ensure_restaurant_operational_permissions()
    ensure_cash_denominations()
    ensure_restaurant_role_profiles()
    ensure_waiter_module_profile()
    from restaurant.website_seo import ensure_website_seo_settings

    ensure_website_seo_settings()


def ensure_supervisor_permissions():
    """Install the supervisor's operational master and consultation permissions."""
    install_permission_targets(
        ("Restaurant Manager", doctype, granted)
        for doctype, granted in SUPERVISOR_MASTER_PERMISSIONS.items()
        if frappe.db.exists("DocType", doctype)
    )


def install_permission_targets(targets):
    from frappe.permissions import add_permission, rights

    for role_name, doctype, granted in targets:
        filters = {
            "parent": doctype, "role": role_name, "permlevel": 0, "if_owner": 0,
        }
        permission_name = frappe.db.get_value("Custom DocPerm", filters, "name")
        if not permission_name:
            permission_name = add_permission(doctype, role_name, ptype="select")
        if permission_name:
            permission = frappe.get_doc("Custom DocPerm", permission_name)
            expected = {right: int(right in granted) for right in rights}
            if any(permission.get(right) != value for right, value in expected.items()):
                # Custom DocPerm has permissive defaults; explicitly zero every other right.
                permission.update(expected)
                permission.save()
            frappe.clear_cache(doctype=doctype)


# Rules left by older versions: waiters never count or close the cash drawer, and only administrators
# manage email, because password reset links leave through those accounts.
REVOKED_CUSTOM_PERMISSIONS = (
    ("Restaurant Cash Count", "Restaurant User"),
    ("Email Account", "Restaurant Manager"),
    ("Email Domain", "Restaurant Manager"),
    ("Connected App", "Restaurant Manager"),
)


def ensure_restaurant_operational_permissions():
    """Keep Custom DocPerm in sync when custom rules exist for KDS and POS operational DocTypes."""
    if not frappe.db.exists("DocType", "Custom DocPerm"):
        return
    for doctype, role_name in REVOKED_CUSTOM_PERMISSIONS:
        if frappe.db.exists("Custom DocPerm", {"parent": doctype, "role": role_name}):
            frappe.db.delete("Custom DocPerm", {"parent": doctype, "role": role_name})
            frappe.clear_cache(doctype=doctype)
    targets = [
        ("Restaurant Preparation Display", "Restaurant User", {"read": 1, "select": 1}),
        ("Restaurant Preparation Display", "Restaurant Cashier", {"read": 1, "select": 1}),
        ("Restaurant Preparation Stage", "Restaurant User", {"read": 1, "select": 1}),
        ("Restaurant Preparation Stage", "Restaurant Cashier", {"read": 1, "select": 1}),
        ("Restaurant Order", "Restaurant Cashier", {
            "read": 1, "write": 1, "create": 1, "delete": 0, "print": 1, "select": 1, "report": 1,
        }),
    ]
    for doctype, role_name, grants in targets:
        if not frappe.db.exists("DocType", doctype) or not frappe.db.exists("Role", role_name):
            continue
        if not frappe.db.exists("Custom DocPerm", {"parent": doctype}):
            continue
        existing = frappe.db.get_value(
            "Custom DocPerm",
            {"parent": doctype, "role": role_name, "permlevel": 0, "if_owner": 0},
            "name",
        )
        if existing:
            perm_doc = frappe.get_doc("Custom DocPerm", existing)
            changed = False
            for key, val in grants.items():
                if int(perm_doc.get(key) or 0) != int(val):
                    perm_doc.set(key, val)
                    changed = True
            if changed:
                perm_doc.save(ignore_permissions=True)
        else:
            frappe.get_doc({
                "doctype": "Custom DocPerm",
                "parent": doctype,
                "parenttype": "DocType",
                "parentfield": "permissions",
                "role": role_name,
                "permlevel": 0,
                **grants,
            }).insert(ignore_permissions=True)
        frappe.clear_cache(doctype=doctype)


def ensure_cashier_permissions():
    """Ensure Restaurant Cashier and Restaurant Direct Cashier have DB permissions for POS, customers, shifts, and reports."""
    from frappe.permissions import add_permission

    # Grintsys ERPNext creates these fiscal-series control records on the first invoice of a
    # new SAR series without ignore_permissions. Temporary workaround until the fork is fixed
    # (see docs/qa/reporte-grintsys-permisos-serie-sar.md).
    sar_series_records = {
        "Prefix sales for days": {"read": 1, "create": 1},
        "Daily summary series": {"read": 1, "create": 1},
    }
    cashier_matrix = {
        "Restaurant Manager": {
            "POS Opening Shift": {"read": 1, "write": 1, "create": 1, "submit": 1},
            "POS Closing Shift": {"read": 1, "write": 1, "create": 1, "submit": 1, "print": 1},
            "Retiro de efectivo": {"read": 1, "print": 1},
            "Sales Invoice": {"read": 1, "write": 1, "create": 1, "submit": 1, "cancel": 1, "report": 1, "print": 1},
            "Restaurant Cash Count": {"read": 1, "write": 1, "create": 1, "submit": 1, "cancel": 1, "print": 1},
            **sar_series_records,
        },
        # Waiters only pick customers; the name and RTN they take stay on the order, never on the Customer.
        "Restaurant User": {
            "Customer": {"read": 1, "select": 1, "write": 0, "create": 0},
            "Restaurant Order": {"read": 1, "write": 1, "create": 1, "print": 1, "select": 1, "report": 1, "delete": 0},
            "Restaurant Table": {"read": 1, "select": 1},
            "Restaurant Area": {"read": 1, "select": 1},
        },
        "Restaurant Cashier": {
            "Customer": {"read": 1, "write": 1, "create": 1, "select": 1, "report": 1},
            "Sales Invoice": {"read": 1, "report": 1, "print": 1},
            "Restaurant Order": {"read": 1, "write": 1, "create": 1, "select": 1, "report": 1, "print": 1},
            "Restaurant Table": {"read": 1, "select": 1},
            "Restaurant Area": {"read": 1, "select": 1},
            "Restaurant Command": {"read": 1, "select": 1},
            "Restaurant Command Group": {"read": 1, "select": 1},
            "Restaurant Preparation Display": {"read": 1, "select": 1},
            "Restaurant Preparation Ticket": {"read": 1, "write": 0, "select": 1},
            "Restaurant Preparation Stage": {"read": 1, "select": 1},
            "Restaurant Cash Count": {"read": 1, "write": 1, "create": 1, "submit": 1, "print": 1},
            "POS Opening Shift": {"read": 1, "write": 1, "create": 1, "submit": 1},
            "POS Closing Shift": {"read": 1, "write": 1, "create": 1, "submit": 1, "print": 1},
            "Retiro de efectivo": {"read": 1, "print": 1},
            **sar_series_records,
        },
        "Restaurant Direct Cashier": {
            "Customer": {"read": 1, "write": 1, "create": 1, "select": 1, "report": 1},
            "Sales Invoice": {"read": 1, "report": 1, "print": 1},
            "Restaurant Order": {"read": 1, "write": 1, "create": 1, "select": 1, "report": 1, "print": 1},
            "Restaurant Cash Count": {"read": 1, "write": 1, "create": 1, "submit": 1, "print": 1},
            "POS Opening Shift": {"read": 1, "write": 1, "create": 1, "submit": 1},
            "POS Closing Shift": {"read": 1, "write": 1, "create": 1, "submit": 1, "print": 1},
            "Retiro de efectivo": {"read": 1, "print": 1},
            **sar_series_records,
        },
    }
    for role_name, doctypes in cashier_matrix.items():
        if not frappe.db.exists("Role", role_name):
            continue
        for doctype, expected in doctypes.items():
            if not frappe.db.exists("DocType", doctype):
                continue
            filters = {"parent": doctype, "role": role_name, "permlevel": 0, "if_owner": 0}
            perm_name = frappe.db.get_value("Custom DocPerm", filters, "name")
            if not perm_name:
                perm_name = add_permission(doctype, role_name, ptype="read")
            if perm_name:
                perm_doc = frappe.get_doc("Custom DocPerm", perm_name)
                changed = False
                for right, val in expected.items():
                    if perm_doc.get(right) != val:
                        perm_doc.set(right, val)
                        changed = True
                if changed:
                    perm_doc.save()
                frappe.clear_cache(doctype=doctype)

    if frappe.db.exists("Page", "restaurant-commands") and frappe.db.exists("Role", "Restaurant Cashier"):
        cmd_page = frappe.get_doc("Page", "restaurant-commands")
        if "Restaurant Cashier" not in {r.role for r in (cmd_page.roles or [])}:
            cmd_page.append("roles", {"role": "Restaurant Cashier"})
            cmd_page.save(ignore_permissions=True)

    if frappe.db.exists("DocType", "Custom Role") and frappe.db.exists("Role", "Restaurant Cashier"):
        for rpt_name in ("Sales Analytics", "Sales Register", "Item-wise Sales Register"):
            if not frappe.db.exists("Report", rpt_name):
                continue
            cr_name = frappe.db.get_value("Custom Role", {"report": rpt_name}, "name")
            if cr_name:
                cr_doc = frappe.get_doc("Custom Role", cr_name)
                if "Restaurant Cashier" not in {r.role for r in (cr_doc.roles or [])}:
                    cr_doc.append("roles", {"role": "Restaurant Cashier"})
                    cr_doc.save(ignore_permissions=True)
            else:
                rpt_doc = frappe.get_doc("Report", rpt_name)
                roles_list = [{"role": r.role} for r in (rpt_doc.roles or [])]
                if "Restaurant Cashier" not in {r["role"] for r in roles_list}:
                    roles_list.append({"role": "Restaurant Cashier"})
                frappe.get_doc({
                    "doctype": "Custom Role",
                    "report": rpt_name,
                    "roles": roles_list,
                }).insert(ignore_permissions=True)


def ensure_restaurant_role_profiles(only_profile=None):
    """Create role profiles and keep the existing supervisor's native accounting roles aligned."""
    if not frappe.db.exists("DocType", "Role Profile"):
        return
    profiles = {
        "Mesero (Salón)": ["Restaurant User"],
        "Cajero (Completo)": ["Restaurant User", "Restaurant Cashier"],
        "Cajero (Facturación Directa)": ["Restaurant Cashier", "Restaurant Direct Cashier"],
        "Supervisor de Restaurante": ["Restaurant Manager", "Restaurant User", "Accounts User", "Accounts Manager"],
    }
    if only_profile:
        profiles = {only_profile: profiles[only_profile]}
    for profile_name, role_list in profiles.items():
        valid_roles = [{"role": r} for r in role_list if frappe.db.exists("Role", r)]
        if not valid_roles:
            continue
        if frappe.db.exists("Role Profile", profile_name):
            if profile_name == "Supervisor de Restaurante":
                profile = frappe.get_doc("Role Profile", profile_name)
                existing = {row.role for row in profile.roles}
                missing = [row for row in valid_roles if row["role"] not in existing]
                if missing:
                    profile.extend("roles", missing)
                    profile.save(ignore_permissions=True)
            continue
        frappe.get_doc({
            "doctype": "Role Profile",
            "role_profile": profile_name,
            "roles": valid_roles,
        }).insert(ignore_permissions=True)


def ensure_waiter_module_profile(only_profile=None):
    """Keep Desk workspaces aligned with the operational role profiles."""
    if not frappe.db.exists("DocType", "Module Profile"):
        return
    all_modules = frappe.get_all("Module Def", pluck="name")
    profile_allowed_map = {
        "Mesero (Salón)": {"Restaurant"},
        "Cajero (Completo)": {"Restaurant"},
        "Cajero (Facturación Directa)": {"Restaurant"},
        "Supervisor de Restaurante": {
            "Restaurant", "Setup", "Accounts", "Buying", "Selling", "Stock",
            "Core", "Website", "Manufacturing", "Support",
        },
    }
    if only_profile:
        profile_allowed_map = {only_profile: profile_allowed_map[only_profile]}

    for profile_name, allowed_modules in profile_allowed_map.items():
        blocked_rows = [{"module": m} for m in sorted(all_modules) if m not in allowed_modules]
        if frappe.db.exists("Module Profile", profile_name):
            mp = frappe.get_doc("Module Profile", profile_name)
            existing = {r.module for r in (mp.block_modules or [])}
            target = {r["module"] for r in blocked_rows}
            if existing != target:
                mp.set("block_modules", blocked_rows)
                mp.save(ignore_permissions=True)
        else:
            frappe.get_doc({
                "doctype": "Module Profile",
                "module_profile_name": profile_name,
                "block_modules": blocked_rows,
            }).insert(ignore_permissions=True)

    # ERPNext Settings shares module 'Setup' with Home (Inicio); restrict it to System Manager.
    if frappe.db.exists("Workspace", "ERPNext Settings"):
        ws = frappe.get_doc("Workspace", "ERPNext Settings")
        if not ws.roles and frappe.db.exists("Role", "System Manager"):
            ws.append("roles", {"role": "System Manager"})
            ws.save(ignore_permissions=True)

    for profile_name, allowed_modules in profile_allowed_map.items():
        target = {m for m in all_modules if m not in allowed_modules}
        staff_users = frappe.get_all(
            "User",
            filters={"role_profile_name": profile_name, "enabled": 1},
            pluck="name",
        )
        for user_name in staff_users:
            u = frappe.get_doc("User", user_name)
            # User.validate copies the profile's blocked modules; save again when the profile changed.
            if u.module_profile != profile_name or {r.module for r in u.block_modules} != target:
                u.module_profile = profile_name
                u.save(ignore_permissions=True)
                frappe.clear_cache(user=user_name)


def ensure_cash_denominations():
    """Seed default Honduras HNL bill and coin denominations idempotently."""
    if not frappe.db.exists("DocType", "Restaurant Cash Denomination"):
        return
    # One list for the seed and the cash count fallback; sort order follows it (10, 20, ...).
    from restaurant.cash.cash_count import DEFAULT_HNL_DENOMINATIONS, HNL_COIN_DENOMINATIONS

    defaults = [
        (label, dtype, val, (index + 1) * 10)
        for index, (dtype, val, label) in enumerate(DEFAULT_HNL_DENOMINATIONS + HNL_COIN_DENOMINATIONS)
    ]
    for label, dtype, val, order in defaults:
        if frappe.db.exists("Restaurant Cash Denomination", {"denomination_label": label}):
            continue
        frappe.get_doc({
            "doctype": "Restaurant Cash Denomination",
            "denomination_label": label,
            "currency": "HNL",
            "denomination_type": dtype,
            "unit_value": val,
            "sort_order": order,
            "enabled": 1,
        }).insert(ignore_permissions=True)
