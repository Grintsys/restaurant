# Copyright (c) 2026, Grintsys and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import cint


class RestaurantOrderPreset(Document):
    def validate(self):
        # The POS opens new accounts with the default preset, and orders only accept enabled presets.
        if cint(self.is_default) and not cint(self.enabled):
            frappe.throw(
                _("Un tipo de orden deshabilitado no puede ser el tipo por defecto. Marca otro tipo como por defecto antes de deshabilitarlo.")
            )

    def on_update(self):
        if self.is_default:
            # Only one default preset allowed
            frappe.db.sql(
                "UPDATE `tabRestaurant Order Preset` SET is_default = 0 WHERE name != %s",
                self.name or "",
            )
