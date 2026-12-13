from frappe.model.document import Document

from restaurant.pos_settings.commands import validate_command


class RestaurantCommand(Document):
    def validate(self):
        validate_command(self)
