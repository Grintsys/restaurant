"""Payment and invoicing of an order through the native Sales Invoice."""

import frappe
from frappe import _
from frappe.utils import cint, cstr, flt, nowdate, nowtime

from restaurant.catalog.taxes import are_prices_tax_inclusive, set_tax_inclusion
from restaurant.checkout.accounts import _resolve_payment_account, _resolve_tip_account
from restaurant.checkout.discounts import _approve_checkout_discounts
from restaurant.checkout.option_components import get_option_components
from restaurant.checkout.stock import _invoice_has_stock_items
from restaurant.orders.serialization import _get_areas_with_live_tables, _serialize_order
from restaurant.orders.validation import validate_order
from restaurant.pos_auth import user_can_invoice
from restaurant.pos_context import (
    _check_order_company,
    _get_active_opening_shift,
    _get_default_pos_profile,
    _require_pos_user,
)
from restaurant.pos_settings.config import _get_effective_rpos_config


def _sync_order_totals_from_invoice(order, invoice):
    """The issued invoice is the source of truth: show its discounted totals on the order."""
    isv_15 = flt(invoice.get("isv_15"), 2)
    isv_18 = flt(invoice.get("isv_18"), 2)
    order.db_set({
        "subtotal": flt(invoice.net_total, 2),
        "taxed_amount_15": flt(invoice.get("taxed_amount_15"), 2),
        "isv_15": isv_15,
        "taxed_amount_18": flt(invoice.get("taxed_amount_18"), 2),
        "isv_18": isv_18,
        "exempt_amount": flt(flt(invoice.get("exempt_amount")) + flt(invoice.get("exonerated_amount")), 2),
        "tax_amount": flt(isv_15 + isv_18, 2),
        "grand_total": flt(invoice.grand_total, 2),
    })


def _check_change_is_paid_in_cash(payments, change_cents):
    """Change is handed back in cash, so a mixed payment may only exceed the total by its cash part."""
    if change_cents <= 0:
        return
    cash_modes = set(frappe.get_all(
        "Mode of Payment",
        filters={"name": ["in", list({row.mode_of_payment for row in payments})], "type": "Cash"},
        pluck="name",
    ))
    cash_cents = sum(round(flt(row.amount, 2) * 100) for row in payments if row.mode_of_payment in cash_modes)
    if change_cents > cash_cents:
        frappe.throw(_(
            "Solo el efectivo puede dar cambio. Cobra con tarjeta o transferencia solo el saldo pendiente "
            "y el resto en efectivo."
        ))


def _set_doc_field(doc, fieldname, value):
    setter = getattr(doc, "set", None)
    if callable(setter) and not isinstance(doc, dict):
        setter(fieldname, value)
    elif isinstance(doc, dict):
        doc[fieldname] = value
    else:
        setattr(doc, fieldname, value)


@frappe.whitelist(methods=["POST"])
def pay_and_invoice_order(
    order_name,
    payments=None,
    customer=None,
    tax_id=None,
    cai=None,
    due_date_cai=None,
    authorized_range=None,
    tip_percentage=None,
    tip_amount=None,
    global_discount_percentage=None,
    global_discount_amount=None,
    coupon_code=None,
    gift_card_code=None,
    gift_card_amount=None,
    loyalty_points=None,
    tax_category=None,
    custom_orden_compra_exenta=None,
    custom_constancia_exonerado=None,
    custom_carnet_diplomatico=None,
    custom_registro_sag=None,
    supervisor_user=None,
    supervisor_pin=None,
    reason=None,
):
    """Emit and submit a native SAR Sales Invoice for a Restaurant Order and free its table."""
    doc = _lock_order_for_billing(order_name)
    company = doc.company
    active_shift_info, pos_profile, prof_doc = _resolve_billing_profile(doc)
    rpos_cfg = _get_effective_rpos_config(pos_profile)
    _check_enabled_in_pos(
        doc, rpos_cfg, tip_percentage, tip_amount, global_discount_percentage, global_discount_amount,
        coupon_code, gift_card_code, gift_card_amount, loyalty_points,
    )
    _apply_customer_and_tip(doc, customer, tax_id, tip_percentage, tip_amount)

    validate_order(doc)

    warehouse = prof_doc.warehouse
    cost_center = (
        prof_doc.cost_center
        if prof_doc and getattr(prof_doc, "cost_center", None)
        else frappe.db.get_value("Company", company, "cost_center")
    )
    invoice_items = _build_invoice_items(doc, prof_doc, warehouse, cost_center)
    update_stock = int(_invoice_has_stock_items(invoice_items))
    if update_stock and (not warehouse or prof_doc.company != company):
        frappe.throw(_("Configura un almacén en un perfil POS de la misma empresa para facturar productos inventariables."))

    service_taxes = _service_charge_rows(doc, prof_doc, cost_center)
    payment_rows = _build_payment_rows(payments, prof_doc, company)
    certificate = None
    if gift_card_code or flt(gift_card_amount):
        from restaurant.checkout.gift_certificates import get_certificate_for_redemption

        certificate = get_certificate_for_redemption(gift_card_code, company)

    active_opening_shift = _billing_opening_shift(doc, active_shift_info, company)

    si_payload = {
        "doctype": "Sales Invoice",
        "company": company,
        "customer": doc.customer,
        "tax_id": doc.tax_id or "",
        "posting_date": nowdate(),
        "posting_time": nowtime(),
        "set_posting_time": 1,
        "due_date": nowdate(),
        "is_pos": 1,
        "pos_profile": pos_profile,
        "posa_pos_opening_shift": active_opening_shift or "",
        "currency": doc.currency or "HNL",
        "selling_price_list": doc.selling_price_list or (prof_doc.selling_price_list if prof_doc else "Venta estándar"),
        "update_stock": update_stock,
        "disable_rounded_total": 1 if not cint(rpos_cfg.get("enable_rounded_total", 0)) else 0,
        "naming_series": prof_doc.prefix,
        "posa_notes": f"Orden: {doc.order_name} | Mesa: {doc.table_label or 'N/A'} | Mesero: {doc.waiter_name or 'N/A'}",
        "items": invoice_items,
        "payments": payment_rows,
    }
    if update_stock:
        si_payload["set_warehouse"] = warehouse
    if prof_doc and getattr(prof_doc, "company_address", None):
        si_payload["company_address"] = prof_doc.company_address

    if flt(global_discount_percentage) > 0:
        si_payload["apply_discount_on"] = "Grand Total"
        si_payload["additional_discount_percentage"] = min(100.0, flt(global_discount_percentage, 2))
    elif flt(global_discount_amount) > 0:
        si_payload["apply_discount_on"] = "Grand Total"
        si_payload["discount_amount"] = flt(global_discount_amount, 2)

    if coupon_code and frappe.db.exists("Coupon Code", coupon_code):
        si_payload["coupon_code"] = coupon_code

    si_meta = frappe.get_meta("Sales Invoice")
    resolved_tax_category = _apply_taxes_and_exoneration(
        si_payload, si_meta, doc, company, pos_profile, tax_category, custom_orden_compra_exenta,
        custom_constancia_exonerado, custom_carnet_diplomatico, custom_registro_sag,
    )
    _apply_restaurant_fields(si_payload, si_meta, doc, loyalty_points)

    si = frappe.get_doc(si_payload)
    si.set_missing_values()
    _set_doc_field(si, "payments", payment_rows)
    si.update_stock = update_stock
    si.disable_rounded_total = si_payload["disable_rounded_total"]
    si.tax_category = resolved_tax_category
    si.taxes_and_charges = si_payload["taxes_and_charges"]
    # Load the native tax master after POS defaults and preserve the service charge.
    from erpnext.controllers.accounts_controller import get_taxes_and_charges

    native_taxes = get_taxes_and_charges("Sales Taxes and Charges Template", si.taxes_and_charges)
    set_tax_inclusion(native_taxes, are_prices_tax_inclusive(pos_profile, si.taxes_and_charges))
    _set_doc_field(si, "taxes", native_taxes + service_taxes)
    adjust_exonerated = getattr(si, "adjust_exonerated_rates_and_validate_sar", None)
    if callable(adjust_exonerated):
        adjust_exonerated()
    si.calculate_taxes_and_totals()

    _approve_checkout_discounts(si, doc, prof_doc, supervisor_user, supervisor_pin, reason)
    grand_total = flt(si.grand_total, 2)
    if certificate:
        from restaurant.checkout.gift_certificates import apply_certificate

        apply_certificate(si, certificate, gift_card_amount)
    _check_payments_cover_total(si, prof_doc, company, grand_total)

    si.insert(ignore_permissions=True)
    auto_submit = bool(cint(rpos_cfg.get("auto_validate_orders", 1)))
    if auto_submit:
        si.submit()

    invoice_finalized = (cint(getattr(si, "docstatus", 0)) == 1) or auto_submit

    if active_opening_shift:
        doc.pos_opening_shift = active_opening_shift
    doc.sales_invoice = si.name
    doc.cai = si.cai
    doc.due_date_cai = si.due_date_cai
    doc.status = "Facturada" if invoice_finalized else "En curso"
    doc.save()
    if invoice_finalized:
        _sync_order_totals_from_invoice(doc, si)

    return {
        "order": _serialize_order(doc),
        "invoice": _serialize_invoice(si, doc, prof_doc),
        "areas": _get_areas_with_live_tables(),
    }


def _lock_order_for_billing(order_name):
    """Check the cashier may bill, lock the order row and reject an order that cannot be billed."""
    _require_pos_user()
    if not user_can_invoice():
        frappe.throw(
            _("No tienes permiso para cobrar ni emitir facturas SAR. Solicita al cajero o supervisor."),
            frappe.PermissionError,
        )
    if not order_name or not frappe.db.exists("Restaurant Order", order_name):
        frappe.throw(_("La cuenta u orden seleccionada no existe."), frappe.DoesNotExistError)

    frappe.db.get_value("Restaurant Order", order_name, "name", for_update=True)
    doc = frappe.get_doc("Restaurant Order", order_name)
    _check_order_company(doc)
    doc.check_permission("write")
    if doc.status == "Facturada" or doc.sales_invoice:
        frappe.throw(_("Esta cuenta ya fue facturada en el documento {0}.").format(doc.sales_invoice or doc.name))
    if doc.status == "Cancelada" or doc.docstatus == 2:
        frappe.throw(_("No se puede facturar una orden cancelada."))
    if not doc.items:
        frappe.throw(_("No puedes facturar una orden sin platillos ni productos."))
    return doc


def _resolve_billing_profile(doc):
    """Bill with the cashier's open shift profile, else the order's, else the company default; it needs a fiscal series."""
    company = doc.company
    active_shift_info = _get_active_opening_shift(frappe.session.user)
    pos_profile = active_shift_info.get("pos_profile") if active_shift_info else doc.pos_profile
    if not pos_profile:
        default_prof = _get_default_pos_profile(company)
        pos_profile = default_prof.name if default_prof else None
    prof_doc = frappe.get_doc("POS Profile", pos_profile) if pos_profile else None
    if not prof_doc or cint(prof_doc.disabled) or prof_doc.company != company or not prof_doc.prefix:
        frappe.throw(_("Configura una serie fiscal en un perfil POS activo de la empresa de esta orden."))
    if frappe.db.exists("POS Profile", {
        "prefix": prof_doc.prefix, "company": ["!=", company], "disabled": 0,
    }):
        frappe.throw(_("La serie fiscal del perfil POS está asignada a más de una empresa."))
    return active_shift_info, pos_profile, prof_doc


def _check_enabled_in_pos(
    doc, rpos_cfg, tip_percentage, tip_amount, global_discount_percentage, global_discount_amount,
    coupon_code, gift_card_code, gift_card_amount, loyalty_points,
):
    """Reject tips, discounts, coupons, gift cards or loyalty points that the POS configuration turns off."""
    if not cint(rpos_cfg.get("tips_enabled", 1)):
        if flt(tip_amount) > 0 or flt(tip_percentage) > 0 or flt(doc.tip_amount) > 0:
            frappe.throw(_("Las propinas están deshabilitadas en la configuración del POS."))

    if not cint(rpos_cfg.get("allow_line_discount", 1)):
        for row in doc.items:
            if cint(getattr(row, "is_cancelled", 0)) or row.kds_status == "Cancelado":
                continue
            if flt(row.discount_percentage) > 0:
                frappe.throw(_("Los descuentos por línea están deshabilitados en la configuración del POS."), frappe.PermissionError)

    if (flt(global_discount_percentage) > 0 or flt(global_discount_amount) > 0) and not cint(rpos_cfg.get("allow_global_discount", 1)):
        frappe.throw(_("Los descuentos globales están deshabilitados en la configuración del POS."), frappe.PermissionError)

    if coupon_code and not cint(rpos_cfg.get("enable_promotions_coupons", 0)):
        frappe.throw(_("Las promociones y cupones están deshabilitados en la configuración del POS."))

    if (gift_card_code or flt(gift_card_amount)) and not cint(rpos_cfg.get("enable_gift_cards", 0)):
        frappe.throw(_("Las tarjetas de regalo están deshabilitadas en la configuración del POS."))

    if flt(loyalty_points) > 0 and not cint(rpos_cfg.get("enable_loyalty_program", 0)):
        frappe.throw(_("El programa de lealtad está deshabilitado en la configuración del POS."))


def _apply_customer_and_tip(doc, customer, tax_id, tip_percentage, tip_amount):
    """Take the customer, RTN and tip chosen at checkout; a new RTN is saved on the customer."""
    if customer and frappe.db.exists("Customer", customer):
        doc.customer = customer
    if tax_id is not None:
        doc.tax_id = cstr(tax_id).strip()[:60]
        if (
            doc.customer
            and doc.tax_id
            and doc.customer.strip().upper() != "CONSUMIDOR FINAL"
            and frappe.has_permission("Customer", "write")
        ):
            frappe.db.set_value("Customer", doc.customer, "tax_id", doc.tax_id)

    if tip_percentage is not None:
        doc.tip_percentage = max(0.0, flt(tip_percentage, 2))
        if doc.tip_percentage == 0 and tip_amount is not None:
            doc.tip_amount = max(0.0, flt(tip_amount, 2))
    elif tip_amount is not None:
        doc.tip_percentage = 0.0
        doc.tip_amount = max(0.0, flt(tip_amount, 2))


def _build_invoice_items(doc, prof_doc, warehouse, cost_center):
    """One invoice line per active order line, plus its combo choices and extras at zero."""
    # Without a POS Profile income account ERPNext picks it natively (item, item group, brand, company default).
    income_account = prof_doc.income_account if prof_doc and getattr(prof_doc, "income_account", None) else None
    billable_rows = [
        row for row in doc.items
        if not cint(getattr(row, "is_cancelled", 0)) and row.kds_status != "Cancelado"
    ]
    invoice_items = []
    line_defaults = {
        key: value
        for key, value in (("warehouse", warehouse), ("income_account", income_account), ("cost_center", cost_center))
        if value
    }
    for row, components in zip(billable_rows, get_option_components(billable_rows)):
        desc_parts = [row.item_name or row.item_code]
        if row.options_summary:
            desc_parts.append(f"Opciones: {row.options_summary}")
        if row.note:
            desc_parts.append(f"Nota: {row.note}")
        item_entry = {
            "item_code": row.item_code,
            "item_name": row.item_name,
            "description": " | ".join(desc_parts),
            "qty": flt(row.qty),
            "uom": row.uom,
            "rate": flt(row.rate, 2),
            "price_list_rate": flt(row.base_rate + row.options_rate, 2),
            "discount_percentage": flt(row.discount_percentage, 2),
            **line_defaults,
        }
        invoice_items.append(item_entry)
        # Combo choices and extras go at zero so the native invoice moves (and reverts) their stock.
        for component in components:
            invoice_items.append({
                "item_code": component.item_code,
                "item_name": component.item_name,
                "description": component.description,
                "qty": component.qty,
                "uom": component.uom,
                "rate": 0,
                "price_list_rate": 0,
                "discount_percentage": 0,
                **line_defaults,
            })

    if not invoice_items:
        frappe.throw(_("No hay productos activos por facturar en esta cuenta."))
    return invoice_items


def _service_charge_rows(doc, prof_doc, cost_center):
    """The tip goes to the invoice as an Actual charge on the profile's tip account."""
    service_taxes = []
    if doc.tip_amount > 0:
        service_taxes.append({
            "charge_type": "Actual",
            "account_head": _resolve_tip_account(prof_doc),
            "description": "Servicio sugerido / Propina",
            "tax_amount": flt(doc.tip_amount, 2),
            "cost_center": cost_center,
        })
    return service_taxes


def _build_payment_rows(payments, prof_doc, company):
    """Keep the payments above zero, only with methods enabled at this till; certificates are scanned, not typed."""
    from restaurant.checkout.gift_certificates import GIFT_CERT_MOP_NAME

    enabled_mops = {row.mode_of_payment for row in prof_doc.payments if row.mode_of_payment}
    parsed_payments = frappe.parse_json(payments) if isinstance(payments, str) else payments
    payment_rows = []
    if not isinstance(parsed_payments, list):
        return payment_rows
    for p in parsed_payments:
        if isinstance(p, dict) and p.get("mode_of_payment") and flt(p.get("amount")) > 0:
            mop = p["mode_of_payment"]
            if mop == GIFT_CERT_MOP_NAME:
                frappe.throw(_("Escanea el código para aplicar un Certificado de Regalo."))
            if mop not in enabled_mops:
                frappe.throw(
                    _("El método de pago '{0}' no está habilitado para este Punto de Venta.").format(mop),
                    frappe.PermissionError,
                )
            acc = _resolve_payment_account(mop, company)
            payment_rows.append({
                "mode_of_payment": mop,
                "amount": flt(p["amount"], 2),
                "account": acc,
            })
    return payment_rows


def _billing_opening_shift(doc, active_shift_info, company):
    """Prefer the billing cashier's open shift so orders from closed shifts reconcile in the current closing count."""
    if active_shift_info:
        _check_order_company(doc, active_shift_info["company"])
        return active_shift_info.get("name") or ""
    if doc.pos_opening_shift:
        shift_row = frappe.db.get_value(
            "POS Opening Shift",
            doc.pos_opening_shift,
            ["name", "status", "docstatus", "company"],
            as_dict=True,
        )
        if shift_row and shift_row.company == company and shift_row.status == "Open" and cint(shift_row.docstatus) == 1:
            return shift_row.name
    return ""


def _apply_taxes_and_exoneration(
    si_payload, si_meta, doc, company, pos_profile, tax_category, custom_orden_compra_exenta,
    custom_constancia_exonerado, custom_carnet_diplomatico, custom_registro_sag,
):
    """Set the native tax templates for the customer's tax category and the SAR exoneration fields."""
    from restaurant.catalog.taxes import resolve_item_tax_template, resolve_sales_tax_template

    invoice_items = si_payload["items"]
    cust_meta = frappe.get_meta("Customer")
    cust_lookup_fields = ["tax_category"] if cust_meta.has_field("tax_category") else []
    for exo_f in (
        "custom_subtipo_exonerado",
        "custom_constancia_exonerado",
        "custom_carnet_diplomatico",
        "custom_registro_sag",
    ):
        if cust_meta.has_field(exo_f):
            cust_lookup_fields.append(exo_f)
    cust_info = (
        frappe.db.get_value("Customer", doc.customer, cust_lookup_fields, as_dict=True)
        if doc.customer and cust_lookup_fields
        else {}
    ) or {}
    resolved_tax_category = cstr(tax_category or cust_info.get("tax_category") or "Contribuyente").strip()
    if si_meta.has_field("tax_category"):
        si_payload["tax_category"] = resolved_tax_category

    is_exonerated = resolved_tax_category.upper() == "EXONERADO"
    si_payload["taxes_and_charges"] = resolve_sales_tax_template(
        company,
        pos_profile=pos_profile,
        customer=doc.customer,
        tax_category=resolved_tax_category,
        posting_date=si_payload["posting_date"],
    )
    for item_entry in invoice_items:
        item_tpl = resolve_item_tax_template(
            item_entry["item_code"],
            company,
            tax_category=None if is_exonerated else resolved_tax_category,
            posting_date=si_payload["posting_date"],
        )
        if item_tpl:
            item_entry["item_tax_template"] = item_tpl
    exo_values = {
        "custom_subtipo_exonerado": cstr(cust_info.get("custom_subtipo_exonerado") or "").strip() if is_exonerated else "",
        "custom_orden_compra_exenta": cstr(custom_orden_compra_exenta or "").strip() if is_exonerated else "",
        "custom_constancia_exonerado": cstr(custom_constancia_exonerado or cust_info.get("custom_constancia_exonerado") or "").strip() if is_exonerated else "",
        "custom_carnet_diplomatico": cstr(custom_carnet_diplomatico or cust_info.get("custom_carnet_diplomatico") or "").strip() if is_exonerated else "",
        "custom_registro_sag": cstr(custom_registro_sag or cust_info.get("custom_registro_sag") or "").strip() if is_exonerated else "",
    }
    for exo_field, exo_val in exo_values.items():
        if si_meta.has_field(exo_field):
            si_payload[exo_field] = exo_val
    return resolved_tax_category


def _apply_restaurant_fields(si_payload, si_meta, doc, loyalty_points):
    """Link the invoice to its order, table, service type, waiter and cashier, and redeem loyalty points."""
    for r_field, r_val in (
        ("restaurant_order", doc.name),
        ("restaurant_order_number", cstr(doc.order_name or doc.name)),
        ("restaurant_table_label", cstr(doc.table_label or "")),
        ("restaurant_service_type", cstr(doc.service_type or "")),
        ("restaurant_waiter_name", cstr(doc.waiter_name or "")),
    ):
        if si_meta.has_field(r_field):
            si_payload[r_field] = r_val

    if si_meta.has_field("cashier"):
        si_payload["cashier"] = frappe.session.user
    if si_meta.has_field("redeem_loyalty_points") and flt(loyalty_points) > 0:
        si_payload["redeem_loyalty_points"] = 1
        si_payload["loyalty_points"] = cint(loyalty_points)


def _check_payments_cover_total(si, prof_doc, company, grand_total):
    """The payments must cover the total, only cash gives change, and a zero total takes no money."""
    expected_paid_due = flt(si.rounded_total if not cint(si.disable_rounded_total) else grand_total, 2)
    total_paid = sum(flt(p.amount) for p in si.payments)
    total_paid_cents = round(flt(total_paid, 2) * 100)
    expected_due_cents = round(flt(expected_paid_due, 2) * 100)
    if total_paid_cents < expected_due_cents:
        frappe.throw(
            _("El monto total pagado ({0:.2f}) es menor al total por cobrar ({1:.2f}).").format(
                flt(total_paid, 2), flt(expected_paid_due, 2)
            )
        )

    _check_change_is_paid_in_cash(si.payments, total_paid_cents - expected_due_cents)

    if expected_due_cents == 0 and total_paid_cents > 0:
        frappe.throw(_("Una factura con total cero no admite un importe recibido."))
    if not si.payments and expected_due_cents == 0:
        # ERPNext requires a payment row even when the invoice has no amount due.
        zero_payment = next((row for row in prof_doc.payments if cint(row.default)), None)
        zero_payment = zero_payment or next(iter(prof_doc.payments), None)
        if not zero_payment:
            frappe.throw(_("Configura un método de pago en el perfil de Punto de Venta."))
        si.append("payments", {
            "mode_of_payment": zero_payment.mode_of_payment,
            "amount": 0,
            "account": _resolve_payment_account(zero_payment.mode_of_payment, company),
        })


def _serialize_invoice(si, doc, prof_doc):
    """The invoice data the POS needs to print the SAR ticket."""
    from restaurant.checkout.sar_format import format_lempiras_in_words

    return {
        "name": si.name,
        "posting_date": str(si.posting_date),
        "posting_time": cstr(si.get("posting_time") or ""),
        "customer": si.customer,
        "customer_name": si.customer_name,
        "tax_id": si.tax_id or "",
        "tax_category": cstr(si.get("tax_category") or "Contribuyente"),
        "custom_orden_compra_exenta": cstr(si.get("custom_orden_compra_exenta") or ""),
        "custom_constancia_exonerado": cstr(si.get("custom_constancia_exonerado") or ""),
        "custom_carnet_diplomatico": cstr(si.get("custom_carnet_diplomatico") or ""),
        "custom_registro_sag": cstr(si.get("custom_registro_sag") or ""),
        "company": si.company,
        "company_tax_id": cstr(si.company_tax_id),
        "cai": cstr(si.cai),
        "due_date_cai": cstr(si.due_date_cai),
        "authorized_range": cstr(si.get("authorized_range")),
        "prefix": cstr(si.get("naming_series")) or prof_doc.prefix,
        "print_format": (prof_doc.print_format if prof_doc and prof_doc.print_format else "Ticket"),
        "net_total": flt(si.net_total, 2),
        "discount_amount": flt(si.get("discount_amount"), 2),
        "taxed_amount_15": flt(si.get("taxed_amount_15"), 2),
        "isv_15": flt(si.get("isv_15"), 2),
        "taxed_amount_18": flt(si.get("taxed_amount_18"), 2),
        "isv_18": flt(si.get("isv_18"), 2),
        "exempt_amount": flt(si.get("exempt_amount"), 2),
        "exonerated_amount": flt(si.get("exonerated_amount"), 2),
        "tip_amount": flt(doc.tip_amount, 2),
        "grand_total": flt(si.grand_total, 2),
        "paid_amount": flt(si.paid_amount, 2),
        "change_amount": flt(si.change_amount, 2),
        "in_words": format_lempiras_in_words(si.grand_total),
    }
