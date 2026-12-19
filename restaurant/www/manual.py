"""User manual page: renders docs/manual.md so the repository and the app share one manual.

Signed-in staff only receive the chapter of their own role; guests and administrators see the whole manual.
"""

import os
import re
import unicodedata

import frappe
import markdown2

REPO_URL = "https://github.com/SOLFAHSA/restaurant/blob/feature/modulo-restaurante/"
IMAGE_PREFIX = "../restaurant/public/"
CHAPTER_RE = re.compile(r"^## (\d+)\. (.+)$", re.M)
HEADING_RE = re.compile(r"<h([234])>(.*?)</h\1>", re.S)

# Chapter numbers of docs/manual.md. Each role chapter stands on its own; the counter cashier builds on the cashier one.
ROLE_CHAPTERS = {
    "Restaurant User": (2,),
    "Restaurant Cashier": (4,),
    "Restaurant Direct Cashier": (4, 5),
    "Restaurant Manager": (6,),
}
FULL_MANUAL_ROLES = {"System Manager", "Administrator"}
# A cashier also holds the waiter role: show the most specific chapters only.
ROLE_PRIORITY = ("Restaurant Manager", "Restaurant Direct Cashier", "Restaurant Cashier", "Restaurant User")
ROLE_LABELS = {
    "Restaurant User": "Mesero",
    "Restaurant Cashier": "Cajero",
    "Restaurant Direct Cashier": "Cajero de mostrador",
    "Restaurant Manager": "Gerente o supervisor",
}
# The manual writes each icon as a character so it reads well on GitHub; the page swaps it for the
# drawing the POS and the kitchen screen really show (pos_views.js, restaurant_kds.js).
_STROKE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
_FILL = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'
POS_ICONS = {
    "☰": ("Menú de opciones", _STROKE + '<line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>'),
    "🛍": ("Cocina KDS", _STROKE + '<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>'),
    "⇧": ("Vaciar cuenta", _STROKE + '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>'),
    "🗑": ("Cancelar orden", _FILL + '<path d="M9 3a1 1 0 0 0-1 1v1H4a1 1 0 1 0 0 2h1v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7h1a1 1 0 1 0 0-2h-4V4a1 1 0 0 0-1-1H9zm1 2h4v1h-4V5zm-1 5a1 1 0 1 1 2 0v7a1 1 0 1 1-2 0v-7zm4 0a1 1 0 1 1 2 0v7a1 1 0 1 1-2 0v-7z"/></svg>'),
    "👥": ("Comensales", _FILL + '<path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>'),
    "🕒": ("Tiempo en espera", _STROKE + '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>'),
    # These buttons show a character in the POS itself, so the page draws that same key.
    "⋮": ("Acciones", "⋮"),
    "⌫": ("Borrar", "⌫"),
    "✎": ("Editar", "✎"),
    "🖨": ("Comandar", "🖨"),
    "ⓘ": ("Información", "i"),
}
ICON_RE = re.compile("|".join(map(re.escape, POS_ICONS)))

CALLOUTS = {"Importante": "is-important", "Nota": "is-note", "Consejo": "is-tip", "Atención": "is-warning"}


def manual_path():
    return os.path.join(frappe.get_app_path("restaurant"), "..", "docs", "manual.md")


def github_slug(text):
    """Same anchors GitHub builds, so the manual's own links work in both places."""
    plain = unicodedata.normalize("NFC", re.sub(r"<[^>]+>", "", text)).strip().lower()
    plain = re.sub(r"[^\w\- ]", "", plain)
    return plain.replace(" ", "-")


def split_chapters(source):
    """Return the text before chapter 1 and a list of (number, title, text) for each '## N.' chapter."""
    matches = list(CHAPTER_RE.finditer(source))
    if not matches:
        return source, []
    chapters = []
    for index, match in enumerate(matches):
        end = matches[index + 1].start() if index + 1 < len(matches) else len(source)
        chapters.append((int(match.group(1)), match.group(2).strip(), source[match.start():end]))
    return source[: matches[0].start()], chapters


def chapters_for_roles(roles):
    """(chapter numbers, role label) a user may read, or None for the whole manual."""
    # Frappe gives every user the Guest role too; visitors arrive here with no roles at all.
    roles = set(roles or [])
    if roles & FULL_MANUAL_ROLES or not roles & set(ROLE_CHAPTERS):
        return None
    main_role = next(role for role in ROLE_PRIORITY if role in roles)
    return ROLE_CHAPTERS[main_role], ROLE_LABELS[main_role]


def build_manual(source, roles):
    """Markdown of the chapters the given roles may read, and the label of that role (None: whole manual)."""
    source = re.sub(r"\A# .*\n", "", source, count=1)
    preamble, chapters = split_chapters(source)
    allowed = chapters_for_roles(roles)
    if allowed is None:
        # The page draws its own table of contents; keep the role table that follows the list.
        preamble = re.sub(r"## Contenido\n.*?(?=### )", "", preamble, count=1, flags=re.S)
        return preamble + "".join(text for _, _, text in chapters), None
    numbers, label = allowed
    return "".join(text for number, _, text in chapters if number in numbers), label


def _decorate(html):
    """Turn plain Markdown output into the manual's figures, call-outs and legends."""
    count = 0

    def figure(match):
        nonlocal count
        count += 1
        src, alt = match.group(1), match.group(2)
        return (
            f'<figure class="lm-fig"><button type="button" class="lm-fig-zoom" aria-label="Ampliar: {alt}">'
            f'<img src="{src}" alt="{alt}" loading="lazy"></button>'
            f"<figcaption><span>Figura {count}</span>{alt}</figcaption></figure>"
        )

    html = re.sub(r'<p><img src="([^"]+)" alt="([^"]*)" /></p>', figure, html)
    for word, css in CALLOUTS.items():
        html = re.sub(rf"<blockquote>(\s*<p><strong>{word}:</strong>)", rf'<blockquote class="lm-callout {css}">\1', html)
    for label, css in (("Para qué sirve", "lm-purpose"), ("Resultado", "lm-result"), ("Paso a paso", "lm-steps-label")):
        html = html.replace(f"<p><strong>{label}:</strong>", f'<p class="{css}"><strong>{label}:</strong>')
    # Tables whose first column is a call-out number explain a marked screenshot.
    html = re.sub(r"<table>(\s*<thead>\s*<tr>\s*<th[^>]*>N\.º</th>)", r'<table class="lm-legend">\1', html)
    return html


def _icon(match):
    label, drawing = POS_ICONS[match.group(0)]
    kind = "is-svg" if drawing.startswith("<svg") else ("is-info" if match.group(0) == "ⓘ" else "is-key")
    return f'<span class="lm-ico {kind}" role="img" aria-label="{label}" title="{label}">{drawing}</span>'


def _swap_icons(html):
    """Replace icon characters in text only, never inside tags or attributes."""
    parts = re.split(r"(<[^>]+>)", html)
    html = "".join(part if part.startswith("<") else ICON_RE.sub(_icon, part) for part in parts)
    # "#" alone is the quick table search key of the table map.
    return html.replace("<strong>#</strong>", '<strong><span class="lm-ico is-key" role="img" aria-label="Buscar mesa" title="Buscar mesa">#</span></strong>')


def render_manual(markdown_text):
    """Return the manual HTML with app image URLs, GitHub-style anchors and the table of contents."""
    html = markdown2.markdown(markdown_text, extras=["tables", "cuddled-lists"])
    html = html.replace(f'src="{IMAGE_PREFIX}', 'src="/assets/restaurant/')
    # Links to other repository files open on GitHub; anchors stay on this page.
    html = re.sub(r'href="\.\./([^"#]+)"', lambda m: f'href="{REPO_URL}{m.group(1)}"', html)
    html = _decorate(html)

    toc = []

    def add_anchor(match):
        level, inner = match.group(1), match.group(2)
        anchor = github_slug(inner)
        if level in ("2", "3"):
            toc.append({"level": int(level), "anchor": anchor, "title": re.sub(r"<[^>]+>", "", inner)})
        return f'<h{level} id="{anchor}">{inner}</h{level}>'

    html = HEADING_RE.sub(add_anchor, html)
    # After the anchors, so headings keep the same ids GitHub gives them.
    return _swap_icons(html), toc


def group_toc(toc):
    """Chapters with their topics, so the contents can fold each chapter."""
    groups = []
    for item in toc:
        if item["level"] == 2 or not groups:
            number, _, title = item["title"].partition(". ")
            has_number = number.isdigit() and item["level"] == 2
            groups.append({**item, "number": number if has_number else "", "label": title if has_number else item["title"], "children": []})
        else:
            groups[-1]["children"].append(item)
    return groups


def get_context(context):
    path = manual_path()
    if not os.path.exists(path):
        frappe.throw("El manual de usuario no está disponible en este servidor.", frappe.DoesNotExistError)
    with open(path, encoding="utf-8") as manual_file:
        source = manual_file.read()

    is_guest = frappe.session.user == "Guest"
    markdown_text, role_label = build_manual(source, [] if is_guest else frappe.get_roles())
    context.manual_html, toc = render_manual(markdown_text)
    context.toc_groups = group_toc(toc)
    context.role_label = role_label
    context.is_guest = is_guest
    context.figure_count = context.manual_html.count('class="lm-fig"')
    context.section_count = sum(1 for item in toc if item["level"] == 3)
    context.title = "Manual de usuario"
    context.no_cache = 1
    context.no_breadcrumbs = 1
    context.metatags = {
        "description": "Manual de usuario de LEAF Restaurante: paso a paso con capturas para mesero, cocina, cajero, gerente y administrador.",
        "image": "/assets/restaurant/images/restaurant-og.png",
    }
