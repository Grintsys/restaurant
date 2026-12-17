"""Tests for native Frappe SEO, Open Graph, robots.txt, custom 404, and PWA shell assets."""

import importlib
import json
import os
import unittest

import frappe
from frappe.tests.utils import FrappeTestCase
from frappe.website.website_components.metatags import MetaTags

from restaurant.website_seo import (
    DEFAULT_DESCRIPTION,
    DEFAULT_ROBOTS_TXT,
    OG_IMAGE_PATH,
    apply_website_context,
    ensure_website_seo_settings,
)

page_404 = importlib.import_module("restaurant.www.404")


class TestWebsiteSeoAndPwa(FrappeTestCase):
    def test_apply_website_context_sets_description_and_open_graph(self):
        context = frappe._dict({"title": "Login"})
        apply_website_context(context)

        metatags = context["metatags"]
        self.assertGreaterEqual(len(metatags["description"]), 40)
        self.assertEqual(metatags["description"], DEFAULT_DESCRIPTION)
        self.assertEqual(metatags["og:title"], "LEAF Restaurante — Una operación conectada")
        self.assertEqual(metatags["og:description"], DEFAULT_DESCRIPTION)
        self.assertIn(OG_IMAGE_PATH, metatags["og:image"])
        self.assertEqual(metatags["og:locale"], "es_HN")
        self.assertTrue(bool(context.get("favicon")))

    def test_login_replaces_the_tags_frappe_already_filled(self):
        context = frappe._dict({"title": "Login"})
        context["metatags"] = MetaTags("login", context).tags
        self.assertEqual(context["metatags"]["og:title"], "Login")
        apply_website_context(context)
        self.assertEqual(context["metatags"]["og:title"], "LEAF Restaurante — Una operación conectada")
        self.assertEqual(context["metatags"]["og:type"], "website")
        self.assertEqual(context["title"], "Iniciar sesión — LEAF Restaurante")

    def test_welcome_shares_an_absolute_image(self):
        path = os.path.join(frappe.get_app_path("restaurant"), "www", "restaurant-welcome.html")
        with open(path, encoding="utf-8") as handle:
            html = frappe.render_template(handle.read(), {})
        self.assertIn(f'<meta property="og:image" content="{frappe.utils.get_url(OG_IMAGE_PATH)}">', html)

    def test_apply_website_context_preserves_existing_page_metatags(self):
        context = frappe._dict({
            "title": "Política de privacidad",
            "metatags": {"description": "Descripción propia de la página de privacidad del sistema."},
        })
        apply_website_context(context)
        self.assertEqual(
            context["metatags"]["description"],
            "Descripción propia de la página de privacidad del sistema.",
        )
        self.assertEqual(context["metatags"]["og:title"], "Política de privacidad — LEAF Restaurante")

    def test_service_worker_covers_the_pos_offline_without_storing_pages(self):
        path = os.path.join(frappe.get_app_path("restaurant"), "www", "sw.js")
        with open(path, encoding="utf-8") as handle:
            source = handle.read()
        self.assertNotIn('startsWith("/app")', source)
        self.assertIn('startsWith("/api/")', source)
        self.assertNotIn("cache.put", source)

    def test_custom_404_sets_http_404_and_spanish_template(self):
        context = frappe._dict()
        page_404.get_context(context)
        self.assertEqual(context.http_status_code, 404)
        self.assertEqual(context.no_cache, 1)

        html_path = os.path.join(frappe.get_app_path("restaurant"), "www", "404.html")
        with open(html_path, encoding="utf-8") as handle:
            html = handle.read()
        self.assertIn("No encontramos", html)
        self.assertIn("esta página.", html)
        self.assertIn('href="/restaurant-welcome"', html)

    def test_ensure_website_seo_settings_populates_robots_txt_idempotently(self):
        original_robots = frappe.db.get_single_value("Website Settings", "robots_txt")
        original_favicon = frappe.db.get_single_value("Website Settings", "favicon")
        try:
            frappe.db.set_single_value("Website Settings", "robots_txt", "")
            ensure_website_seo_settings()
            stored = frappe.db.get_single_value("Website Settings", "robots_txt")
            self.assertIn("User-agent: *", stored)
            self.assertIn("Disallow: /app", stored)
            self.assertIn("Disallow: /api", stored)
            self.assertIn("Disallow: /desk", stored)
            self.assertEqual(stored, DEFAULT_ROBOTS_TXT)
        finally:
            frappe.db.set_single_value("Website Settings", "robots_txt", original_robots)
            frappe.db.set_single_value("Website Settings", "favicon", original_favicon)

    def test_og_image_and_pwa_assets_exist(self):
        app_path = frappe.get_app_path("restaurant")
        expected_files = [
            os.path.join(app_path, "public", "images", "restaurant-og.png"),
            os.path.join(app_path, "public", "images", "pwa-icon-192.png"),
            os.path.join(app_path, "public", "images", "pwa-icon-512.png"),
            os.path.join(app_path, "public", "images", "apple-touch-icon-180.png"),
            os.path.join(app_path, "public", "manifest.json"),
            os.path.join(app_path, "www", "sw.js"),
            os.path.join(app_path, "www", "offline.html"),
        ]
        for file_path in expected_files:
            self.assertTrue(os.path.isfile(file_path), f"Falta archivo requerido: {file_path}")

        with open(os.path.join(app_path, "public", "manifest.json"), encoding="utf-8") as handle:
            manifest = json.load(handle)
        self.assertEqual(manifest["display"], "standalone")
        self.assertEqual({icon["sizes"] for icon in manifest["icons"]}, {"192x192", "512x512"})

        with open(os.path.join(app_path, "www", "sw.js"), encoding="utf-8") as handle:
            sw = handle.read()
        self.assertIn('"/api/"', sw)
        self.assertIn("OFFLINE_URL", sw)


if __name__ == "__main__":
    unittest.main()
