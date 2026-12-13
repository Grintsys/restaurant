"""Every Restaurant DocType must show a Spanish name in lists, buttons and breadcrumbs."""

import csv
import json
from pathlib import Path

from frappe.tests.utils import FrappeTestCase

APP_DIR = Path(__file__).resolve().parents[1]


class TestSpanishDocTypeNames(FrappeTestCase):
    def test_every_doctype_has_a_spanish_name(self):
        with open(APP_DIR / "translations" / "es.csv", encoding="utf-8") as source:
            translations = {row[0]: row[1] for row in csv.reader(source) if len(row) >= 2}
        doctypes = sorted(
            json.loads(path.read_text(encoding="utf-8"))["name"]
            for path in (APP_DIR / "restaurant" / "doctype").glob("*/*.json")
            if json.loads(path.read_text(encoding="utf-8")).get("doctype") == "DocType"
        )
        self.assertTrue(doctypes)
        missing = [name for name in doctypes if not translations.get(name, "").strip()]
        self.assertEqual(missing, [], "Agrega su nombre en español a restaurant/translations/es.csv")
