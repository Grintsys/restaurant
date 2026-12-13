# 004 · Una falla al escribir la bitácora no detiene la operación (10/12/2026)

**Estado:** Reemplazada en parte por la [decisión 005](005-autorizacion-de-supervisor-exige-su-registro.md) para las autorizaciones de supervisor y los intentos rechazados · **Issue:** #116

## Contexto

Cada operación sensible del POS (anular una línea, aplicar un descuento, reabrir una orden, autorizar con PIN de supervisor) se registra con `log_restaurant_audit` en `restaurant/pos_auth.py`. La función escribe en tres lugares:

1. `Restaurant Audit Log`: quién lo pidió, quién lo autorizó, el motivo y los estados anterior y nuevo.
2. `Activity Log` nativo de Frappe: un resumen de una línea.
3. Un comentario en la orden.

Cada escritura está dentro de su propio `try/except`. Si una falla, el error queda en el **Error Log** de Frappe (con su traceback) y la operación sigue. La depuración del 09/12/2026 lo marcó como un punto a decidir: ¿una falla de la bitácora debe detener la venta?

## Decisión

Se mantiene el comportamiento actual. La bitácora es de **mejor esfuerzo**: una falla al escribirla nunca detiene una venta ni un cobro, y siempre queda en el Error Log.

## Alternativas consideradas

- **Detener la operación si la bitácora falla.** Descartada por ahora: en hora pico un error de la bitácora (un enlace a un registro borrado, por ejemplo) dejaría la caja sin poder cobrar. La factura nativa, su GL Entry y su Stock Ledger Entry ya registran el dinero y el inventario, que son la fuente de verdad (decisión 002).
- **Quitar las escrituras duplicadas (Activity Log y comentario).** Pendiente: el Activity Log y el comentario se ven desde el escritorio sin abrir la bitácora. Se revisará junto con la propuesta de abajo.

## Consecuencias

- La venta nunca se bloquea por la bitácora.
- **Costo:** puede existir una operación autorizada sin su registro en `Restaurant Audit Log`. Se detecta revisando el Error Log con el título «Restaurant Audit Log DocType».
- **Propuesta aplicada el 10/12/2026:** las autorizaciones de supervisor ahora se detienen si su registro falla. Ver la decisión 005.

**Evidencia:** `restaurant/pos_auth.py` (`log_restaurant_audit`); seguridad en `docs/seguridad.md`.
