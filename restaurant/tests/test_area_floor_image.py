"""Custom image used as the floor background of a Restaurant Area (form, floor map and POS)."""

import io
from uuid import uuid4

import frappe
from frappe.tests.utils import FrappeTestCase
from PIL import Image

from restaurant.tables.location import get_editor_context, save_location
from restaurant.orders.serialization import _get_areas_with_live_tables
from restaurant.tables.table_management import get_map_context, save_area_map


def make_png_bytes():
    buffer = io.BytesIO()
    Image.new("RGB", (8, 4), "#8B5A2B").save(buffer, format="PNG")
    return buffer.getvalue()


class TestAreaFloorImage(FrappeTestCase):
    def setUp(self):
        super().setUp()
        original_user = frappe.session.user
        frappe.set_user("Administrator")
        self.addCleanup(frappe.set_user, original_user)
        frappe.db.savepoint("area_floor_image")
        self.addCleanup(frappe.db.rollback, save_point="area_floor_image")

        self.company = frappe.db.get_value("Company", {}, "name")
        self.suffix = uuid4().hex[:8]
        self.branch = frappe.get_doc({"doctype": "Branch", "branch": "_Test Piso " + self.suffix}).insert().name

    def make_private_image(self):
        file_doc = frappe.get_doc({
            "doctype": "File", "file_name": f"piso_{self.suffix}.png",
            "content": make_png_bytes(), "is_private": 1,
        }).insert(ignore_permissions=True)
        # The rollback undoes the row, but the file on disk must be removed explicitly.
        self.addCleanup(self.remove_file, file_doc.get_full_path())
        return file_doc

    @staticmethod
    def remove_file(path):
        import os
        if os.path.exists(path):
            os.remove(path)

    def make_payload(self, **values):
        payload = get_editor_context()["doc"]
        payload.update({
            "area_name": "_Test Piso " + self.suffix, "branch": self.branch,
            "capacity": 20, "status": "Activa", "icon": "Salón",
        })
        payload.update(values)
        return payload

    def test_custom_image_background_requires_an_image(self):
        with self.assertRaises(frappe.ValidationError):
            save_location(self.make_payload(floor_background="Imagen propia"))

    def test_area_saves_custom_image_and_links_the_file_to_the_area(self):
        image = self.make_private_image()
        saved = save_location(self.make_payload(floor_background="Imagen propia", image=image.file_url))
        self.assertEqual(saved.floor_background, "Imagen propia")
        self.assertEqual(saved.image, image.file_url)
        attached = frappe.db.get_value("File", image.name, ["attached_to_doctype", "attached_to_name"], as_dict=True)
        self.assertEqual(attached.attached_to_doctype, "Restaurant Area")
        self.assertEqual(attached.attached_to_name, saved.name)

    def test_floor_map_and_pos_receive_the_image(self):
        image = self.make_private_image()
        saved = save_location(self.make_payload(floor_background="Imagen propia", image=image.file_url))
        self.assertEqual(get_map_context(saved.name)["area"]["floor_image"], image.file_url)
        if not self.company:
            self.skipTest("POS payload check needs a Company")
        areas = _get_areas_with_live_tables(branch=self.branch, company=self.company)
        pos_area = next(area for area in areas if area["name"] == saved.name)
        self.assertEqual(pos_area["floor_background"], "Imagen propia")
        self.assertEqual(pos_area["floor_image"], image.file_url)

    def test_floor_map_cannot_choose_custom_image_without_an_image(self):
        saved = save_location(self.make_payload(floor_background="Madera cálida"))
        with self.assertRaises(frappe.ValidationError):
            save_area_map(saved.name, floor_background="Imagen propia", elements="[]")

    def test_external_image_url_is_rejected(self):
        with self.assertRaises(frappe.ValidationError):
            save_location(self.make_payload(
                floor_background="Imagen propia", image="https://example.com/piso.png",
            ))
