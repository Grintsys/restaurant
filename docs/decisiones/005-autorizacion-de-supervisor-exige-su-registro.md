# 005 · Una autorización de supervisor no se guarda sin su registro en la bitácora (10/12/2026)

**Estado:** Aceptada · **Reemplaza en parte:** decisión 004 · **Issue:** #116

## Contexto

La decisión 004 dejó la bitácora como de **mejor esfuerzo**: si `Restaurant Audit Log` fallaba, la operación seguía y solo quedaba un Error Log. Dejó pendiente una propuesta para las autorizaciones de supervisor, porque en ellas la bitácora es la única evidencia de quién autorizó.

Al revisar esa propuesta encontré dos problemas más:

1. **Los intentos rechazados se perdían.** Cuando el PIN era incorrecto o la caja estaba bloqueada por intentos, la entrada «Rechazado» o «Bloqueado» se guardaba y la función lanzaba el error justo después. Frappe revierte toda la petición cuando hay un error, así que la entrada desaparecía. En development no hay ninguna fila con esos resultados.
2. **El Error Log de la falla también se perdía** por la misma reversión.

## Decisión

| Entrada | Qué pasa si no se puede guardar |
| :--- | :--- |
| «Autorizado» con supervisor (descuento sobre el límite, cancelar producto enviado, vaciar o cancelar la orden, reimprimir comandas) | La petición falla con «No se pudo registrar la autorización del supervisor en la bitácora; la operación no se guardó». Frappe revierte la operación autorizada. |
| «Rechazado» o «Bloqueado» | Se encola con `deferred_insert`, el mecanismo nativo de Frappe que guarda fuera de la transacción. La tarea programada `save_to_db` de Frappe la escribe cada hora. |
| Entrada sin supervisor | Igual que en la decisión 004: no detiene nada. |

El aviso de la falla también se encola con `deferred_insert` para que sobreviva a la reversión.

El Activity Log y el comentario en la orden siguen siendo de mejor esfuerzo.

## Alternativas consideradas

- **Guardar los rechazos con un `commit` propio.** Descartada: un `commit` a mitad de la petición también guardaría cualquier cambio a medias de la operación.
- **Una conexión aparte a la base de datos.** Descartada: duplica lo que Frappe ya resuelve con `deferred_insert`.
- **Dejar todo como en la decisión 004.** Descartada para las autorizaciones: una cancelación o un descuento autorizado sin registro no se puede auditar.

## Consecuencias

- Una autorización de supervisor siempre tiene su fila en `Restaurant Audit Log`, o no ocurrió.
- Una venta normal, sin supervisor, nunca se detiene por la bitácora (sigue lo de la decisión 004).
- **Costo:** los intentos rechazados aparecen en la bitácora con un retraso de hasta una hora. Si Redis se reinicia antes de esa hora, se pierden (advertencia de Frappe sobre `deferred_insert`).
- Si la bitácora falla, la caja recibe un mensaje claro y puede reintentar; no se pierde la venta, solo la operación autorizada.

**Evidencia:** `restaurant/pos_auth.py` (`log_restaurant_audit`); pruebas en `restaurant/tests/test_audit_log_policy.py` (4). Comprobé que dos de ellas fallan si se quita el cambio.
