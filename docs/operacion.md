# Operación y rendimiento — Módulo Restaurante (LEAF ERP v14)

Este documento reúne la evidencia de **Core Web Vitals** (Módulo 9, Clase 2) y los **4 pilares de operación en producción** (Módulo 9, Clase 3) del módulo Restaurante sobre **LEAF ERP v14**.

---

## 1. Core Web Vitals

### 1.1 Páginas públicas en la demo (Lighthouse 12, móvil simulado)

Medí `https://demo.grintsys.com` el 15 de diciembre de 2026 con la red y el procesador limitados de Lighthouse móvil. La demo aún no tiene las mejoras del punto 1.2. Lighthouse no mide el INP sin una persona que toque la pantalla; en su lugar da el TBT (tiempo con la página bloqueada).

| Pantalla | Rendimiento | **LCP** *(meta ≤ 2 500 ms)* | **CLS** *(meta ≤ 0.1)* | TBT | Accesibilidad | SEO |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Inicio de sesión** (3 corridas) | 66–93 | 1 963 / 5 007 / 1 965 ms | 0.000–0.025 | 254–305 ms | 86 | 92 |
| **Bienvenida** (2 corridas) | 76–82 | **3 738 / 3 791 ms** (fuera de la meta) | 0.000 / 0.176 | 0 ms | 90 | 100 |

### 1.2 Bienvenida después de mejorarla

La tipografía de Google retrasaba el texto principal. Ahora carga en segundo plano, las capturas ocultas cargan después y corregí el contraste y las pestañas para lectores de pantalla. Medí el resultado en el sitio de pruebas local, con la misma herramienta y con compresión como la demo: la red no es la misma, así que la comparación definitiva se repite al publicar.

| Medida | Antes (demo) | Después (local) |
| :--- | :---: | :---: |
| LCP | 3 738 / 3 791 ms | 2 561 / 2 413 / 2 558 ms |
| Rendimiento | 76–82 | 85–90 |
| Accesibilidad | 90 | 100 |

Una de las tres corridas aún marcó un CLS de 0.176.

### 1.3 Pantallas más usadas (teléfono lento simulado)

Playwright con un Pixel 5 simulado, red de 1.6 Mbps con 150 ms de espera y procesador 4 veces más lento, en el sitio de pruebas local con compresión y caché de un año como la demo. «Contenido útil» es el momento en que la pantalla ya muestra sus datos. No uso el LCP aquí porque el navegador toma el logotipo de carga de Frappe (unos 420 ms) como elemento principal, y esa cifra engañaría.

| Pantalla | Contenido útil, primera visita | Contenido útil, visitas siguientes | **CLS** | **INP** *(meta ≤ 200 ms)* |
| :--- | :---: | :---: | :---: | :---: |
| **Punto de venta** (300 productos) | 18.7 s | 4.9–5.2 s | 0.002 | 160–224 ms, mediana 184 ms |
| **Mapa de mesas** | 13.3 s | 4.4 s | 0.001–0.002 | 48–56 ms |
| **Cocina (KDS)** | 12.9 s | 4.4–5.4 s | 0.000 | 24 ms |
| **Panel** | 13.4 s | 3.7–4.0 s | 0.029 | 72–88 ms |

Mejoras con medición antes y después (16 de diciembre de 2026):

| Pantalla | Cambio | Antes | Después |
| :--- | :--- | :---: | :---: |
| Punto de venta | El navegador solo dibuja los productos visibles (`content-visibility`) | INP 260 ms (mediana de 6) | INP 184 ms (mediana de 6) |
| Panel | El encabezado reserva su espacio desde el inicio | CLS 0.154 | CLS 0.029 |

La primera visita descarga la plataforma completa: 1 346 KB comprimidos en la demo, de los que 75 KB son del punto de venta. Conviene abrir el sistema una vez en cada equipo antes de comenzar el turno.

---

## 2. Los 4 pilares de operación en producción

### Pilar 1 · Registros estructurados (*Logs*)
- Se reutiliza el **`Error Log`** nativo de Frappe (`frappe.log_error`), que registra marca de tiempo, título y traza técnica accesible únicamente a administradores (`System Manager`).
- **Regla de seguridad:** jamás se registran contraseñas, tokens, PINs de mesero en claro ni datos sensibles de pago.
- Las respuestas públicas (como el endpoint de salud o errores HTTP `404`) nunca exponen trazas internas ni nombres de servidores/bases de datos.

### Pilar 2 · Alertas de errores
- Cada hora, `email_error_summary` ([notifications.py](../restaurant/integrations/notifications.py)) revisa el `Error Log` y envía a los `System Manager` **un solo correo** con los errores nuevos agrupados. Si no hay errores, no envía nada. El correo lleva títulos y cantidades, nunca el detalle técnico.
- No se usa `Notification` sobre `Error Log`: un fallo del correo registraría otro error y volvería a disparar el aviso.
- **Para activarlo** hace falta una Cuenta de correo saliente predeterminada (Restaurante → Correo electrónico) y el programador de tareas encendido. La misma cuenta envía los enlaces para recuperar la contraseña.
- **Prueba del 16/12/2026:** en el sitio de pruebas, con un servidor de correo local, llegaron el enlace de recuperación y el resumen de errores. **Pendiente:** activarlo con una cuenta real.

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
- **Dónde se ve:** sección «Métrica clave» del Dashboard (`/app/restaurant-dashboard`), con los 4 pasos, filtro de fechas y exportación CSV para la compañía elegida.
- **API y exportación:**
  - `GET /api/method/restaurant.reports.funnel.get_order_funnel?from_date=YYYY-MM-DD&to_date=YYYY-MM-DD`
  - `GET /api/method/restaurant.reports.funnel.export_order_funnel_csv?from_date=YYYY-MM-DD&to_date=YYYY-MM-DD`
  - Implementación: [restaurant/reports/funnel.py](../restaurant/reports/funnel.py).
  - **Control de acceso en servidor:** permitido únicamente a `System Manager` y `Restaurant Manager` (`403` para invitados y meseros).
- **Cómo se cuenta:** cada paso solo incluye cuentas del paso anterior, así que nunca crece. Las ventas directas no pasan por cocina y se muestran aparte, igual que las cuentas cobradas que nadie marcó como preparadas.
- **Medición en `development` (2026-11-13 al 2026-12-16):** son datos de prueba. Las cuentas canceladas no se cuentan, y el 16/12 se cancelaron 56 cuentas de prueba que seguían abiertas; por eso la conversión es más alta que en un restaurante real.

| Etapa | Empresa Demostrativa | MOJITO BISTRO |
| :--- | :---: | :---: |
| 1. Cuentas abiertas, sin ventas directas | **56** | **17** |
| 2. Enviadas a cocina (KDS) | **55** (98.2 %) | **17** (100 %) |
| 3. Preparación completada | **44** (78.6 %) | **8** (47.1 %) |
| 4. Preparadas, cobradas y facturadas SAR | **44** (78.6 %) | **8** (47.1 %) |
| Aparte: ventas directas cobradas | 35 | 1 |
| Aparte: cobradas sin marcar como preparadas | 10 | 9 |

- **Decisión concreta de negocio:** la mayor caída está entre el envío a cocina y la preparación completada: 19 cuentas se cobraron sin que la cocina las marcara. La gerencia decide **reforzar en turnos pico el marcado de etapas en el KDS**, para medir con precisión los tiempos de preparación.

---

## 4. Notificación automática e integración externa resiliente *(Clase 4)*

- **Servicio externo real:** Telegram Bot API (`https://api.telegram.org`).
- **Implementación:** [restaurant/integrations/notifications.py](../restaurant/integrations/notifications.py).
- **Disparo automático en servidor:** `doc_events` en [hooks.py](../restaurant/hooks.py) envía una alerta en español al cerrar la caja (`POS Closing Shift`) o al guardar un arqueo parcial (`Restaurant Cash Count`), únicamente cuando existe descuadre real (más de `0.009`), sin datos personales ni sensibles:
  > `"Alerta de caja LEAF: descuadre de {currency} {diff:,.2f} en {branch_label} ({cierre o arqueo} {doc.name})."`
- **Configuración:** pantalla «Alertas de Telegram» (`/app/restaurant-telegram-settings`), para `System Manager` y, desde el 18/12/2026, `Restaurant Manager`. El token se guarda cifrado y nunca vuelve al navegador ni se escribe en código o en Git ([decisión 008](decisiones/008-alertas-de-telegram-en-una-pantalla-propia.md)).
- **Conexión real comprobada (16/12/2026):** el bot entregó el mensaje de prueba en el entorno local.
- **Resiliencia:**
  - `timeout = 5` segundos en la petición HTTP.
  - El envío del arqueo **nunca falla ni se cuelga** si Telegram tarda, responde error o no está configurado.
  - Los envíos fallidos se registran con estado **`[TELEGRAM_PENDIENTE]`** en el historial nativo (`Comment`) del arqueo.
  - Con las alertas desactivadas no se envía ni se acumula nada, y los pendientes anteriores no gastan intentos.
  - `scheduler_events["hourly"]` ejecuta `retry_pending_notifications` hasta `MAX_RETRIES = 3` intentos, ocultando siempre el token en cualquier log (`[REDACTED]`).

