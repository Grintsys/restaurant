"""Record the full time of a preparation batch independently of KDS stage changes."""

from functools import wraps

import frappe
from frappe.utils import get_datetime

MEASUREMENT = "Restaurant Preparation Measurement"


def never_blocks_kitchen(action):
    """Timing only feeds a report: a failure here must never stop an order or a ticket."""

    @wraps(action)
    def run(*args, **kwargs):
        save_point = "kitchen_timing"
        frappe.db.savepoint(save_point)
        try:
            action(*args, **kwargs)
        except Exception as error:
            # A deadlock or lock timeout already broke the whole transaction: let the caller handle it.
            if frappe.db.is_deadlocked(error) or frappe.db.is_timedout(error):
                raise
            frappe.db.rollback(save_point=save_point)
            frappe.log_error(title=f"Medición de cocina: {action.__name__}")
        else:
            frappe.db.release_savepoint(save_point)

    return run


def _pending_measurement(ticket_key):
    return frappe.db.get_value(
        MEASUREMENT,
        {"ticket_key": ticket_key, "completed_at": ["is", "not set"], "abandoned": 0},
        ["name", "started_at"],
        as_dict=True,
    )


def _start_measurement(ticket_key, display, order, started_at):
    if not order.company or not started_at or _pending_measurement(ticket_key):
        return
    frappe.get_doc({
        "doctype": MEASUREMENT,
        "ticket_key": ticket_key,
        "restaurant_order": order.name,
        "preparation_display": display,
        "company": order.company,
        "branch": order.branch,
        "started_at": started_at,
    }).insert(ignore_permissions=True)


@never_blocks_kitchen
def record_kitchen_send(order, sent_items):
    """Start timing only displays with items actually sent in this preparation batch."""
    from restaurant import kds

    for screen in frappe.get_all(kds.DISPLAY, filters={"enabled": 1}, fields=["name", "branch"]):
        if screen.branch and screen.branch != order.branch:
            continue
        display = kds._operational_display(frappe.get_doc(kds.DISPLAY, screen.name))
        base_key = kds.ticket_name(screen.name, order.name)
        for ticket, eligible in kds._ticket_contexts(order, display, for_update=True):
            if ticket and ticket.name != base_key:
                continue
            if not sent_items.intersection(row.name for row in eligible):
                continue
            projection = kds._ticket_projection(order, display, ticket, eligible)
            active = set(projection["active_item_names"])
            if active and active <= sent_items and projection["stage_index"] == 0 and not projection["completed_at"]:
                _start_measurement(base_key, screen.name, order, order.sent_to_kitchen_at)


@never_blocks_kitchen
def update_preparation_measurement(ticket):
    if not (ticket.completed_at or ticket.cleared_at):
        return

    measurement = _pending_measurement(ticket.name)
    if not measurement:
        return
    if ticket.completed_at and get_datetime(ticket.completed_at) >= get_datetime(measurement.started_at):
        frappe.db.set_value(MEASUREMENT, measurement.name, "completed_at", ticket.completed_at)
    elif ticket.cleared_at:
        frappe.db.set_value(MEASUREMENT, measurement.name, "abandoned", 1)


@never_blocks_kitchen
def copy_pending_measurement(source_key, ticket, order):
    measurement = _pending_measurement(source_key)
    if measurement:
        _start_measurement(ticket.name, ticket.preparation_display, order, measurement.started_at)


@never_blocks_kitchen
def abandon_pending_measurement(ticket_key):
    measurement = _pending_measurement(ticket_key)
    if measurement:
        frappe.db.set_value(MEASUREMENT, measurement.name, "abandoned", 1)
