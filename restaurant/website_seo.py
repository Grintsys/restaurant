"""Native Frappe SEO, Open Graph, and robots.txt defaults for public pages."""

import frappe

DEFAULT_TITLE = "LEAF Restaurante"
DEFAULT_DESCRIPTION = (
    "Administra tu restaurante desde el primer pedido hasta el cierre de caja: "
    "salón y mesas, cocina KDS, caja fiscal SAR y reportes en vivo."
)
DEFAULT_FAVICON = "/assets/frappe/images/leaf.ico"
OG_IMAGE_PATH = "/assets/restaurant/images/restaurant-og.png"

DEFAULT_ROBOTS_TXT = "\n".join([
    "User-agent: *",
    "Allow: /restaurant-welcome",
    "Allow: /privacidad",
    "Allow: /tarjeta-social",
    "Allow: /presentacion",
    "Allow: /manual",
    "Disallow: /app",
    "Disallow: /api",
    "Disallow: /desk",
    "Disallow: /files",
    "Disallow: /private",
    "",
])


def apply_website_context(context):
    """Populate SEO and Open Graph metatags using Frappe's native meta_block.html."""
    if not context:
        return

    metatags = dict(context.get("metatags") or {})
    page_title = (context.get("title") or "").strip()
    # Frappe runs this hook after filling these tags with the plain page title and "article".
    if metatags.get("og:title") == page_title:
        del metatags["og:title"]
    if metatags.get("og:type") == "article" and not context.get("published_on"):
        del metatags["og:type"]

    if page_title and page_title.lower() not in ("login", "home", "inicio"):
        og_title = f"{page_title} — LEAF Restaurante"
    else:
        og_title = f"{DEFAULT_TITLE} — Una operación conectada"
    if page_title == "Login":
        context["title"] = f"Iniciar sesión — {DEFAULT_TITLE}"

    description = (metatags.get("description") or "").strip() or DEFAULT_DESCRIPTION
    og_image = (metatags.get("og:image") or "").strip()
    if not og_image:
        og_image = frappe.utils.get_url(OG_IMAGE_PATH)

    metatags.setdefault("description", description)
    metatags.setdefault("og:title", og_title)
    metatags.setdefault("og:description", description)
    metatags.setdefault("og:image", og_image)
    metatags.setdefault("og:type", "website")
    metatags.setdefault("og:locale", "es_HN")

    context["metatags"] = metatags
    if not context.get("favicon"):
        context["favicon"] = DEFAULT_FAVICON


def ensure_website_seo_settings():
    """Idempotently populate robots.txt and favicon on Frappe's Website Settings."""
    if not frappe.db.exists("DocType", "Website Settings"):
        return

    current_robots = (frappe.db.get_single_value("Website Settings", "robots_txt") or "").strip()
    if not current_robots:
        frappe.db.set_single_value("Website Settings", "robots_txt", DEFAULT_ROBOTS_TXT)

    current_favicon = (frappe.db.get_single_value("Website Settings", "favicon") or "").strip()
    if not current_favicon:
        frappe.db.set_single_value("Website Settings", "favicon", DEFAULT_FAVICON)
