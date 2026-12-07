"""Shared validation and conversion helpers for the Restaurant app."""

import io
from decimal import Decimal, InvalidOperation
from pathlib import PurePosixPath
from urllib.parse import unquote, urlsplit

import frappe
from frappe import _
from frappe.utils import cstr
from PIL import Image


def parse_whole_number(value, label, minimum=0):
	"""Validate and return an integer within [minimum, 2147483647]."""
	try:
		number = Decimal(str(value))
		if isinstance(value, bool) or not number.is_finite() or number != number.to_integral_value():
			raise InvalidOperation
		if number < minimum or number > 2147483647:
			raise InvalidOperation
	except (InvalidOperation, TypeError, ValueError):
		frappe.throw(_("{0} debe ser un número entero mayor o igual a {1}.").format(label, minimum))
	return int(number)


def validate_bool_flag(value, label, allow_none=False):
	"""Validate a Frappe Check flag (0/1/bool) and return 0 or 1."""
	if allow_none and value is None:
		return 0
	if value not in (0, 1, "0", "1", False, True):
		frappe.throw(_("El valor de {0} no es válido.").format(label))
	return int(value)


def check_readable_link(doctype, name):
	"""Verify read/select and User Permission access to a linked document."""
	doc = frappe.get_doc(doctype, name)
	allowed = frappe.has_permission(doctype, "read", doc=doc)
	if doctype in ("Branch", "Employee"):
		allowed = allowed or frappe.has_permission(doctype, "select", doc=doc)
	if not allowed or not frappe.permissions.has_user_permission(doc):
		frappe.throw(_("No tienes permiso para seleccionar ese registro."), frappe.PermissionError)
	return doc


# Allowed upload extensions and the real image format each one must contain.
ALLOWED_IMAGE_FORMATS = {
	".jpg": "JPEG",
	".jpeg": "JPEG",
	".png": "PNG",
	".gif": "GIF",
	".webp": "WEBP",
}


def validate_image_upload(file_url):
	"""Validate an image already uploaded to this site.

	The size limit is enforced natively by Frappe when the file is saved
	(File.check_max_file_size), so it is not repeated here. This adds what Frappe
	does not check: the real file content must be an image whose format matches
	its extension, so a program renamed to .png is rejected.
	"""
	parsed = urlsplit(cstr(file_url))
	path = unquote(parsed.path)
	if (
		parsed.scheme or parsed.netloc or parsed.query or parsed.fragment
		or not path.startswith(("/files/", "/private/files/"))
		or ".." in PurePosixPath(path).parts
	):
		frappe.throw(_("Selecciona una imagen cargada en este sitio."))
	file_name = frappe.db.get_value("File", {"file_url": file_url}, "name")
	if not file_name:
		frappe.throw(_("La imagen seleccionada no existe en los archivos del sitio."))
	image_file = check_readable_link("File", file_name)
	extension = PurePosixPath(cstr(image_file.file_name)).suffix.lower()
	expected_format = ALLOWED_IMAGE_FORMATS.get(extension)
	if not expected_format:
		frappe.throw(_("Selecciona una imagen JPG, PNG, GIF o WEBP."))
	try:
		with open(image_file.get_full_path(), "rb") as stored_file:
			content = stored_file.read()
		with Image.open(io.BytesIO(content)) as image:
			real_format = image.format
			image.verify()
	except (OSError, SyntaxError, ValueError, Image.DecompressionBombError):  # includes UnidentifiedImageError
		frappe.throw(_("El archivo seleccionado no es una imagen válida."))
	if real_format != expected_format:
		frappe.throw(_("El contenido de la imagen no coincide con su extensión."))
