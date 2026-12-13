"""Move Restaurant Commands to the three print modes (idempotent).

"Network Printer Settings" is removed: a command that used it keeps printing on the same
printer as a network printer when its IP is a local address; otherwise it falls back to this
computer's printer. The old network_printer column stays in the table, unused.
"""

import frappe

from restaurant.pos_settings.stations import (
    PRINT_MODE_COMPUTER,
    PRINT_MODE_NETWORK,
    PRINT_MODE_SCREEN,
    PRINT_MODES,
    validate_printer_address,
)

OLD_MODES = {
    "Impresora del navegador (Ticket térmico)": PRINT_MODE_COMPUTER,
    "Impresora del navegador": PRINT_MODE_COMPUTER,
    "Impresora de red directa (ESC/POS IP:Puerto)": PRINT_MODE_NETWORK,
    "Network Printer Settings (Frappe Nativo)": PRINT_MODE_NETWORK,
    "Network Printer Settings (CUPS)": PRINT_MODE_NETWORK,
    "Solo KDS (Sin impresión automática)": PRINT_MODE_SCREEN,
    "Solo KDS (Sin ticket físico)": PRINT_MODE_SCREEN,
}


def execute():
    if not frappe.db.table_exists("Restaurant Command"):
        return
    has_old_link = frappe.db.has_column("Restaurant Command", "network_printer")
    fields = "name, print_mode, printer_ip, printer_port" + (", network_printer" if has_old_link else "")
    for row in frappe.db.sql(f"select {fields} from `tabRestaurant Command`", as_dict=True):
        if row.print_mode in PRINT_MODES:
            continue
        mode = OLD_MODES.get(row.print_mode, PRINT_MODE_COMPUTER)
        printer_ip, printer_port = row.printer_ip, row.printer_port
        if mode == PRINT_MODE_NETWORK and not printer_ip and row.get("network_printer"):
            settings = frappe.db.get_value(
                "Network Printer Settings", row.network_printer, ["server_ip", "port"], as_dict=True
            )
            if settings:
                printer_ip, printer_port = settings.server_ip, settings.port
        if mode == PRINT_MODE_NETWORK:
            try:
                printer_ip, printer_port = validate_printer_address(printer_ip, printer_port or 9100)
            except frappe.ValidationError:
                mode, printer_ip = PRINT_MODE_COMPUTER, ""
        else:
            printer_ip = ""
        frappe.db.set_value(
            "Restaurant Command",
            row.name,
            {"print_mode": mode, "printer_ip": printer_ip or "", "printer_port": printer_port or 9100},
            update_modified=False,
        )
