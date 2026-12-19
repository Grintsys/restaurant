# LEAF Restaurante: documento técnico completo

**Qué es:** la explicación completa del módulo Restaurante de LEAF ERP v14: cómo está compuesto, cómo está construido y cómo funciona.
**Autor:** Juan Manuel Padilla · Ingeniería en Informática, CEUTEC · Práctica profesional en Grintsys
**Fecha:** 18 de diciembre de 2026 · **Base revisada:** rama `docs/manual-por-rol`, commit `eeb7f40`, más los cambios locales aún sin commit
**Repositorio:** `https://github.com/SOLFAHSA/restaurant` · **App en línea:** `https://demo.grintsys.com/restaurant-welcome`

## Cómo leer este documento

| Si quieres… | Lee |
| :--- | :--- |
| Entender el producto en cinco minutos | Secciones 1 y 2 |
| Saber cómo está construido | Secciones 3 a 6 |
| Saber cómo funciona cada proceso | Sección 7 |
| Explicar el dinero, los impuestos y el inventario | Sección 8 |
| Explicar seguridad, pruebas y operación | Secciones 9 a 11 |
| Relacionarlo con los 10 módulos del curso | Sección 12 |
| Preparar la defensa | Secciones 13 a 15 |

Cada dato importante lleva su nivel de evidencia: **VERIFIED** (lo comprobé en el código o ejecutándolo), **ANALYZED** (lo leí, sin ejecutarlo) y **PENDIENTE** (todavía falta).

---

## 1. Resumen

LEAF Restaurante es una aplicación que coordina **salón, cocina, caja y gerencia** de un restaurante dentro de LEAF ERP. El mesero toma el pedido en una tableta, la cocina lo recibe en su pantalla, el cajero cobra y emite la factura, y el gerente ve los resultados.

La idea que sostiene todo el diseño es una sola:

> **El módulo organiza la operación del restaurante; ERPNext ejecuta lo contable.** La factura, los impuestos, la contabilidad y el inventario no se programaron de nuevo: se usan los de ERPNext.

### El módulo en cifras

| Elemento | Cantidad | Evidencia |
| :--- | :---: | :--- |
| Entidades propias (DocTypes) | 23: 14 principales y 9 tablas hijas | VERIFIED |
| Tablas en la base de datos | 22 (una entidad guarda solo configuración y no crea tabla) | VERIFIED |
| Relaciones entre entidades (campos Link) | 51 | VERIFIED |
| Campos agregados a documentos de ERPNext | 62, de ellos 44 en el Perfil de POS | VERIFIED |
| Pantallas propias | 7 | VERIFIED |
| Métodos del servidor | 61; solo 1 es público | VERIFIED |
| Reportes propios | 11 | VERIFIED |
| Formatos de impresión | 11 | VERIFIED |
| Roles del restaurante | 4, más el administrador | VERIFIED |
| Pruebas de servidor escritas | 575 | VERIFIED |
| Commits | 414, en 29 días distintos | VERIFIED |

---

## 2. El negocio: problema, usuarios y propuesta

### 2.1 El problema

Grintsys ofrece LEAF ERP a empresas, pero no tenía un módulo para restaurantes. Un restaurante que usa un sistema de escritorio planteó estas necesidades:

| Necesidad del cliente | Cómo la resuelve el módulo |
| :--- | :--- |
| El cierre de caja no muestra cuánto sobra o falta por cajero | **Arqueo de caja** por denominación, tarjetas y transferencias, con faltante o sobrante |
| Vender un platillo no rebaja los ingredientes | **Recetas** que descuentan el inventario al facturar |
| El dueño casi no está en el local | Sistema web: **tablero, reportes** y **avisos por Telegram** desde el teléfono |
| Los meseros quieren tomar el pedido en la mesa | **Punto de venta en tableta**, adaptado también a teléfono |
| Hay varias áreas que controlar | **Áreas, mapa de mesas** y sucursales |
| Los reportes son simples | **11 reportes** con filtros y descarga |

### 2.2 De dónde salió cada función

1. **Del cliente:** arqueo, recetas, tabletas, áreas, control por mesero y reportes.
2. **Ideas propias aportadas al proyecto:** un punto de venta dedicado a restaurante, las modalidades de servicio, la pantalla de cocina además de la comanda impresa, el mapa de mesas numeradas, el arqueo como herramienta del cajero y el diseño de los reportes.
3. **Buenas prácticas de ingeniería del curso:** pruebas, revisión automática, seguridad, bitácora, aplicación instalable, monitoreo y accesibilidad.

### 2.3 Quién lo usa

| Persona | Qué hace en el sistema |
| :--- | :--- |
| **Mesero** | Abre la mesa, toma el pedido, lo envía a cocina e imprime la precuenta |
| **Cocina** | Ve los pedidos en orden de llegada y marca su avance |
| **Cajero** | Abre su turno, cobra, factura, hace el arqueo y cierra |
| **Cajero de mostrador** | Cobra ventas directas, sin mesas |
| **Gerente o supervisor** | Administra el negocio: productos, precios, cajas, meseros y contabilidad; autoriza cancelaciones y descuentos y consulta reportes. No borra cajas ni configura el correo |
| **Dueño o administrador** | Crea usuarios, roles y sucursales |
| **Cliente del restaurante** | No entra al sistema; ve su cuenta en la pantalla del cliente y recibe su factura |

---

## 3. La base: Frappe, ERPNext, LEAF y Grintsys

### 3.1 Qué es cada cosa

| Nombre | Qué es | Comparación sencilla |
| :--- | :--- | :--- |
| **Frappe Framework** | La plataforma: usuarios, permisos, base de datos, formularios y servidor web | Los cimientos, el agua y la electricidad de un edificio |
| **ERPNext** | El sistema empresarial construido sobre Frappe: ventas, compras, contabilidad e inventario | Los departamentos ya terminados |
| **LEAF ERP** | La versión de Grintsys de ERPNext v14, adaptada a Honduras (ISV, SAR, exonerados) | El mismo edificio, con las normas del país |
| **POS Awesome** | Punto de venta que Grintsys ya usa; aporta la apertura y el cierre de turno | La caja registradora |
| **Restaurant** | Este módulo, una aplicación independiente | Un local nuevo en el edificio, conectado a sus servicios |
| **Grintsys** | La empresa que desarrolla LEAF ERP y donde se hizo la práctica | Los dueños y arquitectos del edificio |

Versiones instaladas en desarrollo (VERIFIED): Frappe 14.96.21, ERPNext 14.74.4, POS Awesome 6.3.0 y Python 3.11.18.

### 3.2 Conceptos que hay que dominar

| Concepto | Significado |
| :--- | :--- |
| **DocType** | Define un tipo de documento: sus campos, sus permisos y su tabla. `Restaurant Order` es un DocType; la orden ORD-00405 es un documento. |
| **Tabla hija** | Las filas dentro de un documento. Los platillos de una orden son filas de `Restaurant Order Item`. |
| **Campo Link** | La relación entre documentos. Frappe comprueba que el documento enlazado exista. |
| **Controlador** | El archivo `.py` de un DocType. Su método `validate` corre siempre antes de guardar. |
| **`docstatus`** | El estado legal de un documento: 0 borrador, 1 enviado, 2 cancelado. Una factura enviada no se edita: se cancela. |
| **Hook** | Un punto donde la aplicación se conecta a ERPNext sin modificarlo. Todos están en `restaurant/hooks.py`. |
| **`@frappe.whitelist`** | Marca una función del servidor que la pantalla puede llamar. Es la API. |
| **Fixture** | Configuración guardada en Git que se instala sola, como los campos agregados. |
| **Parche (patch)** | Un cambio de datos que corre una sola vez al actualizar. |
| **Bench** | La herramienta de terminal que instala, actualiza y prueba las aplicaciones. |

### 3.3 Reglas de arquitectura de Grintsys

Antes de programar, cada función se ubica en el nivel más bajo posible:

| Nivel | Qué significa | Riesgo al actualizar | Uso en el módulo |
| :---: | :--- | :--- | :--- |
| 1 | Usar lo que ERPNext ya trae | Ninguno | Factura, impuestos, inventario, clientes, productos |
| 2 | Configurar sin programar | Muy bajo | 62 campos agregados y los formatos de impresión |
| 3 | Programar en una aplicación propia | Controlado | Órdenes, cocina, mesas, arqueo y pantallas |
| 4 | Reemplazar un método del núcleo | Alto | No se usa |
| 5 | Modificar el núcleo | Extremo | No se usa |

La pregunta obligatoria antes de cada cambio es: **¿ERPNext ya tiene un camino para esto?** Se llama *Native Path Check*.

Otras reglas que el módulo respeta:

- Ningún cálculo crítico queda solo en la pantalla: el servidor lo repite.
- No se escribe directamente en los libros contables ni de inventario.
- Todo lo que se registra se puede revertir.
- El código va en inglés y los textos para el usuario en español.

### 3.4 Qué se reutiliza y qué es propio

| Necesidad | Documento nativo que se usa | Qué agrega el módulo |
| :--- | :--- | :--- |
| Platillos y bebidas | `Item`, `Item Group`, `Item Price` | Color, visibilidad en el POS, opciones |
| Receta | `Product Bundle` | Editor sencillo y validaciones |
| Cliente | `Customer` | Nada; solo se elige o se crea |
| Mesero | `Employee` con el cargo Mesero | PIN cifrado |
| Factura | `Sales Invoice` | Número de orden, mesa, modalidad y mesero |
| Impuestos | `Item Tax Template`, `Sales Taxes and Charges Template` | Nada; solo los consulta |
| Turno de caja | `POS Opening Shift`, `POS Closing Shift` | Arqueo e impresión |
| Entrada y salida de efectivo | `Retiro de efectivo` (POS Awesome) | Ventana en el POS |
| Configuración de cada caja | `POS Profile` | 44 campos del restaurante |
| Sucursal | `Branch` | Reglas de aislamiento |
| Cuenta de la mesa | No existe en ERPNext | **`Restaurant Order`** |
| Mesas y áreas | No existe un equivalente con plano | **`Restaurant Area`, `Restaurant Table`** |
| Pantalla de cocina | No existe | **Pantalla, etapas y tickets de preparación** |
| Conteo por billetes | No existe | **`Restaurant Cash Count`** |

---

## 4. Arquitectura

### 4.1 Vista general

```mermaid
flowchart LR
  M([Mesero]) --> S
  K([Cocina]) --> S
  C([Cajero]) --> S
  G([Gerente]) --> S
  S["LEAF ERP · Restaurante"] --> I[["Impresoras"]]
  S --> W[["WhatsApp y correo"]]
  S --> T[["Telegram"]]
```

### 4.2 Las piezas que se ejecutan

```mermaid
flowchart TB
  N["Navegador<br/>POS · Cocina · Mesas · Reportes"]
  N -- "HTTPS · API" --> F["Servidor web<br/>Python + Frappe"]
  N <-- "tiempo real" --> X["Socket.IO<br/>Node.js"]
  F --> D[("MariaDB<br/>datos")]
  F --> R[("Redis<br/>caché y colas")]
  R --> X
  Q["Tareas programadas"] --> D
  Q --> R
```

| Pieza | Para qué sirve | Qué pasa si falla |
| :--- | :--- | :--- |
| **Navegador** | Muestra las pantallas y recoge los datos. No decide reglas. | Se usa otro dispositivo |
| **Servidor web** | Valida, calcula y guarda | Aparece la pantalla sin conexión |
| **Socket.IO** | Avisa a cocina al instante | La cocina consulta sola cada 15 segundos |
| **MariaDB** | Guarda todo | El punto de salud responde 503 |
| **Redis** | Caché, colas y mensajes | Se detienen los avisos y las tareas |
| **Tareas programadas** | Reintentos de Telegram y resumen de errores, cada hora | Los avisos esperan |

### 4.3 Las tres capas

```mermaid
flowchart LR
  P["Presentación<br/>pos_*.js, KDS, mapa"] -- "frappe.call" --> N["Negocio<br/>orders, checkout,<br/>cash, kitchen"]
  N -- "ORM de Frappe" --> D["Datos<br/>DocTypes + ERPNext"]
```

1. **Presentación:** pantallas en JavaScript.
2. **Negocio:** reglas en Python, separadas por área.
3. **Datos:** DocTypes propios y documentos de ERPNext.

La regla es que la dependencia va en un solo sentido. **Ejemplo:** la pantalla puede mostrar un total, pero al guardar el servidor vuelve a leer el precio del catálogo y recalcula.

### 4.4 Cómo se conecta con ERPNext sin modificarlo

Estas conexiones están en `restaurant/hooks.py`:

| Cuándo ocurre | Qué hace el módulo |
| :--- | :--- |
| Se valida una factura | Revisa que haya existencias y que el almacén sea el de la caja |
| Se cancela una factura | Reabre la orden y recalcula sus totales |
| Se envía un cierre o un arqueo | Avisa por Telegram si hay descuadre |
| Se guarda un producto o una receta | Valida la receta y las opciones |
| Se guarda un Perfil de POS | Valida sucursal, imágenes, cuenta de propina y quién puede cambiarlo |
| Se guarda una orden | Avisa a las pantallas de cocina |
| Cada hora | Reintenta avisos de Telegram y envía el resumen de errores |

### 4.5 Decisiones registradas

| N.º | Decisión | Por qué | Costo aceptado |
| :---: | :--- | :--- | :--- |
| 001 | El impuesto sale de las plantillas de ERPNext | Antes se asumía 15 % sin avisar | Un producto sin plantilla no se puede vender |
| 002 | La factura es la fuente de verdad de los totales | Orden y factura mostraban montos distintos con descuento | La precuenta no refleja un descuento dado al cobrar |
| 003 | Lo elegido en un combo va en la factura a precio 0 | Así ERPNext descuenta y devuelve el inventario | El ticket muestra líneas en L 0.00 (*requiere validación tributaria local*) |
| 004 | Una falla de la bitácora no detiene la venta | La caja no puede quedar bloqueada en hora pico | Se revisa en el registro de errores |
| 005 | Una autorización de supervisor **sí** exige su registro | Es la única prueba de quién autorizó | Si no se registra, la operación no se guarda |
| 006 | La pantalla del POS se dividió en partes | Era un archivo de 6 903 líneas | Hay que compilar en cada publicación |
| 007 | Cada caja se configura en su Perfil de POS | Había dos lugares de configuración | Cada caja se configura por separado |
| 008 | Telegram tiene su propia pantalla | El token debe guardarse cifrado | Una pantalla más que administrar |

El texto completo de cada una está en [`docs/decisiones/`](decisiones/).

---

## 5. Cómo está construido: el código

### 5.1 Carpetas

```text
restaurant/
├── hooks.py          Conexiones con ERPNext
├── pos.py            Arranque del punto de venta
├── pos_context.py    Usuario, empresa, sucursal y turno
├── pos_auth.py       Roles, PIN de supervisor y bitácora
├── orders/           Órdenes: validar, guardar, dividir, transferir, cancelar
├── kitchen/          Pantalla de cocina, etapas y tiempos
├── tables/           Áreas, mesas y mapa
├── cash/             Turno, movimientos, arqueo y cierre
├── checkout/         Cobro, factura, descuentos, inventario y formatos
├── catalog/          Menú, precios, impuestos y recetas
├── pos_settings/     Configuración de caja y comandas
├── reports/          Tablero y embudo
├── integrations/     Telegram y correo
├── setup.py          Roles y permisos al instalar
├── patches/          Cambios de datos de una sola vez
├── www/              Páginas públicas, manual y presentación
├── restaurant/       DocTypes, pantallas, reportes y formatos
├── public/           Estilos, imágenes y JavaScript compartido
└── tests/            Pruebas automáticas
```

### 5.2 Los archivos que conviene saber explicar

| Archivo | Función principal | Qué hace |
| :--- | :--- | :--- |
| `orders/service.py` | `save_pos_order` | Guarda una cuenta: permisos, encabezado y productos |
| `orders/validation.py` | `validate_order` | Normaliza, pone precios y calcula totales e ISV |
| `orders/service.py` | `send_order_to_kitchen` | Envía solo lo pendiente a cada estación |
| `checkout/invoice.py` | `pay_and_invoice_order` | Cobra y crea la factura de ERPNext |
| `checkout/stock.py` | `validate_restaurant_invoice_stock` | Bloquea la existencia y evita vender de más |
| `kitchen/kds.py` | `toggle_item` | Marca un platillo y avanza la etapa |
| `cash/cash_count.py` | `save_and_submit_cash_count` | Guarda el arqueo y calcula la diferencia |
| `cash/shift.py` | `close_pos_shift` | Cierra el turno con el documento de POS Awesome |
| `pos_auth.py` | `verify_supervisor_authorization` | Comprueba el PIN y lo registra |
| `pos_context.py` | `_check_order_company` | Impide tocar cuentas de otra empresa o sucursal |

### 5.3 Las pantallas

| Pantalla | Dirección | Para quién |
| :--- | :--- | :--- |
| Punto de venta | `/app/restaurant-pos` | Mesero, cajero y gerente |
| Cocina KDS | `/app/restaurant-kds` | Cocina, mesero, cajero y gerente |
| Mapa de mesas | `/app/restaurant-table-map` | Gerente (la diseña) |
| Áreas | `/app/restaurant-location` | Gerente |
| Comandas | `/app/restaurant-commands` | Gerente y cajero |
| Dashboard | `/app/restaurant-dashboard` | Gerente y administrador |
| Reportes | `/app/restaurant-reports` | Gerente, contabilidad e inventario |

La pantalla del POS tiene 10 partes: núcleo, vistas, eventos, ventanas de la orden, pago, cocina, operaciones, menú, caja y la que las une. `bench build` las compila en un solo archivo.

### 5.4 Páginas públicas

`/restaurant-welcome` (bienvenida), `/privacidad`, `/offline` (sin conexión), la página 404 y `/verificacion.txt` (token del curso). `/manual` muestra a cada usuario el capítulo de su rol; `/presentacion` es la presentación del producto. Estas dos últimas **todavía no están en la demo** (responden 404 el 18/12/2026).

---

## 6. Los datos

### 6.1 Relaciones principales

```mermaid
erDiagram
  BRANCH ||--o{ AREA : tiene
  AREA ||--o{ TABLE : contiene
  TABLE ||--o{ ORDER : atiende
  EMPLOYEE ||--o{ ORDER : "mesero"
  CUSTOMER ||--o{ ORDER : pide
  ORDER ||--|{ ORDER_ITEM : incluye
  ITEM ||--o{ ORDER_ITEM : "es"
  ORDER ||--o{ PREPARATION_TICKET : genera
  ORDER ||--o| SALES_INVOICE : "se factura en"
  OPENING_SHIFT ||--o{ SALES_INVOICE : agrupa
  OPENING_SHIFT ||--o{ CASH_COUNT : "se arquea en"
  ORDER ||--o{ AUDIT_LOG : registra
```

### 6.2 Las 23 entidades

**Salón**

| Entidad | Qué guarda |
| :--- | :--- |
| `Restaurant Area` | Terraza, salón, barra; sucursal, capacidad, color y plano |
| `Restaurant Table` | Número, asientos, forma y estado de cada mesa |

**Órdenes**

| Entidad | Qué guarda |
| :--- | :--- |
| `Restaurant Order` | La cuenta: cliente, mesa, mesero, totales, estado y factura |
| `Restaurant Order Item` *(hija)* | Cada platillo: cantidad, precio, opciones, nota, estado en cocina y cancelación |
| `Restaurant Order Preset` | Las modalidades: comer en el local, para llevar y entrega |

**Menú**

| Entidad | Qué guarda |
| :--- | :--- |
| `Restaurant Option Group` | Grupo de opciones de un platillo, con mínimo y máximo |
| `Restaurant Dish Option` *(hija)* | Cada opción y su efecto: solo indicación, sustituir, agregar o incluir en combo |

**Cocina**

| Entidad | Qué guarda |
| :--- | :--- |
| `Restaurant Command` y `Restaurant Command Group` *(hija)* | Estaciones de comanda, su impresora y sus categorías |
| `Restaurant Preparation Display`, `…Display Stage` *(hija)*, `…Preparation POS` *(hija)* | Cada pantalla de cocina, sus etapas y sus cajas |
| `Restaurant Preparation Stage` | Las etapas, su color y su tiempo de alerta |
| `Restaurant Preparation Ticket` | El avance de una orden en una pantalla |
| `Restaurant Preparation Measurement` | Los tiempos de cada tanda, para el reporte |

**Caja**

| Entidad | Qué guarda |
| :--- | :--- |
| `Restaurant Cash Count` | El arqueo: esperado, contado y diferencia |
| `…Denomination`, `…Method`, `…Movement`, `…Payment Detail` *(4 hijas)* | Billetes, métodos de pago, movimientos y detalle de tarjetas |
| `Restaurant Cash Denomination` | Catálogo de billetes y monedas de Honduras |

**Control**

| Entidad | Qué guarda |
| :--- | :--- |
| `Restaurant Audit Log` | Quién hizo qué, quién lo autorizó, cuándo y por qué |
| `Restaurant Telegram Settings` | Token cifrado y chat de los avisos |

### 6.3 Reglas que protegen los datos

- La cuenta facturada queda congelada: no se puede modificar.
- Lo enviado a cocina no se puede quitar ni reducir sin supervisor.
- La cantidad debe ser mayor que cero y el descuento estar entre 0 y 100 %.
- El arqueo guardado es un documento enviado: se corrige con otro arqueo.
- Una mesa y una caja de sucursales distintas no pueden mezclarse en una cuenta.
- Frappe valida los campos Link al guardar. MariaDB no tiene llaves foráneas físicas para ellos; es el diseño de Frappe.

### 6.4 Estados de una cuenta

```mermaid
stateDiagram-v2
  [*] --> EnCurso: abrir cuenta
  EnCurso --> Facturada: cobrar
  EnCurso --> Cancelada: supervisor autoriza
  Facturada --> EnCurso: se anula la factura
  Cancelada --> [*]
```

---

## 7. Cómo funciona: los procesos

### 7.1 El recorrido completo

```mermaid
sequenceDiagram
  actor M as Mesero
  participant P as Punto de venta
  participant S as Servidor
  participant K as Cocina
  actor C as Cajero
  M->>P: Elige mesa y platillos
  P->>S: Guardar cuenta
  S-->>P: Precios, ISV y total
  M->>P: Enviar a cocina
  P->>S: Solo lo pendiente
  S-->>K: Aviso en tiempo real
  K->>S: Platillos listos
  S-->>P: Estado actualizado
  M->>P: Imprimir precuenta
  C->>P: Abrir cuenta y cobrar
  P->>S: Pagos recibidos
  S->>S: Crear y enviar Sales Invoice
  S-->>P: Factura para imprimir
```

### 7.2 Tomar un pedido

1. El mesero toca una mesa del mapa.
2. Toca los platillos. Si tienen opciones, la pantalla las muestra con su mínimo y máximo.
3. La pantalla envía la cuenta a `save_pos_order`.
4. El servidor comprueba, en este orden: sesión, empresa, dueño de la cuenta, permisos, mesa y sucursal.
5. `validate_order` lee el precio del catálogo y el impuesto de cada producto, y calcula los totales.

**Protecciones:** el precio que envía el navegador no se usa si hay precio de catálogo, salvo que la caja permita cambiarlo y el usuario pueda facturar. Un mesero no puede aplicar descuentos.

### 7.3 Enviar a cocina

Al tocar **Enviar**, el servidor toma solo las líneas **Pendientes** y las reparte por estación según su categoría. Por ejemplo, las bebidas van a la barra y las carnes a la parrilla.

Cada estación recibe el pedido de una de estas formas:

- **Solo pantalla** de cocina.
- **Impresora de la computadora.**
- **Impresora de red**, por su dirección IP. Si falla, se imprime en la computadora y el pedido no se pierde.

### 7.4 La pantalla de cocina (KDS)

1. Guardar o enviar una orden publica el aviso `restaurant_kds_update`.
2. Las pantallas abiertas reciben el aviso y vuelven a pedir las órdenes. El aviso no lleva datos del cliente.
3. El cocinero marca cada platillo. Al completar todos, la tarjeta pasa a la siguiente etapa.
4. Si no hay tiempo real, la pantalla consulta cada 15 segundos.

### 7.5 Dividir, transferir y cancelar

| Operación | Qué hace | Protección |
| :--- | :--- | :--- |
| **Dividir** | Pasa platillos a otra cuenta | Todo se guarda junto o no se guarda nada |
| **Transferir** | Cambia de mesa o une cuentas | Rechaza el cambio si otra persona modificó la cuenta antes |
| **Cancelar platillo** | Anula la línea y la conserva como evidencia | PIN de supervisor y motivo |
| **Cancelar cuenta** | Cierra la cuenta y libera la mesa | PIN de supervisor y motivo |

### 7.6 Cobrar y facturar

`pay_and_invoice_order` hace estos pasos dentro de una sola transacción:

1. Bloquea la cuenta para que nadie más la cobre.
2. Comprueba el permiso y que no esté facturada ni cancelada.
3. Busca la caja, el turno y la serie fiscal.
4. Valida la cuenta y recalcula los totales.
5. Arma las líneas, los combos, la propina y los pagos.
6. Aplica las plantillas de impuesto de ERPNext.
7. Revisa los descuentos y, si superan el límite, pide autorización.
8. Comprueba que el pago cubre el total.
9. Envía la factura.
10. Marca la cuenta como Facturada y libera la mesa.

Lo que garantiza:

- **Bloquear la cuenta** evita que dos cajeros la cobren a la vez.
- **Solo el efectivo da vuelto.** Una tarjeta no puede cobrar más que el saldo.
- Si cualquier paso falla, Frappe revierte todo: no queda una factura a medias.

Después se puede imprimir, enviar por correo o compartir por WhatsApp. Hay 4 formatos de factura; el cuarto lleva un código QR que abre la factura en línea con una clave de acceso.

### 7.7 La caja

```mermaid
flowchart LR
  A["Apertura<br/>fondo inicial"] --> B["Ventas"]
  B --> C["Entradas y salidas<br/>de efectivo"]
  C --> D["Arqueo parcial<br/>contar y cuadrar"]
  D --> E["Cierre del turno"]
  E --> F["Ticket y aviso<br/>si hay descuadre"]
```

**Efectivo esperado** = fondo inicial + ventas en efectivo + entradas − salidas.
**Diferencia** = contado − esperado. Positiva es **sobrante**; negativa, **faltante**.

*Ejemplo:* fondo L 1,000 + ventas L 2,000 + entradas L 100 − salidas L 300 = **L 2,800 esperados**. Si se cuentan L 2,750, hay un **faltante de L 50**.

| | Arqueo parcial | Arqueo de cierre |
| :--- | :--- | :--- |
| Guarda el conteo | Sí | Sí |
| Cierra el turno | No | **Sí** |
| Uso | Revisar durante el día y antes de cerrar | Terminar el turno en un paso |

Una caja puede trabajar a ciegas: el cajero solo sabe si cuadró o no, sin ver los montos del sistema.

### 7.8 Configurar el restaurante

Orden recomendado para un restaurante nuevo:

1. Empresa, sucursales y plantillas de impuesto en ERPNext.
2. Productos, categorías y precios, cada uno con su impuesto.
3. Recetas y opciones de los platillos.
4. Áreas, mesas y mapa.
5. Estaciones de comanda y pantallas de cocina.
6. Perfil de POS de cada caja: sucursal, serie fiscal, almacén, métodos de pago y formatos.
7. Meseros con su PIN y usuarios con su rol.

### 7.9 Consultar resultados

**Tablero:** la métrica clave es **cuentas completadas y facturadas sin error**. El embudo muestra cuatro pasos: cuentas abiertas → enviadas a cocina → preparadas → cobradas.

**Los 11 reportes:** ventas por día, hora, producto, producto detallado, modalidad, mesero y cajero, y método de pago; descuentos, anulaciones y devoluciones; cuadre de caja por turno; consumo de insumos; y tiempos de cocina. Los de ventas parten de la factura de ERPNext, no de la orden.

---

## 8. Contabilidad, impuestos e inventario

### 8.1 Qué registra una venta

*Ejemplo:* un platillo de **L 115.00** con ISV incluido del 15 %, pagado en efectivo.

| Cuenta | Debe | Haber |
| :--- | ---: | ---: |
| Caja | 115.00 | |
| Ventas | | 100.00 |
| ISV por pagar | | 15.00 |
| **Total** | **115.00** | **115.00** |

El módulo no escribe estas líneas. Crea una **Sales Invoice** y, al enviarla, ERPNext genera los asientos (`GL Entry`). La propina voluntaria va a su propia cuenta: no es una venta.

### 8.2 El ISV

| Tratamiento | Tasa |
| :--- | :---: |
| Comidas y productos gravados | 15 % |
| Bebidas alcohólicas | 18 % |
| Exento | 0 % |

El módulo pregunta a ERPNext qué plantilla corresponde: primero la del producto y luego la de su categoría. **Si no hay plantilla, la cuenta no se guarda** y el mensaje nombra el producto. Los precios pueden incluir el ISV o no, según la caja.

La clasificación de cada producto *requiere validación tributaria local*.

### 8.3 Facturación del SAR

La numeración autorizada, el rango y la fecha límite son de ERPNext de Grintsys. El módulo solo usa la serie del Perfil de POS y muestra esos datos en el ticket. También acepta clientes con RTN y ventas exoneradas con sus documentos.

### 8.4 Inventario y recetas

1. El gerente activa la receta de un platillo y define sus ingredientes. Puede escribirlos en otra unidad, como onzas; el sistema los convierte.
2. La receta se guarda como **Product Bundle** de ERPNext.
3. Al facturar, ERPNext descompone el platillo y descuenta cada ingrediente del almacén de la caja.
4. Al anular la factura, ERPNext los devuelve.

Si no hay existencia suficiente, la venta se detiene e indica qué falta. El inventario se descuenta **al facturar**, no al enviar a cocina.

### 8.5 Qué pasa al anular una factura

ERPNext revierte los asientos y el inventario. Después, el módulo reabre la cuenta, limpia el enlace con la factura, recalcula los totales y actualiza la mesa.

---

## 9. Seguridad

### 9.1 Roles

| Acción | Mesero | Cajero | Cajero de mostrador | Gerente | Administrador |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Abrir cuentas y enviar a cocina | Sí | Sí | Solo venta directa | Sí | Sí |
| Cobrar y facturar | **No** | Sí | Sí | Sí | Sí |
| Arqueo y cierre | **No** | Sí | Sí | Sí | Sí |
| Cancelar lo enviado a cocina | Con PIN | Con PIN | Con PIN | Sí | Sí |
| Crear y editar clientes | No | Sí | Sí | Sí | Sí |
| Configurar mesas, menú y cocina | No | No | No | Sí | Sí |
| Ver tablero y reportes de gerencia | No | No | No | Sí | Sí |
| Crear usuarios y roles | No | No | No | No | Sí |

En la base se llaman `Restaurant User`, `Restaurant Cashier`, `Restaurant Direct Cashier`, `Restaurant Manager` y `System Manager`. La cocina usa el mismo rol que el mesero. Detalle en [`permisos.md`](permisos.md).

### 9.2 Tres preguntas en cada operación

1. **¿Quién es?** Frappe comprueba la sesión.
2. **¿Puede hacerlo?** El servidor revisa el rol. Por ejemplo, `user_can_invoice()` antes de cobrar.
3. **¿Es suyo?** `_check_order_company` comprueba la empresa y la sucursal.

Ocultar un botón es comodidad, no seguridad. Si un mesero llama directamente al método de cobro, el servidor lo rechaza.

### 9.3 El PIN del supervisor

- Se guarda cifrado y nunca vuelve a la pantalla.
- Después de **5 intentos fallidos** se bloquea **5 minutos**.
- Los rechazos también se registran, aunque la operación se revierta.
- Sin registro en la bitácora no hay autorización.

### 9.4 Las cinco amenazas del curso

| Amenaza | Protección en el módulo | Estado |
| :--- | :--- | :--- |
| Acceso roto | Rol y sucursal revisados en el servidor; 1 solo método público | VERIFIED |
| Inyección | SQL con parámetros y avisos del POS escapados | VERIFIED; parte de las plantillas, ANALYZED |
| Datos expuestos | Sin secretos en Git; imágenes revisadas por su contenido real | VERIFIED |
| Configuración insegura | 4 cabeceras de seguridad en la demo | Falta la cabecera CSP, que se configura en el servidor |
| Componentes vulnerables | Dependabot activo | VERIFIED |

La revisión completa está en [`seguridad.md`](seguridad.md).

---

## 10. Calidad

### 10.1 Pruebas

| Tipo | Qué comprueba | Herramienta |
| :--- | :--- | :--- |
| **Unitaria** | Una regla de pantalla | Node |
| **Integración** | El proceso con base de datos, factura e inventario | FrappeTestCase |
| **Extremo a extremo** | La app en un navegador, como un usuario | Playwright |

La mayoría son de integración, porque casi todas las reglas dependen de documentos de ERPNext.

**Última corrida completa en local (19/12/2026):** 575 pruebas; 560 aprobadas, 9 fallas y 6 errores. Las 15 que no pasaron son de numeración fiscal y ticket del SAR (`test_fiscal_numbering` y `test_sar_ticket`), el área que Grintsys está reorganizando. Ninguna es nueva.

Comando para repetirla, siempre en el sitio de pruebas:

```bash
bench --site test_restaurant run-tests --app restaurant --skip-before-tests --skip-test-records
```

`--skip-before-tests` es obligatorio: sin esa opción, ERPNext borra los precios de venta del sitio.

### 10.2 Revisión automática (CI)

Cada *pull request* pasa por cuatro revisiones en GitHub Actions: **estilo y sintaxis**, **secretos**, **pruebas del módulo** y **pruebas de navegador**.

El pipeline usa una versión fija de ERPNext de Grintsys (PR #145), porque la parte fiscal se está reorganizando en la plataforma. Antes de actualizar ERPNext en un sitio hay que comprobar la compatibilidad.

### 10.3 Ciclo de trabajo

Issue → rama corta → commits pequeños → *pull request* → autorrevisión → pruebas en verde → mezcla → verificación.

---

## 11. Operación

| Tema | Cómo funciona | Estado |
| :--- | :--- | :--- |
| **Salud** | `/api/method/restaurant.api.health` consulta la base y responde 200 o 503 | VERIFIED en la demo el 18/12/2026: `{"ok": true}` |
| **Errores** | Quedan en `Error Log`; cada hora se resumen por correo | Falta activar el correo en producción |
| **Telegram** | Avisa los descuadres; espera 5 segundos y reintenta hasta 3 veces | Conexión probada en local; falta en producción |
| **Respaldo** | `bench backup --with-files` | Restauración probada el 13/12/2026 en local; falta la copia externa automática |
| **Aplicación instalable** | Manifest, íconos y *service worker* | Falta la prueba final en un teléfono real |
| **Sin conexión** | Muestra una pantalla de aviso. **No permite vender sin internet.** | VERIFIED en el código |

El *service worker* solo guarda los archivos de la pantalla sin conexión. Nunca guarda facturas, clientes ni respuestas del servidor.

### Publicar una versión

Siempre con respaldo previo y desde la carpeta del Bench:

```bash
bench --site <sitio> backup --with-files
```

```bash
bench --site <sitio> migrate
```

```bash
bench build --app restaurant
```

```bash
bench --site <sitio> clear-cache
```

El primer comando guarda una copia; el segundo aplica los cambios a la base; el tercero compila las pantallas; el cuarto limpia la memoria temporal. Después se reinicia el servidor.

---

## 12. Los 10 módulos del curso aplicados

| Módulo | Qué enseña | Cómo se aplicó | Evidencia |
| :--- | :--- | :--- | :--- |
| **1 · De la idea al primer despliegue** | Definir el problema antes del código | Comparación de tres propuestas, visión, Lean Canvas e hipótesis | [`vision.md`](vision.md) |
| **2 · Del cliente al backlog** | Historias con criterios verificables | Mapa de historias, plan y backlog | [`mapa-historias.md`](mapa-historias.md), [`plan.md`](plan.md) |
| **3 · Datos que sostienen el negocio** | Entidades, relaciones y reglas | 23 DocTypes, parches y datos semilla | [`modelo-datos.md`](modelo-datos.md), [`db-export.json`](db-export.json) |
| **4 · Usuarios, cuentas y roles** | Autenticación, permisos y propiedad del dato | Login de Frappe, 4 roles propios y aislamiento por sucursal | [`permisos.md`](permisos.md) |
| **5 · El MVP en manos de usuarios** | Observar, medir y decidir | Sesiones con 2 participantes; de ahí salieron el arqueo y el PIN | [`pruebas-usuarios.md`](pruebas-usuarios.md) |
| **6 · Arquitectura y oficio diario** | Capas, decisiones y *pull requests* | Código por áreas y 8 decisiones registradas | [`arquitectura.md`](arquitectura.md) |
| **7 · Calidad comprobable** | Probar donde más duele fallar | Pruebas de dinero, permisos y flujos; CI | [`pruebas.md`](pruebas.md) |
| **8 · Seguridad y confianza** | Pensar como atacante | Revisión de 5 amenazas, privacidad y bitácora | [`seguridad.md`](seguridad.md) |
| **9 · Listo para el mercado** | Experiencia, rendimiento y operación | App instalable, accesibilidad, salud, embudo y Telegram | [`operacion.md`](operacion.md) |
| **10 · Lanzamiento** | Producto completo, documentado y defendido | Manual por rol, presentación y este documento | [`manual.md`](manual.md) |

### El piso de «app completa»

| N.º | Requisito | En el módulo | Estado |
| :---: | :--- | :--- | :--- |
| 1 | 20+ tablas relacionadas | 22 tablas propias | Cumple |
| 2 | 3+ roles | 4 roles propios y el administrador | Cumple en código; faltan las cuentas de demostración |
| 3 | 6+ flujos completos | Servicio de mesa, cocina, cobro, cierre, configuración y reportes | Con pruebas; falta recorrerlos en la demo actualizada |
| 4 | Panel, reportes y exportación | Tablero, embudo y 11 reportes | Cumple |
| 5 | Búsqueda, filtros y paginación | Órdenes, productos, áreas y clientes | Cumple |
| 6 | Carga segura de archivos | Se valida el contenido real de la imagen | **Parcial:** las imágenes no son privadas ni su enlace vence |
| 7 | Notificaciones | Telegram y correo | Programadas; falta activarlas en producción |
| 8 | Bitácora no editable | `Restaurant Audit Log` | Cumple |
| 9 | Integración externa con manejo de fallas | Telegram con reintentos | Cumple en local |
| 10 | Aplicación instalable | Manifest, íconos y pantalla sin conexión | Falta la prueba en teléfono real |

---

## 13. Estado real y límites

### Lo que falta para la entrega

- Guardar en Git los cambios actuales (manual, presentación, permisos y este documento).
- Publicar la última versión en la demo.
- `docs/bitacora/semana-10.md` y el release `semana-10`.
- Tres cuentas de demostración y el recorrido de los flujos en producción.
- Los capítulos pendientes del manual: cocina, cajero de mostrador y administrador.

### Límites que conviene decir con honestidad

- **Usuarios:** participaron 2 personas y el curso pide de 3 a 5. Solo una era dueña de restaurante.
- **Sin cifra del problema:** no hay todavía un dato medido de tiempo o dinero perdido.
- **Vender sin internet:** no se puede. Cobrar y facturar necesitan el servidor.
- **Autopedido del cliente:** existe la configuración, pero no la pantalla para el comensal.
- **Precuenta y descuento:** el descuento global se aplica al cobrar, así que la precuenta no lo muestra.
- **Rendimiento:** la primera carga es pesada, porque descarga toda la plataforma.

### Próximos pasos

1. Probar en un restaurante real durante un turno completo.
2. Copias de seguridad externas y automáticas.
3. Pantalla de autopedido para el comensal.
4. Cortesías de la casa con rebaja de inventario.

---

## 14. Preguntas de la terna y cómo responder

**¿Por qué una aplicación dentro de ERPNext y no un sistema aparte?**
Un sistema aparte obligaría a duplicar productos, clientes, impuestos y contabilidad. Con una aplicación propia uso lo que ya funciona y puedo actualizar ERPNext sin perder mis cambios.

**¿Qué hizo usted y qué ya existía?**
Ya existían la factura, los impuestos, el inventario y el turno de caja. El módulo agrega las cuentas de mesa, el mapa, la cocina, las recetas fáciles de configurar, el arqueo, las pantallas, los reportes y la unión de todo en un solo proceso.

**¿Dónde se verifica que un mesero no puede cobrar?**
En el servidor: `checkout/invoice.py`, función `_lock_order_for_billing`, que llama a `user_can_invoice()`. Lo protege la prueba `e2e/tests/permiso-mesero.spec.js` y las pruebas de permisos del servidor.

**¿Qué pasa si dos cajeros cobran la misma cuenta?**
El primero bloquea la cuenta en la base. El segundo espera y el servidor lo rechaza, porque la cuenta ya está facturada o cambió desde que la abrió. No se emiten dos facturas.

**¿Qué pasa si se cae la base de datos?**
El punto de salud responde 503, un monitor puede avisar y se restaura el respaldo. La restauración se probó el 13/12/2026 en un sitio local.

**¿Cómo se asegura de que el inventario cuadre?**
No lo muevo yo: lo mueve la factura de ERPNext al enviarse y lo devuelve al anularse, dentro de la misma transacción.

**¿Qué hizo la inteligencia artificial?**
Ayudó a escribir código, pruebas y documentos. Cada cambio pasó por revisión, pruebas y *pull request*. La respuesta debe completarse con ejemplos propios: qué se pidió, qué se cambió y qué se rechazó.

**¿Por qué no se puede vender sin internet?**
La numeración fiscal y el inventario deben ser únicos. Dos cajas sin conexión podrían repetir un número o vender la misma existencia.

---

## 15. Glosario

| Palabra | Significado |
| :--- | :--- |
| **API** | Las funciones del servidor que puede llamar la pantalla |
| **Arqueo** | Conteo del dinero para compararlo con el sistema |
| **CAI** | Código de Autorización de Impresión del SAR |
| **CI** | Revisión automática de cada cambio |
| **Comanda** | El pedido que recibe la cocina o la barra |
| **Commit** | Un cambio guardado en la historia de Git |
| **GL Entry** | Una línea del libro contable |
| **ISV** | Impuesto Sobre Ventas |
| **KDS** | Pantalla de cocina (*Kitchen Display System*) |
| **POS** | Punto de venta |
| **Precuenta** | Detalle del consumo antes de pagar; no es una factura |
| **Product Bundle** | Producto de ERPNext formado por otros; aquí es la receta |
| **Pull request** | Propuesta de cambio que se revisa antes de mezclarla |
| **PWA** | Página web que se instala como aplicación |
| **RTN** | Registro Tributario Nacional |
| **SAR** | Servicio de Administración de Rentas de Honduras |
| **Stock Ledger Entry** | Un movimiento del inventario |
| **Transacción** | Grupo de cambios que se guardan todos o ninguno |
| **Turno** | Período entre la apertura y el cierre de una caja |

## Documentos relacionados

[README](../README.md) · [Arquitectura](arquitectura.md) · [Modelo de datos](modelo-datos.md) · [Permisos](permisos.md) · [Seguridad](seguridad.md) · [Pruebas](pruebas.md) · [Operación](operacion.md) · [Manual por rol](manual.md) · [Decisiones](decisiones/)
