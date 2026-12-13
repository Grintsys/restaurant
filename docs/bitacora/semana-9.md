# Bitácora — Semana 9: Listo para el mercado

**Proyecto:** Módulo Restaurante sobre LEAF ERP v14 (`SOLFAHSA/restaurant`)  
**Rama principal:** `feature/modulo-restaurante`  
**Autor:** Juan Manuel Padilla  
**Fecha de cierre de código:** 13 de diciembre de 2026

---

## 1. Resumen de lo entregado en la Semana 9

Durante la Semana 9 llevé el módulo Restaurante al estándar comercial del curso, respetando la arquitectura nativa de Frappe y ERPNext v14 (sin modificar `frappe`, `erpnext` ni `posawesome`) y manteniendo las 4 compuertas del CI de GitHub Actions en verde en cada PR:

| Bloque | Pull Request | Merge commit | Qué implementé |
| :--- | :---: | :---: | :--- |
| **Clase 1 · 5 principios UX** | PR `#132` (cierra `#131`) | `ce0c908` | Anti-doble clic, textos claros en español de restaurante, botones vacíos deshabilitados + `frappe.confirm`, selector visible de mesas y mensajes de error útiles en POS, KDS, mapa de mesas y tablero + prueba `restaurant/tests/ui/ux_principles.cjs`. |
| **Clase 1 · Accesibilidad básica y `360 px`** | PR `#134` (cierra `#133`) | `47d4e27` | Contraste ≥ 4.5:1, etiquetas `label`/`aria-label`, `:focus-visible` y teclado (`Enter`/`Space`), atributo `alt` en logos y corrección de desbordamiento horizontal en `360 px` (`restaurant-dashboard`) + prueba `restaurant/tests/ui/accessibility_wcag.cjs` y E2E `e2e/tests/accesibilidad-360.spec.js`. |
| **Clase 2 · Bloque 2A (SEO, OG, `robots.txt`, `404`)** | PR `#136` (cierra `#135`) | `30ab7d7` | Rediseño de bienvenida pública (`/restaurant-welcome`) con `Plus Jakarta Sans` y 4 capturas reales (Mesas, Caja, Cocina KDS y Reportes), página `404` real en español (`404.py`/`404.html`), tarjeta Open Graph `1200×630` (`restaurant-og.png` + `/tarjeta-social`), `/robots.txt` y `restaurant/website_seo.py` conectado a `update_website_context` en `hooks.py`. |
| **Clase 2 · Bloque 2B (PWA + modo sin conexión)** | PR `#136` (cierra `#135`) | `30ab7d7` | `restaurant/public/manifest.json` (`start_url: "/login"`, `display: "standalone"`), íconos PNG `180×180`, `192×192` y `512×512` con el logo completo **Leaf**, Service Worker `/sw.js` (`leaf-restaurant-shell-v3`, solo cáscara estática, nunca cachea `/api/`, `/private/`, `/files/` ni `/app`), `restaurant_pwa.js` vía `web_include_js` y pantalla `/offline` con ilustración personalizada. |
| **Clase 2 · Bloque 2C (Core Web Vitals)** | PR `#137` | `cbda0a4` | Medición de `LCP`, `INP` y `CLS` en emulación móvil (`390×844`) sobre `/restaurant-welcome`, `/login` y `/offline`, documentada en `docs/operacion.md`. |
| **Clase 3 · Operación y endpoint de salud** | PR `#137` | `cbda0a4` | Endpoint público `GET /api/method/restaurant.api.health` (`SELECT 1`, HTTP `200` `{"ok": true}` / HTTP `503` `{"ok": false}` sin fuga de detalles internos), pruebas en `restaurant/tests/test_health.py` (2/2 OK) y los 4 pilares de operación en `docs/operacion.md`. |
| **Clase 4 · Embudo de órdenes y alerta Telegram resiliente** | PR `#138` | `d5de9c4` | `restaurant/reports/funnel.py` (4 etapas reales, métrica clave `106` / `65.4 %`, filtro de fechas, `403` para invitados/meseros y exportación CSV segura), `restaurant/integrations/notifications.py` (Telegram Bot API con `timeout=5 s`, credenciales en `site_config.json`, estado `[TELEGRAM_PENDIENTE]` y reintento horario con token redactado) y `restaurant/tests/test_clase_4_funnel_and_notifications.py` (9/9 OK). |

---

## 2. Mapa exacto de archivos para Fase 0 / «Tu entrega»

| Pieza del Piso | Archivo / Ruta exacta | Qué hace |
| :--- | :--- | :--- |
| **SEO / Open Graph / `robots.txt`** | `restaurant/website_seo.py` + `restaurant/hooks.py` | Completa `description`, `og:title`, `og:description`, `og:image` (URL absoluta), `favicon` y `Website Settings.robots_txt`. |
| **Bienvenida pública** | `restaurant/www/restaurant-welcome.html` | Landing en español (`<html lang="es">`), carrusel interactivo de 4 pantallas reales, enlaces a `/login` y `/privacidad`. |
| **Error 404 real** | `restaurant/www/404.py` + `restaurant/www/404.html` | Devuelve código HTTP `404` real en español con botón de regreso al inicio. |
| **Tarjeta Open Graph** | `restaurant/public/images/restaurant-og.png` + `restaurant/www/tarjeta-social.html` | Imagen `1200×630 px` para compartir por WhatsApp y redes sociales, con vista previa descargable. |
| **Manifiesto PWA e íconos** | `restaurant/public/manifest.json` + `restaurant/public/images/pwa-icon-{192,512}.png` + `apple-touch-icon-180.png` | Instalable en escritorio y móvil abriendo directo en `/login` con el logo completo **Leaf**. |
| **Service Worker y offline** | `restaurant/www/sw.js` + `restaurant/www/offline.html` + `restaurant/public/js/restaurant_pwa.js` | Caché solo de cáscara estática (`leaf-restaurant-shell-v3`), excluye `/api/`, `/private/`, `/files/` y `/app`, y sirve `/offline` sin red. |
| **Endpoint público de salud** | `restaurant/api.py` (`GET /api/method/restaurant.api.health`) | Chequeo `SELECT 1` real; responde `200` `{"ok": true}` o `503` `{"ok": false}` registrando el detalle técnico solo en `Error Log`. |
| **Panel / Embudo y exportación CSV** | `restaurant/reports/funnel.py` | Calcula las 4 etapas reales (`Cuentas abiertas` → `Enviadas a cocina KDS` → `Preparación completada` → `Cobradas y facturadas SAR`), bloquea sin rol (`403`) y exporta CSV. |
| **Notificación e integración externa** | `restaurant/integrations/notifications.py` | Envía alertas de descuadre de caja vía Telegram Bot API (`https://api.telegram.org`) con `timeout=5 s`, secretos en `site_config.json`, estado `[TELEGRAM_PENDIENTE]` y reintento horario. |
| **Operación y métricas** | `docs/operacion.md` | Core Web Vitals (`390×844`), 4 pilares de operación, respaldo/restauración, decisión de negocio y ficha técnica de Telegram. |

---

## 3. Flujos completos del piso con pruebas automatizadas (CI verde)

1. **Flujo central de caja y facturación SAR** (`e2e/tests/flujo-central.spec.js`): apertura de turno, cobro en efectivo y emisión de factura SAR con CAI.
2. **Permiso de mesero** (`e2e/tests/permiso-mesero.spec.js`): el mesero agrega productos y no ve ni accede al cobro.
3. **Configuración de salón, mesas, KDS y denominaciones** (`e2e/tests/configuracion.spec.js`): supervisor crea y limpia configuración; el mesero no puede configurar.
4. **Catálogo, impuestos ISV y recetas** (`e2e/tests/catalogo.spec.js`): administrador de catálogo crea productos (ISV 15 %, 18 %, exento), precios, paquete de productos y grupo de opciones; supervisor bloqueado.
5. **Servicio de mesa extremo a extremo** (`e2e/tests/mesero.spec.js`): abrir mesa, agregar/editar/quitar productos, nota para cocina, envío a KDS, traslado de mesa y cancelación controlada.
6. **Accesibilidad móvil `360 px` y UX** (`e2e/tests/accesibilidad-360.spec.js`, `restaurant/tests/ui/ux_principles.cjs`, `restaurant/tests/ui/accessibility_wcag.cjs`): verificación sin scroll horizontal, etiquetas, contraste y foco.
7. **Embudo gerencial y alerta externa resiliente** (`restaurant/tests/test_clase_4_funnel_and_notifications.py` y `restaurant/tests/test_health.py`): métricas reales con RBAC `403`, CSV, endpoint de salud `200`/`503` y manejo de fallas/reintentos en Telegram.

---

## 4. Verificación y evidencia

- **CI de GitHub Actions:** 4/4 trabajos en verde (`Estilo y sintaxis`, `Revisar secretos de la base de pruebas`, `Pruebas del módulo (Frappe + ERPNext)` y `Pruebas de navegador`) en los PR `#132`, `#134`, `#136`, `#137` y `#138`.
- **Pruebas unitarias agregadas en Semana 9:**
  - `test_website_seo.py`: 5/5 OK.
  - `test_health.py`: 2/2 OK.
  - `test_clase_4_funnel_and_notifications.py`: 9/9 OK.
- **Consulta real del embudo en `development` (`2026-11-13` al `2026-12-12`):** `162` abiertas → `96` enviadas a KDS → `63` completadas → `106` cobradas y facturadas SAR (`65.4 %`).
- **Pendientes operativos en `https://demo.grintsys.com` (fuera de Git):**
  1. Desplegar `feature/modulo-restaurante` actualizado y ejecutar `bench migrate` + `clear-cache`.
  2. Configurar `Home Page = restaurant-welcome` en `Website Settings`.
  3. Configurar `telegram_bot_token` y `telegram_chat_id` en `site_config.json`.
  4. Registrar fecha y resultado de una restauración real de respaldo y repetir Lighthouse móvil en producción.
  5. Probar la instalación PWA en un teléfono real bajo `HTTPS`.
