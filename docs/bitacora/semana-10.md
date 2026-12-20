# Bitácora — Semana 10: Lanzamiento

**Proyecto:** Módulo Restaurante sobre LEAF ERP v14 (`SOLFAHSA/restaurant`)  
**Rama principal:** `feature/modulo-restaurante`  
**Autor:** Manuel Padilla, Ingeniería en Informática, CEUTEC  
**Semana:** del 14 al 20 de diciembre de 2026  
**Defensa:** domingo 20 de diciembre de 2026

---

## 1. Qué hice esta semana

| Bloque | Pull request | Resultado |
| :--- | :---: | :--- |
| Cierre del módulo 9 | `#141` | Configuración de cada caja en su Perfil de POS, datos separados por sucursal, pantalla de alertas de Telegram con token cifrado, modo sin conexión corregido y limpieza de código repetido |
| Punto de venta y documentos | `#142` | Diseño para teléfono y tableta, formatos de factura propios, precuenta corta y detallada, Formato 4 con QR y pantalla del cliente |
| Cierre de ventas y arqueo | `#143` | Arqueo con fondo declarado, cheques y bancos registrados; cierre de ventas en ticket de 80 mm y en carta |
| Logo de las páginas públicas | `#144` | La hoja del logo ya no se ve encimada |
| Pipeline | `#145` | Fijé la versión de ERPNext de Grintsys para que un cambio externo no rompiera las pruebas |
| Documentación final y permisos del supervisor | PR de cierre de esta semana | Manual por rol, presentación del producto y permisos descritos abajo |

### Documentación para los tres lectores

| Lector | Documento | Qué contiene |
| :--- | :--- | :--- |
| Quien usa la app | [Manual de usuario](../manual.md) | Un capítulo por rol, con pasos y capturas. También se abre dentro de la app en `/manual`, y cada persona ve solo el capítulo de su rol |
| Quien la mantiene | [README](../../README.md) y [documento técnico](../documento-tecnico-restaurante.md) | Instalación, variables sin valores, arquitectura, datos, seguridad, pruebas y operación |
| Quien decide | [Presentación del producto](../../restaurant/www/presentacion.html) | Un solo archivo HTML con las 8 secciones del curso |

El manual tiene una sola fuente: la página `/manual` lee `docs/manual.md`. Así no hay dos versiones que se puedan contradecir.

### Permisos del supervisor

En el restaurante, el supervisor es quien administra el negocio. Por eso su perfil ahora:

- **Puede** mantener productos, precios, clientes, meseros, bancos y métodos de pago, y crear, configurar y deshabilitar cajas.
- **No puede** borrar una caja: la deshabilita, para conservar sus ventas y cierres.
- **No puede** ver ni cambiar las cuentas de correo del sistema, porque por ellas salen los enlaces para recuperar contraseñas.
- **Solo ve** empleados con el puesto Mesero, no el resto del personal.

Cada regla se comprueba en el servidor y tiene su prueba. El detalle está en la [matriz de permisos](../permisos.md).

---

## 2. Dónde está cada punto del piso

| # | Requisito | Archivo |
| :-: | :--- | :--- |
| 1 | 20 o más tablas relacionadas | `docs/db-export.json`: 22 tablas y 51 relaciones |
| 2 | 3 o más roles | `docs/permisos.md` y `restaurant/pos_context.py` |
| 3 | 6 o más flujos completos | Tabla siguiente |
| 4 | Panel, reporte y exportación | `restaurant/reports/funnel.py` |
| 5 | Búsqueda y filtros | `restaurant/tables/location.py` |
| 6 | Carga de archivos validada | `restaurant/utils.py`, función `validate_image_upload` |
| 7 | Notificación | `restaurant/integrations/notifications.py` |
| 8 | Bitácora de auditoría | `restaurant/pos_auth.py`, función `log_restaurant_audit` |
| 9 | Integración externa | Telegram Bot API, en `restaurant/integrations/notifications.py` |
| 10 | PWA y pantalla sin conexión | `restaurant/public/manifest.json`, `restaurant/www/sw.js` y `restaurant/www/offline.html` |

| Flujo | Pantalla | Archivo, dentro de `restaurant/restaurant/page/` |
| :--- | :--- | :--- |
| Servicio de mesa | `/app/restaurant-pos` | `restaurant_pos/pos_menu.js` |
| Cobro y factura | `/app/restaurant-pos` | `restaurant_pos/pos_payment.js` |
| Cierre de caja | `/app/restaurant-pos` | `restaurant_pos/pos_cash.js` |
| Cocina | `/app/restaurant-kds` | `restaurant_kds/restaurant_kds.js` |
| Áreas del restaurante | `/app/restaurant-location` | `restaurant_location/restaurant_location.js` |
| Reportes | `/app/restaurant-reports` | `restaurant_reports/restaurant_reports.js` |

---

## 3. Pruebas

Corrida local del 19/12/2026, en el sitio de pruebas `test_restaurant`:

| Conjunto | Resultado |
| :--- | :--- |
| Módulo (Frappe) | 575 pruebas: 560 aprobadas y 15 que no pasan |
| Pantalla (Node) | 23 de 23 |
| Estilo (`ruff`) y sintaxis de JavaScript | Sin errores |
| Navegador (Playwright) | No las repetí en mi computadora; las corre el pipeline en cada pull request |

Las 15 que no pasan son de numeración fiscal y del ticket del SAR: 11 de `test_fiscal_numbering`, justificadas en [`known_test_failures.txt`](../../.github/known_test_failures.txt), y 4 de `test_sar_ticket`, que dependen de los datos de mi sitio local. Ninguna es nueva.

La última corrida del pipeline en la rama principal, después del PR `#144`, terminó en verde.

---

## 4. Qué hizo la IA y qué hice yo

Trabajé con Claude Code y con Codex como asistentes de programación y redacción.

- **Hizo la IA:** propuso y escribió buena parte del código, las pruebas y los textos; recorrió las pantallas y comparó el manual con el sistema.
- **Hice yo:** definí qué necesita cada rol, tomé las capturas del proceso, probé las pantallas, pedí los cambios y decidí qué se quedaba.
- **Un ejemplo de propuesta que cambié:** la IA recomendó quitarle al supervisor el control de las cajas y la contabilidad. No lo acepté, porque en el restaurante esa persona administra el negocio. La regla final es mía: puede crear y modificar cajas, pero no borrarlas.

---

## 5. Límites y trabajo futuro

- **Usuarios de prueba:** participaron 2 personas y el curso pedía de 3 a 5. Es una muestra pequeña y la presento así.
- **Imágenes públicas:** las fotos de áreas y el logo no son privados ni tienen enlace que vence, porque no contienen datos sensibles. El servidor sí comprueba que el archivo sea una imagen real.
- **Autopedido del cliente:** la opción existe en la configuración, pero la pantalla del comensal todavía no está hecha.
- **Envío automático de facturas por WhatsApp, cortesías de la casa y propina como pasivo:** siguen abiertos en GitHub (`#18`, `#16` y `#43`).
- **Respaldo externo de producción:** restauré un respaldo en mi entorno el 13/12/2026; falta automatizar la copia fuera del servidor.

---

## 6. Pendiente al escribir esta bitácora

- [ ] Publicar esta versión en `https://demo.grintsys.com`, con respaldo previo.
- [ ] Comprobar `/manual` y `/presentacion` en la demo.
- [ ] Crear tres cuentas de demostración con datos ficticios y recorrer los seis flujos.
- [ ] Confirmar una alerta de Telegram desde la demo.
- [ ] Instalar la app en un teléfono y abrirla en modo avión.
- [ ] Publicar la etiqueta `semana-10`.
