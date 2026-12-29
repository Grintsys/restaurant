"""Kitchen/bar stations, command routing and print configuration, and order presets."""

import hashlib
import ipaddress
import socket

import frappe
from frappe import _
from frappe.model.naming import getseries
from frappe.utils import cint, cstr, nowdate
from PIL import Image, ImageOps


GENERAL_STATION = "Cocina General"
PRINT_MODE_COMPUTER = "Impresora de esta computadora"
PRINT_MODE_NETWORK = "Impresora de red (IP)"
PRINT_MODE_SCREEN = "Solo pantalla de cocina (sin imprimir)"
PRINT_MODES = (PRINT_MODE_COMPUTER, PRINT_MODE_NETWORK, PRINT_MODE_SCREEN)
DEFAULT_PRINTER_PORT = 9100
PAPER_WIDTHS = ("80mm", "58mm")


def _load_commands(branch=None, company=None):
    """Return enabled Restaurant Commands of one branch/company (or all) with their groups, in 2 queries per request."""
    branch = cstr(branch).strip()
    company = cstr(company).strip()
    cache = getattr(frappe.local, "_restaurant_commands_cache", None)
    if cache is None:
        cache = frappe.local._restaurant_commands_cache = {}
    cache_key = (branch, company)
    if cache_key in cache:
        return cache[cache_key]
    filters = {"enabled": 1}
    if branch:
        filters["branch"] = branch
    if company and frappe.get_meta("Restaurant Command").has_field("company"):
        filters["company"] = company
    rows = frappe.get_all(
        "Restaurant Command",
        filters=filters,
        fields=[
            "name", "command_name", "branch", "print_mode", "printer_name",
            "printer_ip", "printer_port", "paper_width_mm", "auto_print_on_send", "print_logo",
            "print_recipe",
        ],
        order_by="command_name asc",
    )
    groups_by_command = {}
    if rows:
        for row in frappe.get_all(
            "Restaurant Command Group",
            filters={"parent": ["in", [row.name for row in rows]], "parenttype": "Restaurant Command"},
            fields=["parent", "item_group"],
            order_by="idx asc",
            limit_page_length=0,
        ):
            if row.item_group:
                groups_by_command.setdefault(row.parent, []).append(row.item_group)
    commands = []
    for row in rows:
        commands.append({
            "name": row.name,
            "command_name": row.command_name,
            "branch": row.branch or "",
            "print_mode": row.print_mode if row.print_mode in PRINT_MODES else PRINT_MODE_COMPUTER,
            "printer_name": row.printer_name or "",
            "printer_ip": row.printer_ip or "",
            "printer_port": cint(row.printer_port) or DEFAULT_PRINTER_PORT,
            "paper_width_mm": row.paper_width_mm if row.paper_width_mm in PAPER_WIDTHS else PAPER_WIDTHS[0],
            "auto_print_on_send": cint(row.auto_print_on_send if row.auto_print_on_send is not None else 1),
            "print_logo": cint(row.print_logo),
            "print_recipe": cint(row.print_recipe),
            "groups": groups_by_command.get(row.name, []),
        })
    cache[cache_key] = commands
    return commands


def _resolve_command_map(branch=None, company=None):
    """Map each Item Group to the station names of the given branch/company."""
    mapping = {}
    for command in _load_commands(branch, company=company):
        for item_group in command["groups"]:
            mapping.setdefault(item_group, []).append(command["command_name"])
    return mapping


def _row_stations(row):
    """Split the comma-separated station list stored on an order line."""
    names = [part.strip() for part in cstr(row.command_station or "").split(",") if part.strip()]
    return names or [GENERAL_STATION]


def get_command_stations(branch=None, company=None):
    """Enabled stations of the given branch/company (or of all branches) with their branch, for the POS dialog."""
    return [
        {"name": command["command_name"], "branch": command["branch"]}
        for command in _load_commands(branch, company=company)
    ]


def validate_printer_address(printer_ip, printer_port):
    """Accept only a printer on the restaurant's local network, so the server never connects elsewhere."""
    try:
        address = ipaddress.ip_address(cstr(printer_ip).strip())
    except ValueError:
        frappe.throw(_("Escribe la dirección IP de la impresora, por ejemplo 192.168.1.200."))
    if not address.is_private or address.is_loopback or address.is_link_local or address.is_unspecified:
        frappe.throw(_("La IP de la impresora debe ser de la red local del restaurante, por ejemplo 192.168.1.200."))
    port = cint(printer_port)
    if port < 1 or port > 65535:
        frappe.throw(_("El puerto de la impresora debe estar entre 1 y 65535 (normalmente 9100)."))
    return str(address), port


# Printable logo width in dots (203 dpi heads): about 48 mm on 80 mm paper and 35 mm on 58 mm paper.
LOGO_WIDTH_DOTS = {"80mm": 384, "58mm": 280}


def get_company_logo(company):
    """Logo URL from the native Company record; empty when the company has none."""
    return cstr(frappe.db.get_value("Company", company, "company_logo")) if company else ""


def escpos_logo(file_url, paper_width_mm):
    """Convert a site image into an ESC/POS raster block (GS v 0); empty bytes if it cannot be read."""
    file_name = frappe.db.get_value("File", {"file_url": file_url}, "name") if file_url else None
    if not file_name:
        return b""
    try:
        with Image.open(frappe.get_doc("File", file_name).get_full_path()) as source:
            image = source.convert("RGBA")
    except (OSError, ValueError, Image.DecompressionBombError):
        return b""
    canvas = Image.new("RGBA", image.size, "white")
    canvas.alpha_composite(image)
    image = canvas.convert("L")
    max_width = LOGO_WIDTH_DOTS.get(paper_width_mm, LOGO_WIDTH_DOTS["80mm"])
    if image.width > max_width:
        image = image.resize((max_width, max(1, image.height * max_width // image.width)))
    width = (image.width + 7) // 8 * 8
    padded = Image.new("L", (width, image.height), 255)
    padded.paste(image, (0, 0))
    # In mode "1" a set bit is white; inverting first makes a set bit print black, as ESC/POS expects.
    bits = ImageOps.invert(padded).point(lambda value: 255 if value > 127 else 0).convert("1").tobytes()
    width_bytes, height = width // 8, padded.height
    header = b"\x1dv0\x00" + bytes((width_bytes % 256, width_bytes // 256, height % 256, height // 256))
    # ESC a 1 centres the logo; ESC a 0 returns to left alignment for the text.
    return b"\x1ba\x01" + header + bits + b"\n\x1ba\x00"


def send_escpos_ticket(config, text, logo=b""):
    """Send a plain ESC/POS ticket to a network thermal printer (raw TCP, usually port 9100)."""
    ip_address, port = validate_printer_address(config.get("printer_ip"), config.get("printer_port"))
    # ESC @ resets the printer, ESC t 2 selects code page 850 (Spanish accents), GS V 0 cuts the paper.
    payload = b"\x1b@\x1bt\x02" + logo + text.encode("cp850", errors="replace") + b"\n\n\n\x1dV\x00"
    with socket.create_connection((ip_address, port), timeout=1.5) as connection:
        connection.sendall(payload)


def get_command_configs(branch=None):
    """Return the print configuration of each enabled station of the given branch, keyed by station name."""
    return {command["command_name"]: command for command in _load_commands(branch)}


def get_default_preset(profile_preset=None):
    """Order preset a new account starts with: the till's own choice, else the one marked "Por defecto".

    Without either, the Restaurant Order field default is used.
    """
    field_default = frappe.get_meta("Restaurant Order").get_field("service_type").default
    if not frappe.db.table_exists("Restaurant Order Preset"):
        return field_default
    if profile_preset and frappe.db.get_value("Restaurant Order Preset", profile_preset, "enabled"):
        return frappe.db.get_value("Restaurant Order Preset", profile_preset, "preset_name")
    name = frappe.db.get_value("Restaurant Order Preset", {"is_default": 1, "enabled": 1}, "preset_name")
    if name:
        return name
    # Old data may leave no enabled default: never offer a preset the order would reject.
    enabled = frappe.get_all("Restaurant Order Preset", filters={"enabled": 1}, pluck="preset_name", order_by="idx asc, creation asc")
    if not enabled or field_default in enabled:
        return field_default
    return enabled[0]


def set_default_preset(preset_name):
    """Mark an existing preset as the default; its controller clears the flag on the others."""
    if not preset_name or not frappe.db.exists("Restaurant Order Preset", preset_name):
        return
    preset = frappe.get_doc("Restaurant Order Preset", preset_name)
    if not cint(preset.is_default):
        preset.is_default = 1
        preset.save(ignore_permissions=True)


def get_order_presets():
    """Return active order presets (Comer en el local, Para llevar, Entrega) with scheduling and customer rules."""
    default_presets = [
        {
            "preset_name": "Comer en el local",
            "color_bg": "#cce3fd",
            "color_border": "#3b82f6",
            "is_default": 1,
            "require_customer": 0,
            "enable_scheduling": 0,
            "slot_interval_minutes": 20,
            "schedule_start_time": "12:00",
            "schedule_end_time": "22:00",
        },
        {
            "preset_name": "Para llevar",
            "color_bg": "#fef0a6",
            "color_border": "#eab308",
            "is_default": 0,
            "require_customer": 0,
            "enable_scheduling": 1,
            "slot_interval_minutes": 20,
            "schedule_start_time": "12:00",
            "schedule_end_time": "22:00",
        },
        {
            "preset_name": "Entrega",
            "color_bg": "#fcd5b5",
            "color_border": "#f97316",
            "is_default": 0,
            "require_customer": 1,
            "enable_scheduling": 1,
            "slot_interval_minutes": 20,
            "schedule_start_time": "12:00",
            "schedule_end_time": "22:00",
        },
    ]
    if frappe.db.table_exists("Restaurant Order Preset"):
        preset_meta = frappe.get_meta("Restaurant Order Preset")
        preset_fields = ["name", "preset_name", "color_bg", "color_border", "is_default"]
        for extra_pf in ("require_customer", "enable_scheduling", "slot_interval_minutes", "schedule_start_time", "schedule_end_time"):
            if preset_meta.has_field(extra_pf):
                preset_fields.append(extra_pf)
        records = frappe.get_all(
            "Restaurant Order Preset",
            filters={"enabled": 1},
            fields=preset_fields,
            order_by="idx asc, creation asc",
        )
        if records:
            for rec in records:
                if rec.preset_name in ("Para llevar", "Entrega") and not rec.get("enable_scheduling"):
                    rec["enable_scheduling"] = 1
                if rec.preset_name == "Entrega" and not rec.get("require_customer"):
                    rec["require_customer"] = 1
                rec["slot_interval_minutes"] = cint(rec.get("slot_interval_minutes") or 20)
                rec["schedule_start_time"] = cstr(rec.get("schedule_start_time") or "12:00")
                rec["schedule_end_time"] = cstr(rec.get("schedule_end_time") or "22:00")
            if not any(cint(rec.get("is_default")) for rec in records):
                # The POS opens accounts with the flagged preset: flag the one the server would use.
                default_name = get_default_preset()
                for rec in records:
                    rec["is_default"] = 1 if rec.preset_name == default_name else 0
            return records
        for p in default_presets:
            if not frappe.db.exists("Restaurant Order Preset", p["preset_name"]):
                doc_data = {
                    "doctype": "Restaurant Order Preset",
                    "preset_name": p["preset_name"],
                    "color_bg": p["color_bg"],
                    "color_border": p["color_border"],
                    "is_default": p["is_default"],
                    "enabled": 1,
                }
                if preset_meta.has_field("require_customer"):
                    doc_data["require_customer"] = p["require_customer"]
                    doc_data["enable_scheduling"] = p["enable_scheduling"]
                    doc_data["slot_interval_minutes"] = p["slot_interval_minutes"]
                    doc_data["schedule_start_time"] = p["schedule_start_time"]
                    doc_data["schedule_end_time"] = p["schedule_end_time"]
                doc = frappe.get_doc(doc_data)
                doc.insert(ignore_permissions=True)
        return frappe.get_all(
            "Restaurant Order Preset",
            filters={"enabled": 1},
            fields=preset_fields,
            order_by="idx asc, creation asc",
        )
    return default_presets


def next_station_ticket_number(branch, station_name):
    """Daily ticket number of one station in one branch, from Frappe's native Series counter."""
    # Hash keeps the Series key under its 100-character limit for any branch or station name.
    station_key = hashlib.md5(f"{cstr(branch)}|{cstr(station_name)}".encode()).hexdigest()[:12]
    return getseries(f"RCMD-{nowdate().replace('-', '')}-{station_key}-", 4)

