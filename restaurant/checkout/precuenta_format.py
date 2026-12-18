"""Data of the precuenta print formats: the non-fiscal bill the customer reviews before paying."""

import frappe
from frappe.utils import cint, cstr, flt, format_datetime, now_datetime

from restaurant.checkout.sar_format import get_company_heading
from restaurant.orders.validation import order_prices_include_tax
from restaurant.pos_settings.config import _get_effective_rpos_config
from restaurant.utils import is_row_cancelled

# Printed when the till (POS Profile) has not chosen one of the precuenta designs of this app.
DEFAULT_PRECUENTA_FORMAT = "Precuenta"
SUGGESTED_TIP = 10
VOLUNTARY_TIPS = (10, 12, 15)


def get_precuenta_format(pos_profile):
    """Print Format the till chose for its precuentas."""
    chosen = frappe.db.get_value("POS Profile", pos_profile, "restaurant_precuenta_format") if pos_profile else None
    return chosen or DEFAULT_PRECUENTA_FORMAT


def _get_usd_total(company, total):
    """Total in dollars with the latest rate saved in Currency Exchange; 0 when there is none."""
    currency = frappe.db.get_value("Company", company, "default_currency")
    rate = frappe.get_all(
        "Currency Exchange",
        filters={"from_currency": "USD", "to_currency": currency, "date": ["<=", now_datetime().date()]},
        order_by="date desc", limit=1, pluck="exchange_rate",
    )
    return flt(total / rate[0], 2) if rate and rate[0] else 0


def get_precuenta_context(doc):
    """Build the precuenta of a Restaurant Order from its own saved totals; nothing is recalculated."""
    items = []
    discount = 0.0
    for row in doc.items or []:
        if is_row_cancelled(row):
            continue
        discount += flt(row.qty) * flt(flt(row.base_rate) + flt(row.options_rate) - flt(row.rate), 2)
        items.append({
            "qty_display": f"{flt(row.qty):g}",
            "item_name": cstr(row.item_name or row.item_code),
            "options": cstr(row.options_summary),
            "amount": flt(row.amount, 2),
        })

    consumption_total = flt(flt(doc.grand_total) - flt(doc.tip_amount), 2)
    # Same base the order uses to charge a tip by percentage.
    tip_base = consumption_total if order_prices_include_tax(doc) else flt(doc.subtotal)
    tips = [{"percentage": value, "amount": flt(tip_base * value / 100, 2)} for value in VOLUNTARY_TIPS]
    tip_amount = flt(doc.tip_amount, 2)
    has_tip = tip_amount > 0
    shown_tip = tip_amount if has_tip else flt(tip_base * SUGGESTED_TIP / 100, 2)
    printed_at = now_datetime()

    return {
        **get_company_heading(doc.company, doc.pos_profile),
        "branch_name": cstr(doc.branch).upper(),
        "precuenta_number": cstr(doc.precuenta_number),
        "order_number": cstr(doc.name),
        "account_name": cstr(doc.order_name),
        "reference": cstr(doc.reference_note),
        "table_label": cstr(doc.table_label),
        "service_type": cstr(doc.service_type),
        "guests": cint(doc.guests) or 1,
        "waiter_name": cstr(doc.waiter_name),
        "customer_name": cstr(doc.customer_name or doc.customer) if doc.tax_id else "",
        "customer_rtn": cstr(doc.tax_id),
        "date": format_datetime(printed_at, "dd/MM/yyyy"),
        "time_12h": printed_at.strftime("%I:%M %p"),
        "time_printed": format_datetime(printed_at, "HH:mm"),
        "time_opened": format_datetime(doc.creation, "HH:mm") if doc.creation else "",
        "items": items,
        "items_total": flt(sum(item["amount"] for item in items), 2),
        "discount": flt(discount, 2),
        "subtotal": flt(doc.subtotal, 2),
        "exempt_amount": flt(doc.exempt_amount, 2),
        "taxed_amount_15": flt(doc.taxed_amount_15, 2),
        "taxed_amount_18": flt(doc.taxed_amount_18, 2),
        "isv_15": flt(doc.isv_15, 2),
        "isv_18": flt(doc.isv_18, 2),
        "tax_amount": flt(doc.tax_amount, 2),
        "consumption_total": consumption_total,
        "usd_total": _get_usd_total(doc.company, consumption_total),
        "tips_enabled": has_tip or _get_effective_rpos_config(doc.pos_profile)["tips_enabled"],
        "has_tip": has_tip,
        "tip_percentage": flt(doc.tip_percentage) if has_tip else SUGGESTED_TIP,
        "tip_amount": shown_tip,
        "total_with_tip": flt(consumption_total + shown_tip, 2),
        "voluntary_tips": tips,
    }
