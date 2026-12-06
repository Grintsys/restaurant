"""Uploaded image validation: the real content must match an allowed image format."""

import io
from uuid import uuid4

import frappe
from frappe.tests.utils import FrappeTestCase
from PIL import Image

from restaurant.utils import validate_image_upload


def make_image_bytes(image_format):
    buffer = io.BytesIO()
    Image.new("RGB", (4, 4), "#22C55E").save(buffer, format=image_format)
    return buffer.getvalue()


class TestFileUploadSecurity(FrappeTestCase):
    def setUp(self):
        self.original_user = frappe.session.user
        frappe.set_user("Administrator")
        self.created_files = []

    def tearDown(self):
        for name in self.created_files:
            frappe.delete_doc("File", name, force=True, ignore_permissions=True)
        frappe.set_user(self.original_user)

    def make_file(self, file_name, content, is_private=0):
        file_doc = frappe.get_doc({
            "doctype": "File",
            "file_name": f"{uuid4().hex[:8]}_{file_name}",
            "content": content,
            "is_private": is_private,
        }).insert(ignore_permissions=True)
        self.created_files.append(file_doc.name)
        return file_doc.file_url

    def assert_fake_image_is_blocked(self, file_name, content, message):
        """A fake image must never end up accepted.

        Frappe itself re-reads .jpg files when saving them (EXIF stripping) and fails on
        fakes, so the upload may already be rejected natively. Any other fake is stored,
        and then our validation must reject it.
        """
        try:
            url = self.make_file(file_name, content)
        except Exception:
            return
        with self.assertRaisesRegex(frappe.ValidationError, message):
            validate_image_upload(url)

    def test_real_png_with_png_extension_is_accepted(self):
        url = self.make_file("foto.png", make_image_bytes("PNG"))
        validate_image_upload(url)

    def test_real_jpeg_is_accepted_with_jpg_and_jpeg_extensions(self):
        validate_image_upload(self.make_file("foto.jpg", make_image_bytes("JPEG")))
        validate_image_upload(self.make_file("foto.jpeg", make_image_bytes("JPEG")))

    def test_private_image_is_accepted(self):
        url = self.make_file("privada.png", make_image_bytes("PNG"), is_private=1)
        validate_image_upload(url)

    def test_executable_renamed_as_png_is_rejected(self):
        self.assert_fake_image_is_blocked(
            "virus.png", b"MZ\x90\x00\x03\x00\x00\x00 fake windows program", "no es una imagen válida"
        )

    def test_plain_text_renamed_as_png_is_rejected(self):
        self.assert_fake_image_is_blocked("texto.png", b"esto no es una imagen", "no es una imagen válida")

    def test_html_with_script_renamed_as_jpg_is_rejected(self):
        self.assert_fake_image_is_blocked(
            "pagina.jpg", b"<html><script>alert(1)</script></html>", "no es una imagen válida"
        )

    def test_png_content_with_gif_extension_is_rejected(self):
        url = self.make_file("engano.gif", make_image_bytes("PNG"))
        with self.assertRaisesRegex(frappe.ValidationError, "no coincide con su extensión"):
            validate_image_upload(url)

    def test_disallowed_extension_is_rejected_even_with_real_image_content(self):
        url = self.make_file("foto.bmp", make_image_bytes("BMP"))
        with self.assertRaisesRegex(frappe.ValidationError, "Selecciona una imagen"):
            validate_image_upload(url)

    def test_external_url_is_rejected(self):
        with self.assertRaisesRegex(frappe.ValidationError, "cargada en este sitio"):
            validate_image_upload("https://example.com/foto.png")

    def test_path_traversal_is_rejected(self):
        with self.assertRaisesRegex(frappe.ValidationError, "cargada en este sitio"):
            validate_image_upload("/files/../site_config.json")

    def test_unknown_file_is_rejected(self):
        with self.assertRaisesRegex(frappe.ValidationError, "no existe en los archivos"):
            validate_image_upload(f"/files/{uuid4().hex}.png")
