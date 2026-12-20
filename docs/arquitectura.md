# Arquitectura del módulo Restaurante

**Proyecto:** Módulo Restaurante para LEAF ERP v14 (Grintsys)
**Última revisión:** 17/12/2026 (semana 10: pantalla del cliente, modo oscuro y tickets de caja)
**Decisiones registradas:** [`docs/decisiones/`](decisiones/)

El módulo es una *Custom App* de Frappe llamada `restaurant`. Orquesta la operación de salón, cocina y caja, y delega en ERPNext todo lo transaccional: facturación, impuestos, contabilidad, inventario y numeración fiscal. La regla del proyecto es **reutilizar lo nativo y crear solo lo que no existe**.

---

## 1. Contexto

Quién usa el sistema y con qué sistemas externos se comunica.

```mermaid
flowchart LR
    mesero([Mesero])
    cajero([Cajero])
    supervisor([Supervisor / Gerente])
    cocina([Personal de cocina])
    admin([Administrador])

    sistema["**LEAF ERP · Módulo Restaurante**<br/>Toma de órdenes, cocina, cobro,<br/>facturación SAR y arqueo de caja"]

    impresora[["Impresora de tickets<br/>(impresión del navegador)"]]
    whatsapp[["WhatsApp<br/>(enlace para compartir la factura)"]]
    telegram[["Telegram<br/>(alertas de descuadre de caja)"]]
    correo[["Servidor de correo<br/>(contraseñas, facturas y errores)"]]
    sar[["SAR Honduras<br/>(CAI y rangos autorizados, cargados a mano)"]]

    mesero -- "abre mesas, toma órdenes,<br/>envía a cocina, imprime precuenta" --> sistema
    cajero -- "cobra, factura, abre y cierra turno,<br/>hace el arqueo" --> sistema
    supervisor -- "autoriza con PIN: anulaciones,<br/>descuentos sobre el límite" --> sistema
    cocina -- "avanza etapas en la<br/>pantalla de cocina (KDS)" --> sistema
    admin -- "configura productos, impuestos,<br/>medios de pago y roles" --> sistema

    sistema -- "ticket SAR y comandas" --> impresora
    sistema -- "enlace wa.me" --> whatsapp
    sistema -- "Bot API, HTTPS" --> telegram
    sistema -- "SMTP" --> correo
    sar -. "CAI, prefijo y rango<br/>de numeración" .-> sistema
```

## 2. Contenedores

Las piezas que se ejecutan por separado y cómo se comunican.

```mermaid
flowchart TB
    navegador["**Navegador**<br/>Desk de Frappe + páginas del POS,<br/>cocina (KDS), mapa de mesas y comandas<br/>(JavaScript)"]

    subgraph servidor["Servidor de aplicaciones (Bench)"]
        web["**Servidor web**<br/>Python · Frappe v14<br/>Apps: frappe · erpnext (Grintsys)<br/>· posawesome · restaurant"]
        socket["**Servidor de tiempo real**<br/>Node.js · Socket.IO<br/>(puerto 9000)"]
        workers["**Workers y scheduler**<br/>tareas en segundo plano"]
    end

    db[("**MariaDB**<br/>DocTypes, facturas,<br/>GL Entry, Stock Ledger")]
    cache[("**Redis**<br/>caché y colas")]

    navegador -- "HTTPS · API REST<br/>/api/method/restaurant.*" --> web
    navegador <-- "WebSocket<br/>restaurant_kds_update" --> socket
    web -- "SQL (ORM de Frappe)" --> db
    web -- "publica eventos" --> cache
    cache -- "eventos" --> socket
    workers --> db
    workers --> cache
```

| Contenedor | Tecnología | Responsabilidad |
| :--- | :--- | :--- |
| Navegador | JavaScript (páginas Desk de Frappe) | Mostrar pantallas, recoger datos y llamar a la API. No decide reglas de negocio ni calcula montos fiscales. |
| Servidor web | Python 3.11, Frappe v14 | API (`@frappe.whitelist`), reglas de negocio y acceso a datos. |
| Tiempo real | Node.js, Socket.IO | Avisar a cocina y a las pantallas de estado sin recargar. Si este servicio no corre, la pantalla de cocina requiere F5 (hallazgo S5-P1-02). |
| MariaDB | Base de datos relacional | Persistencia de todos los documentos. |
| Redis | Caché y colas | Caché, colas de trabajo y canal de eventos hacia Socket.IO. |

## 3. Las tres capas en este stack

| Capa | Qué contiene en el proyecto | Ejemplos |
| :--- | :--- | :--- |
| **Presentación** | Páginas y formularios en JavaScript, y los endpoints `@frappe.whitelist` que reciben pedidos | Las partes `pos_*.js` del POS en `restaurant/restaurant/page/restaurant_pos/` (unidas por `public/js/restaurant_pos.bundle.js`), `restaurant_kds.js`, `public/js/item_restaurant_list.js`; endpoints `save_pos_order`, `pay_and_invoice_order` |
| **Negocio** | Reglas y casos de uso del restaurante, más el motor transaccional de ERPNext | `orders/validation.py` (`validate_order`: totales e impuesto obligatorio), `checkout/invoice.py` (`pay_and_invoice_order`), `pos_auth.py` (PIN de supervisor), `checkout/invoice_events.py` (reabrir la orden al anular), `orders/order_operations.py`, `cash/cash_count.py`; en ERPNext: `SalesInvoice` (CAI, ISV, GL, inventario) |
| **Datos** | DocTypes (esquema en JSON), ORM de Frappe y MariaDB | `restaurant/restaurant/doctype/*` (Restaurant Order, Restaurant Table, Restaurant Cash Count…); documentos nativos Sales Invoice, GL Entry, Stock Ledger Entry |

**Regla de dependencias:** la pantalla llama a la API; la API llama al caso de uso; el caso de uso usa el ORM. Ninguna regla de negocio se decide solo en JavaScript: el navegador puede mostrar un total estimado, pero el servidor lo recalcula siempre.

Reglas que ya se movieron a su capa durante la semana 6:

- La **tasa de impuesto** de cada producto ya no se adivina en el menú por el nombre de la plantilla: la resuelve el servidor con la búsqueda nativa de ERPNext ([decisión 001](decisiones/001-impuestos-nativos-por-producto-y-grupo.md)).
- Los **totales** de una orden facturada ya no se calculan por separado: la factura es la fuente de verdad ([decisión 002](decisiones/002-factura-como-fuente-de-verdad.md)).

## 4. Estructura de carpetas

### Estructura actual (por funcionalidad)

En la semana 7 el antiguo `pos.py` (4,016 líneas) se separó por funcionalidad (issue #27). En la semana 9 terminé de ordenar el código en cinco fases (issue #116):

| Fase | PR | Qué cambió |
| :--- | :--- | :--- |
| 1 | #123 | Los 15 módulos que seguían sueltos en `restaurant/` se movieron con `git mv` a la carpeta de su área: `kitchen/`, `tables/`, `orders/`, `cash/`, `checkout/`, `catalog/`, `reports/` y `pos_settings/`. |
| 2 | #124 | `validate_order` y `pay_and_invoice_order` se dividieron en pasos con nombre, protegidos antes por pruebas de caracterización. |
| 3 | #125 | La pantalla del POS se dividió en partes por área, unidas por un bundle de `bench build` ([decisión 006](decisiones/006-pos-en-partes-con-bundle-de-esbuild.md)). |
| 4 | #126 | Las 25 pruebas de navegador (Playwright) corren en el CI. |
| 5 | #127 | Revisión de seguridad: avisos del POS escapados y errores sin detalle técnico ([`seguridad.md`](seguridad.md)). |

`pos.py` conserva solo el arranque del POS (`get_pos_bootstrap`) y vuelve a exponer cada función con su misma dirección `restaurant.pos.<nombre>`, para que la pantalla y los hooks no cambien.

```text
apps/restaurant/
├── restaurant/
│   ├── pos.py                   # Arranque del POS (get_pos_bootstrap) y direcciones públicas
│   ├── pos_context.py           # Contexto compartido: usuario, empresa, sucursal, turno
│   ├── pos_auth.py              # Roles, PIN de supervisor y bitácora de auditoría
│   ├── utils.py                 # Ayudantes compartidos (carga para guardar, roles de gerente, imágenes)
│   ├── kitchen/                 # Cocina: pantalla KDS, etapas, tiempos y segmentos de preparación
│   ├── tables/                  # Mesas, mapa de mesas y áreas
│   ├── orders/                  # Órdenes: validación, serialización, servicio, cambios y operaciones
│   ├── cash/                    # Caja: turno, movimientos, arqueo y medio de pago en efectivo
│   ├── checkout/                # Cobro: factura, descuentos, inventario, cuentas, opciones, extras y ticket SAR
│   ├── catalog/                 # Menú, precios, ISV del producto y configuración del platillo
│   ├── reports/                 # Datos del tablero y embudo de órdenes (solo lectura)
│   ├── integrations/            # Avisos externos: Telegram y correo
│   ├── pos_settings/            # Configuración del POS, estaciones y comandas
│   ├── api.py                   # Estado de salud del sistema (único acceso público)
│   ├── website_seo.py           # Título, descripción y robots.txt de las páginas públicas
│   ├── setup.py                 # Roles y permisos al instalar o migrar
│   ├── patches/                 # Cambios de datos que corren una sola vez al migrar
│   ├── www/                     # Páginas públicas: bienvenida, privacidad, 404 y sin conexión
│   ├── restaurant/doctype/      # DocTypes propios (capa de datos)
│   ├── restaurant/page/         # Pantallas: POS, cocina, mesas, comandas, áreas, reportes y tablero
│   ├── restaurant/report/       # Reportes de ventas, caja, cocina e inventario
│   ├── public/js/               # Recursos compartidos y restaurant_pos.bundle.js
│   ├── public/css/              # Estilos compartidos, restaurant_pos.bundle.scss y parciales pos/
│   └── tests/                   # Pruebas automáticas (FrappeTestCase, Node y semilla E2E)
├── e2e/                         # Pruebas de navegador (Playwright)
└── docs/                        # Arquitectura, decisiones, pruebas y bitácoras
```

Las pruebas se quedan todas en `restaurant/tests/`, sin subcarpetas por área, para que `bench run-tests --app restaurant` las encuentre igual que antes.

### Diccionario de nombres del código

El código va en inglés (regla del proyecto); este es su significado:

| Carpeta o archivo | Significado | Qué contiene |
| :--- | :--- | :--- |
| `pos_context.py` | Contexto del punto de venta | Quién es el usuario, su empresa, su sucursal y su turno |
| `kitchen/kds.py` | Pantalla de cocina | Tickets, etapas de preparación, reimpresión y tiempo real |
| `kitchen/kds_setup.py` | Instalación del KDS | Pantalla y etapas predeterminadas, sin duplicar |
| `kitchen/kitchen_timing.py` | Tiempos de cocina | Tiempo total de cada tanda de preparación |
| `kitchen/order_kds.py` | Cocina y cuentas | Conservar el avance de cocina al dividir o unir cuentas |
| `tables/table_management.py` | Mesas | Validar y guardar mesas y el mapa de mesas |
| `tables/location.py` | Áreas | Editor de áreas del restaurante |
| `orders/validation.py` | Validación de órdenes | `validate_order` en pasos: encabezado, cliente, mesero, mesa, sucursal, precios y totales |
| `orders/serialization.py` | Datos de la orden | Lo que la pantalla necesita de cada orden y las mesas en vivo |
| `orders/service.py` | Servicio de órdenes | Guardar (`save_pos_order` en pasos: empresa, orden, permisos, encabezado y productos), enviar a cocina, precuenta, reimpresión y autopedido |
| `orders/changes.py` | Cambios a órdenes | Transferir, dividir, anular productos, vaciar y desbloquear |
| `orders/order_operations.py` | Operaciones de cuentas | Repartir cuentas sin facturar y su avance de cocina, en una sola transacción |
| `cash/shift.py` | Caja / turno | Apertura, movimientos de efectivo, vista previa y cierre |
| `cash/cash_count_print.py` | Arqueo de caja | Datos de los formatos del arqueo (ticket y carta): fondo, billetes, otros medios, movimientos y comparación con el sistema |
| `cash/closing_report.py` | Cierre de ventas | Datos de los formatos de cierre (ticket y carta), leídos de las facturas, pagos y conteo del turno |
| `cash/cash_count.py` | Arqueo | Arqueo de caja integrado con los turnos de POS Awesome |
| `cash/payment_methods.py` | Medio en efectivo | Cuál medio de pago es efectivo, según el Perfil de POS |
| `checkout/invoice.py` | Cobro / factura | `pay_and_invoice_order` en pasos: bloquear la orden, perfil, líneas, pagos, impuestos y factura nativa |
| `checkout/invoice_events.py` | Ciclo de la factura | Reabrir la orden cuando se anula la factura nativa |
| `checkout/option_components.py` | Opciones y combos | Precio e insumos de las opciones elegidas que salen del inventario; reemplazó a `combos.py` (decisión 003) |
| `checkout/discounts.py` | Descuentos | Límites y autorización del supervisor |
| `checkout/stock.py` | Inventario | Revisión de existencias antes de facturar |
| `checkout/accounts.py` | Cuentas | Cuentas contables y datos fiscales SAR |
| `checkout/extras.py` | Extras del cobro | Cupones, puntos, correo, WhatsApp y recibo |
| `checkout/invoice_share.py` | Enlace público de la factura | Enlace con clave y código QR, compartidos por el formato 4, WhatsApp y correo |
| `checkout/gift_certificates.py` | Certificados | Certificados de regalo de Grintsys en el cobro |
| `checkout/sar_format.py` | Ticket SAR | Formato del ticket fiscal de Honduras |
| `catalog/menu.py` | Catálogo / menú | Categorías, productos y precios de venta |
| `catalog/taxes.py` | Impuestos del catálogo | ISV de cada producto (15 %, 18 % o exento) |
| `catalog/item_configuration.py` | Configuración del platillo | Receta y opciones sobre Product Bundle nativo |
| `pos_settings/config.py` | Configuración del POS | Lee las opciones de cada caja desde su Perfil de POS y valida quién las cambia ([decisión 007](decisiones/007-configuracion-en-el-perfil-de-pos.md)) |
| `pos_settings/stations.py` | Estaciones | Cocina, bar e impresión de comandas |
| `pos_settings/commands.py` | Comandas | A qué estación va cada categoría |
| `reports/dashboard.py` | Tablero | Cifras del tablero del gerente |
| `reports/funnel.py` | Embudo | Cuántas cuentas llegan a cada paso, y su exportación a CSV |
| `integrations/notifications.py` | Avisos | Alerta de descuadre por Telegram y resumen de errores por correo |

### Pantalla del POS en partes

Desde el PR #125 la pantalla del POS ya no es un solo archivo. Cada área tiene el suyo en `restaurant/restaurant/page/restaurant_pos/`:

| Parte | Qué contiene |
| :--- | :--- |
| `pos_core.js` | Estado, configuración, permisos, totales y arranque; crea la clase base |
| `pos_views.js` | Vistas de Mesas, Caja y Órdenes |
| `pos_events.js` | Clics, teclado numérico, tiempo real y guardado |
| `pos_order_modals.js` | Ventanas que editan la orden |
| `pos_payment.js` | Precuenta, cobro y factura SAR |
| `pos_kitchen.js` | Comandas |
| `pos_order_operations.js` | Dividir, transferir, cancelar e información del producto |
| `pos_menu.js` | Menú, pantalla en reposo y pantalla del cliente |
| `pos_cash.js` | Movimientos de caja, arqueo y cierre |
| `pos_class.js` | Une la clase base con todas las partes; va siempre al final |

### Pantalla del cliente, modo oscuro y tickets de caja

Los agregué el 17/12/2026 y los tres reutilizan lo que ya existía:

| Función | Cómo funciona | Dónde está |
| :--- | :--- | :--- |
| **Pantalla del cliente** | Se abre en un segundo monitor desde el menú de la caja y muestra la cuenta en vivo. Al lado pasan las imágenes de publicidad de esa caja; si no hay, las fotos del menú con su precio; y si esa opción está apagada, el logo de la empresa centrado. Se acomoda al monitor, la tableta o el teléfono. | `pos_menu.js`; campos `restaurant_display_*` del Perfil de POS |
| **Modo oscuro** | Usa el tema nativo de Frappe, guardado en cada usuario. El módulo no tiene otro interruptor: caja, cocina y mesas siguen el mismo tema. | `public/js/restaurant_theme.js` y variables `--rpos-*` en `public/css/pos/_pos_base.scss` |
| **Precuentas** | Dos formatos de 80 mm: `Precuenta` (corta) y `Precuenta Detallada` (propinas a elegir, datos fiscales y datos para descuentos). Cada caja elige el suyo en su Perfil de POS. Muestran los totales guardados en la orden y llevan su propio número `PRE-00001`, que no es fiscal. | `checkout/precuenta_format.py` y `restaurant/print_format/` |
| **Propina en la factura** | En `Restaurante Formato 3 con Logo`, el total a pagar es solo el consumo. La propina voluntaria y el total con propina van al final, después de la parte fiscal. Si no hubo propina, imprime L. 0.00 y el mismo total. La factura registrada en ERPNext conserva el total con propina. Todos los tickets se ven en pantalla con el ancho del rollo de 80 mm. | `restaurant/print_format/restaurante_formato_3_con_logo/` |
| **Factura con QR** | `Restaurante Formato 4 QR` imprime un código QR que abre el PDF de la factura sin iniciar sesión. El enlace reutiliza la clave y el servicio de descarga que ERPNext de Grintsys ya ofrece en su botón «Compartir»; el mensaje de WhatsApp lleva el mismo enlace y el correo adjunta el PDF. Sin la clave correcta, el enlace no abre nada. | `checkout/invoice_share.py`, `restaurant/print_format/restaurante_formato_4_qr/` |
| **Cierre de ventas** | Al cerrar la caja se imprime `Cierre de Caja 80mm`, y el supervisor también puede usar `Cierre de Caja Carta`. Los dos muestran la facturación al contado y al crédito (exento, gravado, ISV 15 % y 18 %, propina), la primera y la última factura, el ingreso por forma de pago, los cobros de cuentas por cobrar, las notas de crédito, el dinero recibido y el cuadre de caja. Todo sale de lo que ya guardaron las facturas, los pagos y el cierre nativo; no se recalcula ningún impuesto. Si la caja oculta el monto esperado, el cajero solo ve su conteo y el supervisor ve todo. | `cash/closing_report.py`, `restaurant/print_format/cierre_de_caja_80mm/`, `restaurant/print_format/cierre_de_caja_carta/` |
| **Arqueo de caja** | En el POS, el cajero escribe el fondo de caja, cuenta billetes y monedas con las denominaciones del catálogo, y anota cheques, tarjetas y transferencias con un banco registrado. Puede registrar o importar ingresos y egresos del turno. Lo que dice el sistema y el resultado (cuadrado, sobrante o faltante) aparecen después de grabar, y si la caja oculta el monto esperado, solo el supervisor los ve. Se imprime en `Arqueo de Caja - Ticket 80mm` o `Arqueo de Caja - Carta`. | `cash/cash_count.py`, `cash/cash_count_print.py`, `restaurant/page/restaurant_pos/pos_cash.js`, `templates/print_formats/arqueo_de_caja_*.html` |
| **Tickets de caja** | Formatos de impresión de 80 mm para el movimiento de efectivo y el cierre. Cada caja puede elegir otro en su Perfil de POS. | `restaurant/print_format/` y `templates/print_formats/cash_ticket_macros.html` |

Cómo se cargan las partes del POS:

```mermaid
flowchart LR
    pagina["restaurant_pos.js<br/>(14 líneas)"] -- "frappe.require" --> bundle_js["public/js/<br/>restaurant_pos.bundle.js"]
    pagina -- "frappe.require" --> bundle_css["public/css/<br/>restaurant_pos.bundle.scss"]
    bundle_js -- "import, en orden" --> partes["pos_core.js … pos_cash.js<br/>pos_class.js al final"]
    bundle_css -- "@import" --> parciales["public/css/pos/_pos_*.scss<br/>(9 parciales)"]
    build["bench build --app restaurant<br/>(esbuild)"] -. "compila a public/dist" .-> bundle_js
    build -. "compila a public/dist" .-> bundle_css
```

- `restaurant_pos.js` solo registra la página y pide los dos bundles con `frappe.require`, igual que el POS de ERPNext.
- Cada parte agrega sus métodos a la clase en la lista `LeafPosParts`; `pos_class.js` arma `LeafRestaurantPOS` con todas.
- Los estilos van en 9 parciales SCSS en `public/css/pos/`, en el mismo orden de cascada del archivo original.
- `restaurant/public/dist` lo genera `bench build` y está en `.gitignore`. **Después de cada cambio del POS, y en cada despliegue, hay que ejecutar `bench build --app restaurant`**; si no, el navegador sigue con la versión anterior o no encuentra el bundle.
- Las pruebas que leen el código del POS usan `restaurant/tests/ui/pos_source.cjs`, que sigue el orden del bundle.

La decisión completa, con las alternativas, está en la [decisión 006](decisiones/006-pos-en-partes-con-bundle-de-esbuild.md).

Frappe exige que los DocTypes vivan en `restaurant/restaurant/doctype/`, así que la separación aplica al código Python de negocio y a las pantallas. Cada paso se protegió con la suite de pruebas automáticas (468 pruebas de Python, solo las 11 fallas conocidas de CAI) y con las 25 pruebas de navegador.
