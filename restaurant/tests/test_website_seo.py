"""Tests for native Frappe SEO, Open Graph, robots.txt, custom 404, and PWA shell assets."""

import importlib
import json
import os
import re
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


    def test_product_presentation_is_a_self_contained_page_with_the_course_sections(self):
        path = os.path.join(frappe.get_app_path("restaurant"), "www", "presentacion.html")
        with open(path, encoding="utf-8") as handle:
            html = handle.read()

        sections = ["problema", "solucion", "funcionalidades", "arquitectura", "tecnologias", "manual", "cliente", "autor"]
        for section in sections:
            self.assertIn(f'<section id="{section}"', html)
        self.assertGreaterEqual(html.count("<svg"), 3)
        self.assertIn("LEARN-CAP-57D6DFA7", html)
        self.assertIn("https://demo.grintsys.com", html)
        self.assertIn("https://github.com/SOLFAHSA/restaurant", html)
        # Self-contained: only its own inline script; no external scripts, styles, fonts or images; Jinja must not touch it.
        for forbidden in ("<script src", 'rel="stylesheet"', "@import", "fonts.g", 'src="http', "{{", "{%", "{#"):
            self.assertNotIn(forbidden, html)

    def test_user_manual_page_renders_the_repository_manual_with_app_images(self):
        manual_page = importlib.import_module("restaurant.www.manual")
        context = frappe._dict()
        manual_page.get_context(context)

        html = context.manual_html
        self.assertIn('id="2-perfil-rol-mesero"', html)
        self.assertNotIn("../restaurant/public/", html)
        sources = re.findall(r'src="/assets/restaurant/(images/manual/[^"]+)"', html)
        self.assertGreater(len(sources), 0)
        public_path = os.path.join(frappe.get_app_path("restaurant"), "public")
        for source in sources:
            self.assertTrue(os.path.exists(os.path.join(public_path, source)), source)
        # Every table-of-contents entry must jump to a heading of the page.
        for chapter in context.toc_groups:
            for item in [chapter, *chapter["children"]]:
                self.assertIn(f'id="{item["anchor"]}"', html)
        self.assertEqual(context.toc_groups[1]["number"], "1")
        self.assertTrue(context.toc_groups[1]["children"])
        # Icons are drawn as the POS draws them, not left as plain characters.
        self.assertIn('class="lm-ico is-svg"', html)
        for character in ("☰", "🛍", "⇧", "🗑"):
            self.assertNotIn(character, html)
        self.assertIn("Allow: /manual", DEFAULT_ROBOTS_TXT)

    def test_manual_anchors_match_the_links_written_in_the_markdown(self):
        manual_page = importlib.import_module("restaurant.www.manual")
        self.assertEqual(manual_page.github_slug("2. Perfil rol mesero"), "2-perfil-rol-mesero")
        self.assertEqual(
            manual_page.github_slug("1. Para todos: entrar, instalar la app y salir"),
            "1-para-todos-entrar-instalar-la-app-y-salir",
        )
        self.assertEqual(manual_page.github_slug("7. Perfil rol dueño o administrador"), "7-perfil-rol-dueño-o-administrador")

    def test_manual_shows_each_role_only_its_own_chapters(self):
        manual_page = importlib.import_module("restaurant.www.manual")
        with open(manual_page.manual_path(), encoding="utf-8") as handle:
            source = handle.read()

        def chapters(roles):
            markdown_text, label = manual_page.build_manual(source, roles)
            return [number for number, _, _ in manual_page.split_chapters(markdown_text)[1]], label

        # Frappe adds Guest and All to every signed-in user; they must not open the whole manual.
        self.assertEqual(chapters(["Restaurant User", "All", "Guest"]), ([2], "Mesero"))
        self.assertEqual(chapters(["Restaurant User", "Restaurant Cashier"]), ([4], "Cajero"))
        self.assertEqual(chapters(["Restaurant Cashier", "Restaurant Direct Cashier"]), ([4, 5], "Cajero de mostrador"))
        self.assertEqual(chapters(["Restaurant Manager", "Restaurant User"]), ([6], "Gerente o supervisor"))
        self.assertEqual(chapters(["Restaurant Manager", "Restaurant User", "Accounts User", "Accounts Manager"]),
                         ([6], "Gerente o supervisor"))
        self.assertEqual(chapters(["System Manager"]), ([1, 2, 3, 4, 5, 6, 7, 8], None))
        self.assertEqual(chapters([]), ([1, 2, 3, 4, 5, 6, 7, 8], None))

        waiter_html, _ = manual_page.render_manual(manual_page.build_manual(source, ["Restaurant User"])[0])
        self.assertNotIn('id="4-perfil-rol-cajero"', waiter_html)
        self.assertIn('class="lm-legend"', waiter_html)
        self.assertIn('class="lm-fig"', waiter_html)

        cashier_html, _ = manual_page.render_manual(manual_page.build_manual(source, ["Restaurant Cashier"])[0])
        for topic in ("43-abrir-la-caja", "46-la-pantalla-de-pago", "413-arqueo-de-caja", "414-cerrar-la-caja-registradora", "417-clientes"):
            self.assertIn(f'id="{topic}"', cashier_html)
        self.assertNotIn('id="2-perfil-rol-mesero"', cashier_html)
        # A chapter served alone must not link to another chapter that the reader cannot see.
        for role_html in (waiter_html, cashier_html):
            for anchor in re.findall(r'href="#([^"]+)"', role_html):
                self.assertIn(f'id="{anchor}"', role_html)


if __name__ == "__main__":
    unittest.main()
