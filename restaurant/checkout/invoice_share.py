"""Public link to a Sales Invoice, shared by its QR code, WhatsApp and email.

The link reuses the share key and the guest PDF endpoint that Grintsys ERPNext already
provides for its "Compartir" button, so there is a single way to open an invoice from outside.
"""

from urllib.parse import urlencode

import frappe
import pyqrcode
from erpnext.accounts.doctype.sales_invoice.share_invoice import get_document_share_key

from restaurant.checkout.sar_format import DEFAULT_INVOICE_FORMAT

PDF_ENDPOINT = "/api/method/erpnext.accounts.doctype.sales_invoice.share_invoice.download_pdf"


def get_invoice_print_format(doc):
    """The format the till prints, so the shared copy looks like the paper one."""
    till_format = frappe.db.get_value("POS Profile", doc.pos_profile, "print_format") if doc.get("pos_profile") else None
    return till_format or DEFAULT_INVOICE_FORMAT


def get_public_invoice_url(doc):
    if isinstance(doc, str):
        doc = frappe.get_doc("Sales Invoice", doc)
    query = urlencode({
        "doctype": doc.doctype,
        "name": doc.name,
        "format": get_invoice_print_format(doc),
        "no_letterhead": 1,
        "key": get_document_share_key(doc),
    })
    return frappe.utils.get_url(f"{PDF_ENDPOINT}?{query}")


def get_invoice_qr(doc):
    """PNG data URI of a QR code that opens the invoice PDF; used by the QR print format."""
    if not doc.get("name") or doc.get("__islocal"):
        return ""
    qr = pyqrcode.create(get_public_invoice_url(doc), error="M")
    return "data:image/png;base64," + qr.png_as_base64_str(scale=3, quiet_zone=2)
