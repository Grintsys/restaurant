"""Custom Spanish 404 page reusing Frappe's native HTTP 404 response handling."""


def get_context(context):
    context.http_status_code = 404
    context.title = "Página no encontrada"
    context.no_cache = 1

