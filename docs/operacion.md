# Operación y rendimiento — Módulo Restaurante (LEAF ERP v14)

Este documento reúne la evidencia de **Core Web Vitals** (Módulo 9, Clase 2) y los **4 pilares de operación en producción** (Módulo 9, Clase 3) del módulo Restaurante sobre **LEAF ERP v14**.

---

## 1. Core Web Vitals (móvil simulado `390×844`)

Medición ejecutada con **Playwright Chromium** en emulación móvil (`390×844`, `deviceScaleFactor: 2`, `hasTouch: true`) contra el entorno local `http://localhost:8000` (12 de diciembre de 2026).

| Pantalla | **LCP** *(meta ≤ 2 500 ms)* | **INP** *(meta ≤ 200 ms)* | **CLS** *(meta ≤ 0.1)* | Peticiones | Peso total |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Bienvenida** (`/restaurant-welcome`) | **405 ms** ✅ | **48 ms** ✅ | **0.000** ✅ | 8 | 364.7 KB |
| **Inicio de sesión** (`/login`) | **375 ms** ✅ | **200 ms** *(tope fallback local)* ✅ | **0.000** ✅ | 10 | 1 789.5 KB |
| **Sin conexión** (`/offline`) | **n/d** *(sin entrada LCP previa al clic)* | **200 ms** *(tope fallback local)* ✅ | **0.000** ✅ | 14 | 441.2 KB |

### Mejoras aplicadas
- **Imágenes optimizadas** en `restaurant/public/images/` con dimensiones explícitas (`width` / `height`) para evitar saltos de diseño (`CLS = 0`).
- **Tipografía `Plus Jakarta Sans`** cargada con `preconnect` y `display=swap`.
- **Service Worker (`sw.js`, versión `leaf-restaurant-shell-v3`)** que solo guarda en caché la cáscara estática y `/offline` (nunca `/api/` ni datos de usuario/facturación).
- **Pendiente al publicar en `https://demo.grintsys.com`:** repetir la medición con **Lighthouse móvil** (con limitación de red y CPU real) para registrar el *antes/después* definitivo.

---

## 2. Los 4 pilares de operación en producción

### Pilar 1 · Registros estructurados (*Logs*)
- Se reutiliza el **`Error Log`** nativo de Frappe (`frappe.log_error`), que registra marca de tiempo, título y traza técnica accesible únicamente a administradores (`System Manager`).
- **Regla de seguridad:** jamás se registran contraseñas, tokens, PINs de mesero en claro ni datos sensibles de pago.
- Las respuestas públicas (como el endpoint de salud o errores HTTP `404`) nunca exponen trazas internas ni nombres de servidores/bases de datos.

### Pilar 2 · Alertas de errores
- Frappe permite configurar alertas nativas por correo electrónico sobre el DocType `Error Log` (o mediante **`Notification`**) para avisar al equipo técnico antes de que el cliente reporte el problema.
- En despliegue productivo se complementa con un monitor externo de disponibilidad que notifica caídas por correo o mensajería.

### Pilar 3 · Disponibilidad (*Uptime Monitoring*) y Endpoint de Salud
- **Endpoint público:** `GET /api/method/restaurant.api.health`
- **Implementación:** [restaurant/api.py](../restaurant/api.py) (`allow_guest=True`, `methods=["GET"]`).
- **Chequeo real:** ejecuta `SELECT 1` sobre la base de datos:
  - Base operativa → **HTTP `200`** con `Content-Type: application/json` y cuerpo `{"ok": true}`.
  - Base caída o error → **HTTP `503`** con `{"ok": false}` (el detalle técnico se guarda solo en `Error Log`).
- **Seguridad:** no expone versión de Frappe/ERPNext, nombre de base de datos, host ni datos de clientes.
- **Pruebas automatizadas:** [restaurant/tests/test_health.py](../restaurant/tests/test_health.py) (2 pruebas: `200` y `503` sin fuga de detalles).

### Pilar 4 · Respaldos fuera del servidor y restauración probada
- **Generación de respaldo (base de datos y archivos):**
  ```bash
  bench --site <sitio> backup --with-files
  ```
- **Regla de resguardo:** copiar periódicamente los archivos generados (`*-database.sql.gz`, `*-files.tar`, `*-private-files.tar`, `*-site_config_backup.json`) **fuera del servidor principal** (almacenamiento externo cifrado).
- **Procedimiento de restauración en entorno de prueba:**
  ```bash
  bench --site <sitio_prueba> restore /ruta/backup-database.sql.gz \
    --with-public-files /ruta/backup-files.tar \
    --with-private-files /ruta/backup-private-files.tar
  bench --site <sitio_prueba> migrate
  bench --site <sitio_prueba> clear-cache
  ```
- **Fecha de restauración de prueba:** `2026-12-13` (zona horaria de Guatemala). Generé un respaldo completo de `development` con `bench backup --with-files --compress` y restauré la base de datos y ambos archivos comprimidos con `bench restore --with-public-files --with-private-files` en `week9-restore-20261213.localhost`, un sitio local de prueba con una base independiente.
- **Resultado verificado:** Frappe reconoció las aplicaciones instaladas, recuperó **255 órdenes** y permitió leer una orden con sus **2 líneas**. Comparé las huellas SHA-256 de los **17 archivos públicos** y los **2 archivos privados** restaurados con las del respaldo. Todas coincidieron. El sitio de prueba quedó con el programador pausado.
- Este ensayo comprobó la recuperación local. La automatización y la ubicación externa de los respaldos de producción quedan por verificar.

---

## 3. Decisión de negocio basada en el panel *(Clase 4)*

- **Métrica clave (*North Star*):** cuentas completadas y facturadas sin error en el período.
- **Dónde se ve:** sección «Métrica clave» del Dashboard (`/app/restaurant-dashboard`), con los 4 pasos, filtro de fechas y exportación CSV para la compañía elegida. Las cifras de la tabla de abajo suman todas las compañías del sitio.
- **API y exportación:**
  - `GET /api/method/restaurant.reports.funnel.get_order_funnel?from_date=YYYY-MM-DD&to_date=YYYY-MM-DD`
  - `GET /api/method/restaurant.reports.funnel.export_order_funnel_csv?from_date=YYYY-MM-DD&to_date=YYYY-MM-DD`
  - Implementación: [restaurant/reports/funnel.py](../restaurant/reports/funnel.py).
  - **Control de acceso en servidor:** permitido únicamente a `System Manager` y `Restaurant Manager` (`403` para invitados y meseros).
- **Medición real en `development` (2026-11-13 al 2026-12-12):**

| Etapa | Cantidad | Conversión sobre cuentas abiertas |
| :--- | :---: | :---: |
| 1. Cuentas abiertas | **162** | 100.0 % |
| 2. Enviadas a cocina (KDS) | **96** | 59.3 % |
| 3. Preparación completada | **63** | 38.9 % |
| 4. Cobradas y facturadas SAR | **106** | **65.4 %** |

- **Decisión concreta de negocio:** se detectan **33 órdenes enviadas a cocina (34.4 % de las 96 enviadas al KDS)** sin cierre de etapa registrado en el KDS, mientras que existen `106` facturas emitidas (incluyendo venta directa). La gerencia decide **reforzar en turnos pico el marcado obligatorio de etapas (*Listo / Entregado*) en el KDS** y separar en el seguimiento operativo las ventas de salón frente a venta directa, para medir con precisión los tiempos de preparación y evitar cuellos de botella.

---

## 4. Notificación automática e integración externa resiliente *(Clase 4)*

- **Servicio externo real:** Telegram Bot API (`https://api.telegram.org`).
- **Implementación:** [restaurant/integrations/notifications.py](../restaurant/integrations/notifications.py).
- **Disparo automático en servidor:** `doc_events["Restaurant Cash Count"]["on_submit"]` en [hooks.py](../restaurant/hooks.py) envía una alerta en español únicamente cuando existe descuadre real (`abs(total_difference) > 0.009`), sin datos personales ni sensibles:
  > `"Alerta de caja LEAF: descuadre de {currency} {diff:,.2f} en {branch_label} (arqueo {doc.name})."`
- **Secretos:** se leen exclusivamente de `site_config.json` (`telegram_bot_token`, `telegram_chat_id`), nunca en código ni en Git.
- **Resiliencia:**
  - `timeout = 5` segundos en la petición HTTP.
  - El envío del arqueo **nunca falla ni se cuelga** si Telegram tarda, responde error o no está configurado.
  - Los envíos fallidos o sin credenciales se registran con estado **`[TELEGRAM_PENDIENTE]`** en el historial nativo (`Comment`) del arqueo.
  - `scheduler_events["hourly"]` ejecuta `retry_pending_notifications` hasta `MAX_RETRIES = 3` intentos, ocultando siempre el token en cualquier log (`[REDACTED]`).

