# Revisión de seguridad — Semanas 8 y 9

**Proyecto:** Módulo Restaurante para Leaf ERP (Frappe v14, ERPNext v14 de Grintsys)
**Alcance:** repositorio `SOLFAHSA/restaurant`, rama `feature/modulo-restaurante`, y la app en línea `https://demo.grintsys.com`
**Fecha de la revisión:** 5 de diciembre de 2026 · **Segunda revisión:** 11 de diciembre de 2026 (fase 5 del orden del código, PR #127) · **Tercera:** 16 de diciembre · **Cuarta:** 17 de diciembre
**Método:** revisión estática del código con scripts de solo lectura, pruebas automáticas y comprobación de la app en línea con peticiones HTTP normales. No se ejecutaron ataques.
**Estado de evidencia:** VERIFIED = comprobado en código o ejecución; ANALYZED = inspeccionado pero con revisión manual pendiente; PENDING = trabajo abierto.

> Cada amenaza indica qué se revisó, qué se encontró y qué se corrigió. Lo que aún no está cerrado se lista en «Pendientes» para que no se dé por resuelto.

## Resumen

| # | Amenaza | Qué se revisó | Hallazgo principal | Estado |
|---|---|---|---|---|
| 1 | Control de acceso roto | 61 métodos `@frappe.whitelist()` (recuento del 17/12) | Solo `restaurant.api.health` acepta invitados y no devuelve datos del negocio; los demás exigen sesión y rol | VERIFIED (invitados) / ANALYZED (detalle) |
| 2 | Inyección y salida sin escapar | 13 llamadas `frappe.db.sql`, avisos y plantillas JS, montos de dinero | Todo el SQL usa parámetros; 17 avisos del POS sin escapar, corregidos en el PR #127; los montos se validan en el servidor | VERIFIED (SQL, avisos y montos) / ANALYZED (plantillas) |
| 3 | Datos expuestos | Secretos en Git, archivos subidos, datos personales | Sin secretos versionados; la carga de imágenes ahora valida el contenido real; política de privacidad publicada | VERIFIED |
| 4 | Configuración insegura | Cabeceras, errores al usuario | La app en línea envía 4 cabeceras de seguridad; el error de la impresora de red ya no muestra el detalle técnico (PR #127); falta CSP | VERIFIED (cabeceras y errores) / PENDING (CSP, depende de Grintsys) |
| 5 | Componentes vulnerables | Dependencias y avisos | Dependabot activado; una alerta alta en Playwright, corregida | VERIFIED |

## 1. Control de acceso roto

**Qué se revisó.** Todos los métodos expuestos con `@frappe.whitelist()` en `restaurant/` (64 el 5/12; **63 el 11/12**, repartidos en 19 archivos, tras la depuración del issue #116 y el cambio a carpetas por área), sin contar pruebas ni parches. Se buscó: `allow_guest=True`, uso de `ignore_permissions`, SQL directo y ausencia de verificación de permisos en el cuerpo de la función.

**Qué se encontró.**
- **0 métodos con `allow_guest=True`** (VERIFIED). Nadie sin sesión puede llamar a la API del restaurante.
- **8 métodos sin señal de permiso en su propio cuerpo** (`register_cash_count_movement`, `clear_tickets`, `reset_ticket`, `move_previous_stage`, `transfer_order_table`, `split_order`, `get_order_operation_context`, `preview_split_order`). Se leyó cada uno y todos delegan en funciones que sí validan (VERIFIED):
  - Las operaciones de cuentas (`transfer_account`, `split_account`, `preview_split`, `get_context`) llaman a `_require_pos_user()`; dividir además exige `frappe.has_permission("Restaurant Order", "create")`.
  - Las de cocina (`reset_ticket`, `move_previous_stage`, `clear_tickets`) pasan por `_locked_context`, que llama a `_require_pos_user()` y `check_permission("read"/"write")` sobre la pantalla y la orden, y valida la empresa con `_check_order_company`. Retirar tickets en preparación exige rol de gerente.
  - `register_cash_count_movement` delega en `create_cash_movement`, que exige `_require_pos_user()` y `user_can_invoice()`.
- **5 métodos usan `ignore_permissions=True`** al insertar o guardar (`open_pos_shift`, `create_cash_movement`, `close_pos_shift`, `pay_and_invoice_order`, `save_restaurant_pos_config`). En los cinco la autorización se comprueba **antes** en el servidor (VERIFIED): `_require_pos_user()` más `user_can_invoice()` para caja y cobro, `_require_manager_user()` para la configuración, y cerrar un turno ajeno exige ser supervisor. Se mantiene `ignore_permissions` porque estas operaciones las ejecuta un rol operativo (cajero) que normalmente no tiene permiso nativo de creación sobre esos documentos (ANALYZED, por confirmar con la matriz de permisos); es el punto más sensible y debe cubrirse con pruebas.
- **Aislamiento por empresa:** los métodos que cargan una orden llaman a `_check_order_company(doc)`, de modo que un usuario no puede operar órdenes de otra empresa por nombre (VERIFIED en `orders/changes.py`, `kitchen/kds.py` y `checkout/invoice.py`).
- **Segunda revisión (11/12/2026):** el recuento repetido da 63 métodos y **0 con `allow_guest`** (VERIFIED). Ningún método nuevo quedó abierto con la reorganización por carpetas: los archivos se movieron con `git mv` y conservan sus verificaciones.
- **Tercera revisión (16/12/2026):** quedan **61 métodos en 21 archivos** (VERIFIED). Quité `preview_split_order`, que ninguna pantalla usaba. El único con `allow_guest=True` es `restaurant.api.health`, el estado de salud que pide el monitoreo: solo acepta GET y no devuelve datos del negocio. Leí los 18 métodos internos sin verificación visible en su cuerpo: todos comprueban el permiso con el reporte nativo o delegan en una función que sí valida el permiso.
- **Cuarta revisión (17/12/2026):** con la pantalla del cliente y los tickets de caja siguen siendo **61 métodos** y uno solo público (VERIFIED). Los cajeros recibieron permiso de impresión sobre su cierre y sus movimientos de efectivo, sin permisos nuevos de escritura.
- El resto de los métodos (56 el 5/12) muestra llamadas a verificación de permisos en su cuerpo, según la heurística del script (ANALYZED; no se leyó cada uno).

**Qué se corrigió.** Nada en esta entrega: no se encontró ningún método abierto.

**Pruebas existentes relacionadas:** `test_rbac_security_regression.py`, `test_order_company_isolation.py`.

## 2. Inyección y salida sin escapar

**Qué se revisó.** Las llamadas a `frappe.db.sql` de `restaurant/` (18 el 5/12; 13 el 11/12, tras la depuración), las asignaciones a `innerHTML` en la interfaz del POS y, en la segunda revisión, los avisos del POS (`frappe.show_alert`, `frappe.msgprint`, `frappe.prompt`) y la validación de los montos de dinero en el servidor.

**Qué se encontró.**
- **Todo el SQL directo usa parámetros** (`%s`, `%(names)s`, `IN %s`) y ninguno concatena texto del usuario (VERIFIED con búsqueda de f-strings, `.format` y concatenación). Las consultas con `FOR UPDATE` reciben el nombre de la orden como parámetro, y el resto del acceso a datos usa el ORM de Frappe (`get_doc`, `get_list`, filtros en diccionario).
- **Salida en JavaScript:** el 5/12 había cerca de 110 asignaciones a `innerHTML` y unas 550 llamadas de escape en `public/` y `restaurant/page/`; el 11/12 son 112 y unas 680. Muchas plantillas ocupan varias líneas, por lo que la comprobación automática no es concluyente (ANALYZED).
- **Avisos del POS sin escapar (segunda revisión, VERIFIED).** Frappe dibuja como HTML el texto de `show_alert`, `msgprint` y `prompt`. **17 avisos** del POS metían sin escapar el nombre de la cuenta, del producto, del cupón, del certificado, del correo o de la factura.
- **Frappe ya limpia el HTML al guardar (VERIFIED).** Lo comprobé con `frappe.utils.html_utils.sanitize_html`, que quita el `onerror` de `<img src=x onerror=alert(1)>`. Por eso los 17 avisos no permitían ejecutar código con datos guardados; escaparlos es defensa en profundidad para cumplir «toda salida escapada».
- No se encontró `|safe` en plantillas Jinja de `www/` (VERIFIED).
- **Montos de dinero (segunda revisión, VERIFIED).** El servidor recalcula y acota cada monto; no confía en el que envía el navegador:

| Monto | Regla en el servidor | Archivo |
| :--- | :--- | :--- |
| Cantidad de cada platillo | Mayor que cero | `orders/validation.py` |
| Precio de mesero sin precio de catálogo | Se rechaza si el catálogo no tiene precio | `orders/validation.py` |
| Precio base y precio de opciones | Nunca negativos (`max(0, …)`), redondeados a 2 decimales | `orders/validation.py` |
| Descuento por línea | Entre 0 % y 100 % | `orders/validation.py` |
| Descuento sobre el límite | Exige autorización de supervisor y motivo | `checkout/discounts.py` |
| Descuento global | Tope de 100 %; se rechaza si la configuración del POS lo deshabilita | `checkout/invoice.py` |
| Propina | Entre 0 % y 100 %, o monto no negativo; se rechaza si está deshabilitada | `orders/validation.py`, `checkout/invoice.py` |
| Importe recibido | Una factura con total cero no admite importe | `checkout/invoice.py` |
| Certificado de regalo | Mayor que cero y sin superar el saldo ni el total por cobrar | `checkout/gift_certificates.py` |
| Apertura de caja | Nunca negativa | `cash/shift.py` |
| Entrada o salida de efectivo | Mayor que cero y con motivo | `cash/shift.py` |
| Denominaciones del arqueo | Solo las válidas | `cash/cash_count.py` |

  Los impuestos (ISV) y el CAI no se calculan en el módulo: los resuelve ERPNext de Grintsys en la factura nativa (directiva Grintsys de impuestos).
- Los reportes construyen sus consultas con el ORM y filtros en diccionario; las 13 llamadas a `frappe.db.sql` usan parámetros (VERIFIED). El orden (`order_by`) de cada reporte no se revisó a mano uno por uno (ANALYZED).

**Qué se corrigió.**
- **17 avisos del POS escapados** (PR #127, commit `217e8d1`, VERIFIED): usan el mismo `this.escape` del resto del POS.
- **Prueba nueva `restaurant/tests/ui/pos_messages.cjs`** (VERIFIED): recorre todos los avisos del POS y falla si un valor que no es número llega sin escapar. Falló con los 17 antes del cambio y ahora pasa. Corre en el paso «Estilo y sintaxis» del CI, así que un aviso nuevo sin escapar detiene el PR.

## 3. Datos expuestos

**Qué se revisó.** Archivos de secretos versionados, historia de Git, carga de archivos y los datos personales que guarda la app.

**Qué se encontró.**
- **No hay `.env`, `site_config.json` ni claves privadas versionados**, ni en el árbol actual ni agregados alguna vez en la historia (VERIFIED con `git ls-files` y `git log --diff-filter=A`). El CI incluye el job «Revisar secretos de la base de pruebas». GitHub tiene activados el análisis de secretos y la protección de subida (`secret_scanning`, `secret_scanning_push_protection`; VERIFIED con la API de GitHub).
- **Carga de archivos:** la función que validaba las imágenes de las áreas (`location.py::_validate_image`, hoy en `tables/location.py`) solo comprobaba la extensión, así que un programa renombrado a `.png` pasaba. Frappe revisa por su cuenta únicamente los `.jpg` (al quitarles los metadatos EXIF); los `.png`, `.gif` y `.webp` no se revisaban. Las dos imágenes de Restaurant Settings (fondo y logo) no tenían ninguna revisión propia.
- **Token de Telegram** (16/12/2026): se guarda cifrado en `Restaurant Telegram Settings`, lo administran `System Manager` y, desde el 18/12/2026, `Restaurant Manager`, y no vuelve al navegador, al historial de versiones ni a los registros de errores (VERIFIED con `test_telegram_settings.py`; [decisión 008](decisiones/008-alertas-de-telegram-en-una-pantalla-propia.md)).
- `www/verificacion.txt` contiene el token público de la entrega; es público a propósito y no es un secreto.
- Los datos personales (nombre, RTN, correo o teléfono, pedido y notas) están descritos en la política de privacidad, con quién los ve y cómo se corrigen o eliminan.

**Qué se corrigió.**
- **Carga de archivos segura** (PR #90, VERIFIED con 11 pruebas en `test_file_upload_security.py`): la función compartida `validate_image_upload` (`restaurant/utils.py`) abre el archivo con Pillow y exige que sea una imagen real cuyo formato coincida con su extensión. Se usa en las áreas y, desde el 15/12/2026, en el fondo y el logo del Perfil de POS, que reemplazó a Restaurant Settings (solo cuando el campo cambia, para no bloquear datos viejos). Se quitó AVIF de los formatos permitidos porque la versión instalada de Pillow no puede verificarlo. Se comprobó que 3 de las pruebas fallan si se quita la revisión.
- **Imágenes de publicidad** (17/12/2026): las tres imágenes de la pantalla del cliente pasan por la misma revisión (VERIFIED con `test_pos_profile_settings.py`).
- **Tamaño máximo:** no se programó otra regla; se reutiliza la de Frappe, que limita el tamaño al guardar el archivo (`File.check_max_file_size`, 25 MB por defecto o el valor de «Configuración del sistema»).
- **Decisión consciente:** no se obliga a que las imágenes sean privadas. Las fotos de áreas y el logo no son datos sensibles y forzarlo podría romper el logo en impresiones y páginas públicas.
- **Política de privacidad** publicada en `/privacidad` (PR #83) y **token de propiedad** en `/verificacion.txt` (PR #82), ambos comprobados en `https://demo.grintsys.com` (VERIFIED).

**Bitácora de auditoría.** El DocType `Restaurant Audit Log` registra quién hizo cada operación sensible (`pos_auth.py::log_restaurant_audit`) y no tiene permiso de escritura ni de borrado desde la app. Desde el 10/12/2026 una autorización de supervisor no se guarda si su registro falla, y los intentos rechazados o bloqueados se conservan aunque la petición se revierta (decisión 005, VERIFIED con `test_audit_log_policy`). La reimpresión de comandas exige la autorización en el servidor, no solo en la pantalla (VERIFIED con `test_kds`). 12 DocTypes del módulo tienen `track_changes` (VERIFIED en los JSON de los DocTypes).

## 4. Configuración insegura

**Qué se revisó.** Cabeceras de seguridad de la app en línea, manejo de errores y configuración visible.

**Qué se encontró.**
- **La app en línea envía 4 cabeceras de seguridad** (VERIFIED el 5/12/2026 con una petición a `https://demo.grintsys.com/login`): `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff` y `Referrer-Policy: same-origin, strict-origin-when-cross-origin`. Las agrega el servidor web del despliegue de Grintsys, no la app: los ganchos `before_request` y `after_request` de `hooks.py` siguen comentados. La respuesta tarda menos de 1 segundo y usa HTTPS.
- **No hay `Content-Security-Policy`** (VERIFIED). Es el hueco principal de esta amenaza.
- **Errores al usuario:** no se encontró ningún `frappe.throw` ni `msgprint` que devuelva `str(e)` o un traceback (VERIFIED). Los errores internos se registran con `frappe.log_error` y el usuario recibe mensajes en español sin detalles.
- **Error de la impresora de red (segunda revisión, VERIFIED):** si la impresora de red de una comanda fallaba, el POS recibía el texto del error del socket, que puede traer la IP y el puerto de la impresora.
- La página `/login` declara `lang="en"` aunque la interfaz está en español (VERIFIED); es un detalle de accesibilidad.
- Falta comprobar en el servidor de la demo: `developer_mode` apagado y orígenes CORS limitados (PENDING; depende de Grintsys).

**Qué se corrigió.**
- Las cabeceras ya las aporta el despliegue; quedó verificado que existen.
- **Error de la impresora sin detalle técnico** (PR #127, commit `dc0ed0a`, VERIFIED): el POS recibe «No se pudo imprimir en la impresora de red.» y el detalle queda en el Error Log de Frappe (`frappe.log_error`, con el nombre de la estación). La cocina sigue recibiendo la comanda por la impresión de la computadora. La prueba `test_restaurant_command` comprueba el mensaje nuevo y el registro; falló antes del cambio y ahora pasa (27 de 27).
- **CSP:** la cabecera `Content-Security-Policy` se configura en el servidor web (nginx) del despliegue de Grintsys, no en esta app. Queda pendiente de Grintsys.

## 5. Componentes vulnerables

**Qué se revisó.** Avisos automáticos de GitHub y las dependencias que declara el repositorio.

**Qué se encontró.**
- Las dependencias propias del repositorio son dos: Playwright (`e2e/package.json`) y las acciones del pipeline. `pyproject.toml` no declara dependencias de Python: las instala bench junto con Frappe. Frappe, ERPNext y POS Awesome son repositorios de Grintsys y quedan fuera del alcance de Dependabot de este repositorio, por lo que su actualización es responsabilidad compartida.
- Al activar Dependabot apareció **una alerta de gravedad alta**: `playwright` 1.49.1 descargaba los navegadores sin verificar el certificado SSL (`GHSA-7mvr-c777-76hp`, CVE-2025-59288). Solo afecta a quien instala Playwright (desarrollo y pipeline), no a la app en línea.

**Qué se corrigió.**
- **Dependabot activado** (alertas y actualizaciones de seguridad; VERIFIED con la API de GitHub) y configurado en `.github/dependabot.yml` para `e2e/` (semanal) y las acciones del pipeline (mensual) (PR #92).
- **La alerta se corrigió subiendo Playwright a 1.55.1** (PR #93), la versión mínima que la corrige y que sigue funcionando con Node 18. El arreglo automático de Dependabot (PR #91, versión 1.65.2) se cerró porque exige Node 20 y rompía el pipeline. Hoy hay **0 alertas abiertas** (VERIFIED).

## Pendientes cerrados el 11/12/2026

| Pendiente del 5/12 | Cómo se cerró | Estado |
| :--- | :--- | :--- |
| Revisar el escape de texto de usuario en el POS | 17 avisos escapados y la prueba `pos_messages.cjs` en el CI (PR #127); Frappe limpia el HTML al guardar | VERIFIED (avisos) / ANALYZED (plantillas `innerHTML`, protegidas además por la limpieza al guardar) |
| Revisar la validación de los montos de dinero (cobro, caja, descuentos) | Tabla de la sección 2: cada monto se acota o se rechaza en el servidor | VERIFIED |
| Errores técnicos que llegan al usuario | Error de la impresora de red a `frappe.log_error` con mensaje genérico (PR #127) | VERIFIED |

## Pendientes (en orden de prioridad)

1. Agregar una `Content-Security-Policy` en el servidor web (nginx) del despliegue y comprobar `developer_mode` y CORS (depende de Grintsys).
2. Revisar a mano el orden (`order_by`) y los campos construidos a partir de filtros en cada reporte.
3. Añadir el enlace a `/privacidad` en el pie de página y en el menú Ayuda de la demo (configuración del sitio, no versionada).
4. ✅ Idioma español en `/login`: `restaurant_pwa.js` declara `lang="es"` al cargar la página. El HTML que envía Frappe sigue diciendo `en`, porque cambiarlo exige modificar el núcleo.
5. Avisar a Grintsys de las dependencias de Frappe, ERPNext y POS Awesome para que registren su propia auditoría de paquetes.

## Cómo se reproduce esta revisión

- Inventario de métodos expuestos: recorrido del árbol sintáctico (`ast`) de `restaurant/**/*.py`, sin pruebas ni parches, filtrando funciones con `@frappe.whitelist`. Recuento del 5/12/2026: 64 métodos; del 11/12/2026: 63 métodos en 19 archivos. Las dos veces, 0 con `allow_guest`.
- SQL y secretos: `grep` sobre `db.sql(` (18 llamadas el 5/12; 13 el 11/12) y sobre `git ls-files` / `git log --diff-filter=A`.
- Avisos del POS: `node --test restaurant/tests/ui/pos_messages.cjs` (el mismo comando que corre el CI).
- Montos: lectura de las líneas citadas en la tabla de la sección 2.
- Cabeceras: `curl -sI https://demo.grintsys.com/login`.
- Alertas de dependencias: API de GitHub (`/dependabot/alerts`).
- Los scripts son de solo lectura y no modifican ningún dato ni archivo.
