# Revisión de seguridad — Semana 8

**Proyecto:** Módulo Restaurante para Leaf ERP (Frappe v14, ERPNext v14 de Grintsys)
**Alcance:** repositorio `SOLFAHSA/restaurant`, rama `feature/modulo-restaurante`, y la app en línea `https://demo.grintsys.com`
**Fecha de la revisión:** 5 de diciembre de 2026
**Método:** revisión estática del código con scripts de solo lectura, pruebas automáticas y comprobación de la app en línea con peticiones HTTP normales. No se ejecutaron ataques.
**Estado de evidencia:** VERIFIED = comprobado en código o ejecución; ANALYZED = inspeccionado pero con revisión manual pendiente; PENDING = trabajo abierto.

> Cada amenaza indica qué se revisó, qué se encontró y qué se corrigió. Lo que aún no está cerrado se lista en «Pendientes» para que no se dé por resuelto.

## Resumen

| # | Amenaza | Qué se revisó | Hallazgo principal | Estado |
|---|---|---|---|---|
| 1 | Control de acceso roto | 64 métodos `@frappe.whitelist()` | Ningún método acepta invitados; todos exigen sesión y rol, directa o indirectamente | VERIFIED (invitados) / ANALYZED (detalle) |
| 2 | Inyección y salida sin escapar | 18 llamadas `frappe.db.sql` y plantillas JS | Todo el SQL usa parámetros; la salida en JS requiere revisión manual | VERIFIED (SQL) / ANALYZED (JS) |
| 3 | Datos expuestos | Secretos en Git, archivos subidos, datos personales | Sin secretos versionados; la carga de imágenes ahora valida el contenido real; política de privacidad publicada | VERIFIED |
| 4 | Configuración insegura | Cabeceras, errores al usuario | La app en línea envía 4 cabeceras de seguridad; falta CSP | VERIFIED (cabeceras) / PENDING (CSP) |
| 5 | Componentes vulnerables | Dependencias y avisos | Dependabot activado; una alerta alta en Playwright, corregida | VERIFIED |

## 1. Control de acceso roto

**Qué se revisó.** Todos los métodos expuestos con `@frappe.whitelist()` en `restaurant/` (64, repartidos en 19 archivos), sin contar pruebas ni parches. Se buscó: `allow_guest=True`, uso de `ignore_permissions`, SQL directo y ausencia de verificación de permisos en el cuerpo de la función.

**Qué se encontró.**
- **0 métodos con `allow_guest=True`** (VERIFIED). Nadie sin sesión puede llamar a la API del restaurante.
- **8 métodos sin señal de permiso en su propio cuerpo** (`register_cash_count_movement`, `clear_tickets`, `reset_ticket`, `move_previous_stage`, `transfer_order_table`, `split_order`, `get_order_operation_context`, `preview_split_order`). Se leyó cada uno y todos delegan en funciones que sí validan (VERIFIED):
  - Las operaciones de cuentas (`transfer_account`, `split_account`, `preview_split`, `get_context`) llaman a `_require_pos_user()`; dividir además exige `frappe.has_permission("Restaurant Order", "create")`.
  - Las de cocina (`reset_ticket`, `move_previous_stage`, `clear_tickets`) pasan por `_locked_context`, que llama a `_require_pos_user()` y `check_permission("read"/"write")` sobre la pantalla y la orden, y valida la empresa con `_check_order_company`. Retirar tickets en preparación exige rol de gerente.
  - `register_cash_count_movement` delega en `create_cash_movement`, que exige `_require_pos_user()` y `user_can_invoice()`.
- **5 métodos usan `ignore_permissions=True`** al insertar o guardar (`open_pos_shift`, `create_cash_movement`, `close_pos_shift`, `pay_and_invoice_order`, `save_restaurant_pos_config`). En los cinco la autorización se comprueba **antes** en el servidor (VERIFIED): `_require_pos_user()` más `user_can_invoice()` para caja y cobro, `_require_manager_user()` para la configuración, y cerrar un turno ajeno exige ser supervisor. Se mantiene `ignore_permissions` porque estas operaciones las ejecuta un rol operativo (cajero) que normalmente no tiene permiso nativo de creación sobre esos documentos (ANALYZED, por confirmar con la matriz de permisos); es el punto más sensible y debe cubrirse con pruebas.
- **Aislamiento por empresa:** los métodos que cargan una orden llaman a `_check_order_company(doc)`, de modo que un usuario no puede operar órdenes de otra empresa por nombre (VERIFIED en `changes.py`, `kds.py` y `invoice.py`).
- El resto de los métodos (56) muestra llamadas a verificación de permisos en su cuerpo, según la heurística del script (ANALYZED; no se leyó cada uno).

**Qué se corrigió.** Nada en esta entrega: no se encontró ningún método abierto.

**Pruebas existentes relacionadas:** `test_rbac_security_regression.py`, `test_order_company_isolation.py`.

## 2. Inyección y salida sin escapar

**Qué se revisó.** Las 18 llamadas a `frappe.db.sql` de `restaurant/` y las asignaciones a `innerHTML` en la interfaz del POS.

**Qué se encontró.**
- **Todo el SQL directo usa parámetros** (`%s`, `%(names)s`, `IN %s`) y ninguno concatena texto del usuario (VERIFIED con búsqueda de f-strings, `.format` y concatenación). Las consultas con `FOR UPDATE` reciben el nombre de la orden como parámetro, y el resto del acceso a datos usa el ORM de Frappe (`get_doc`, `get_list`, filtros en diccionario).
- **Salida en JavaScript:** hay cerca de 110 asignaciones a `innerHTML` y unas 550 llamadas de escape en `public/` y `restaurant/page/`. Muchas plantillas ocupan varias líneas, por lo que la comprobación automática no es concluyente (ANALYZED). Falta revisar a mano `restaurant_pos.js`, en especial los textos que escribe el usuario: notas de platillo, nombre de la cuenta, motivos y nombres de clientes.
- No se encontró `|safe` en plantillas Jinja de `www/` (VERIFIED).
- Falta revisar los reportes (`order_by` y campos construidos a partir de filtros) y la validación de tipo, formato y rango de los parámetros de cada endpoint (PENDING).

**Qué se corrigió.** Nada en esta entrega.

## 3. Datos expuestos

**Qué se revisó.** Archivos de secretos versionados, historia de Git, carga de archivos y los datos personales que guarda la app.

**Qué se encontró.**
- **No hay `.env`, `site_config.json` ni claves privadas versionados**, ni en el árbol actual ni agregados alguna vez en la historia (VERIFIED con `git ls-files` y `git log --diff-filter=A`). El CI incluye el job «Revisar secretos de la base de pruebas». GitHub tiene activados el análisis de secretos y la protección de subida (`secret_scanning`, `secret_scanning_push_protection`; VERIFIED con la API de GitHub).
- **Carga de archivos:** la función que validaba las imágenes de las áreas (`location.py::_validate_image`) solo comprobaba la extensión, así que un programa renombrado a `.png` pasaba. Frappe revisa por su cuenta únicamente los `.jpg` (al quitarles los metadatos EXIF); los `.png`, `.gif` y `.webp` no se revisaban. Las dos imágenes de Restaurant Settings (fondo y logo) no tenían ninguna revisión propia.
- `www/verificacion.txt` contiene el token público de la entrega; es público a propósito y no es un secreto.
- Los datos personales (nombre, RTN, correo o teléfono, pedido y notas) están descritos en la política de privacidad, con quién los ve y cómo se corrigen o eliminan.

**Qué se corrigió.**
- **Carga de archivos segura** (PR #90, VERIFIED con 11 pruebas en `test_file_upload_security.py`): la función compartida `validate_image_upload` (`restaurant/utils.py`) abre el archivo con Pillow y exige que sea una imagen real cuyo formato coincida con su extensión. Se usa en las áreas y en Restaurant Settings (solo cuando el campo cambia, para no bloquear datos viejos). Se quitó AVIF de los formatos permitidos porque la versión instalada de Pillow no puede verificarlo. Se comprobó que 3 de las pruebas fallan si se quita la revisión.
- **Tamaño máximo:** no se programó otra regla; se reutiliza la de Frappe, que limita el tamaño al guardar el archivo (`File.check_max_file_size`, 25 MB por defecto o el valor de «Configuración del sistema»).
- **Decisión consciente:** no se obliga a que las imágenes sean privadas. Las fotos de áreas y el logo no son datos sensibles y forzarlo podría romper el logo en impresiones y páginas públicas.
- **Política de privacidad** publicada en `/privacidad` (PR #83) y **token de propiedad** en `/verificacion.txt` (PR #82), ambos comprobados en `https://demo.grintsys.com` (VERIFIED).

**Bitácora de auditoría.** El DocType `Restaurant Audit Log` registra quién hizo cada operación sensible (`pos_auth.py::log_restaurant_audit`) y no tiene permiso de escritura ni de borrado desde la app. 12 DocTypes del módulo tienen `track_changes` (VERIFIED en los JSON de los DocTypes).

## 4. Configuración insegura

**Qué se revisó.** Cabeceras de seguridad de la app en línea, manejo de errores y configuración visible.

**Qué se encontró.**
- **La app en línea envía 4 cabeceras de seguridad** (VERIFIED el 5/12/2026 con una petición a `https://demo.grintsys.com/login`): `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff` y `Referrer-Policy: same-origin, strict-origin-when-cross-origin`. Las agrega el servidor web del despliegue de Grintsys, no la app: los ganchos `before_request` y `after_request` de `hooks.py` siguen comentados. La respuesta tarda menos de 1 segundo y usa HTTPS.
- **No hay `Content-Security-Policy`** (VERIFIED). Es el hueco principal de esta amenaza.
- **Errores al usuario:** no se encontró ningún `frappe.throw` ni `msgprint` que devuelva `str(e)` o un traceback (VERIFIED). Los errores internos se registran con `frappe.log_error` y el usuario recibe mensajes en español sin detalles.
- La página `/login` declara `lang="en"` aunque la interfaz está en español (VERIFIED); es un detalle de accesibilidad.
- Falta comprobar en el servidor de la demo: `developer_mode` apagado y orígenes CORS limitados (PENDING; depende de Grintsys).

**Qué se corrigió.** Nada en el código de esta amenaza: las cabeceras ya las aporta el despliegue. Quedó verificado que existen.

## 5. Componentes vulnerables

**Qué se revisó.** Avisos automáticos de GitHub y las dependencias que declara el repositorio.

**Qué se encontró.**
- Las dependencias propias del repositorio son dos: Playwright (`e2e/package.json`) y las acciones del pipeline. `pyproject.toml` no declara dependencias de Python: las instala bench junto con Frappe. Frappe, ERPNext y POS Awesome son repositorios de Grintsys y quedan fuera del alcance de Dependabot de este repositorio, por lo que su actualización es responsabilidad compartida.
- Al activar Dependabot apareció **una alerta de gravedad alta**: `playwright` 1.49.1 descargaba los navegadores sin verificar el certificado SSL (`GHSA-7mvr-c777-76hp`, CVE-2025-59288). Solo afecta a quien instala Playwright (desarrollo y pipeline), no a la app en línea.

**Qué se corrigió.**
- **Dependabot activado** (alertas y actualizaciones de seguridad; VERIFIED con la API de GitHub) y configurado en `.github/dependabot.yml` para `e2e/` (semanal) y las acciones del pipeline (mensual) (PR #92).
- **La alerta se corrigió subiendo Playwright a 1.55.1** (PR #93), la versión mínima que la corrige y que sigue funcionando con Node 18. El arreglo automático de Dependabot (PR #91, versión 1.65.2) se cerró porque exige Node 20 y rompía el pipeline. Hoy hay **0 alertas abiertas** (VERIFIED).

## Pendientes (en orden de prioridad)

1. Revisar a mano las plantillas de `restaurant_pos.js` y de los reportes para confirmar el escape de texto de usuario (hay unas 110 asignaciones a `innerHTML`).
2. Revisar la validación de tipo, formato, largo y rango de los parámetros de los endpoints de dinero (cobro, caja, descuentos).
3. Agregar una `Content-Security-Policy` en el servidor web del despliegue (depende de Grintsys) y comprobar `developer_mode` y CORS.
4. Añadir el enlace a `/privacidad` en el pie de página y en el menú Ayuda de la demo (configuración del sitio, no versionada).
5. Declarar el idioma español en `/login`.
6. Avisar a Grintsys de las dependencias de Frappe, ERPNext y POS Awesome para que registren su propia auditoría de paquetes.

## Cómo se reproduce esta revisión

- Inventario de métodos expuestos: recorrido del árbol sintáctico (`ast`) de `restaurant/**/*.py`, filtrando funciones con `@frappe.whitelist`. Recuento del 5/12/2026: 64 métodos, 0 con `allow_guest`.
- SQL y secretos: `grep` sobre `db.sql(` (18 llamadas) y sobre `git ls-files` / `git log --diff-filter=A`.
- Cabeceras: `curl -sI https://demo.grintsys.com/login`.
- Alertas de dependencias: API de GitHub (`/dependabot/alerts`).
- Los scripts son de solo lectura y no modifican ningún dato ni archivo.
