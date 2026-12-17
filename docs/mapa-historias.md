# Mapa de historias de usuario — Módulo Restaurante Leaf ERP

**Empresa:** Grintsys

**Proyecto:** Módulo Restaurante para Leaf ERP

**Institución:** CEUTEC

**Asignatura:** Proyecto de Graduación Fase 1

**Actividad académica:** Módulo 2 — Del cliente al backlog

## 1. Objetivo

Definir y organizar las historias de usuario del módulo Restaurante, identificar las actividades principales de los distintos usuarios, priorizar las funcionalidades y delimitar un producto mínimo viable (MVP).

Este documento es un artefacto de análisis y planificación. En la semana 2 las historias eran propuestas; su estado actual está en la sección 10.

## 2. Contexto del proyecto

Grintsys desarrolla Leaf ERP, una solución empresarial basada en Frappe y ERPNext. El proyecto propone ampliar Leaf mediante un módulo especializado para restaurantes, reutilizando componentes existentes para productos, categorías, precios, clientes y otras operaciones administrativas.

El módulo contempla áreas, mesas, atención de clientes, cuentas, pedidos, comandas, cocina, inventario y reportes.

## 3. Usuarios y actores

- **Administrador:** configura sucursales, áreas, mesas, menús y permisos.
- **Mesero:** atiende mesas, abre cuentas y registra pedidos.
- **Cajero:** gestiona ventas, pagos y cierre de cuentas.
- **Cocina:** recibe y actualiza el estado de los pedidos.
- **Gerente:** supervisa la operación y consulta reportes.
- **Cliente:** recibe el servicio y los comprobantes correspondientes.

## 4. Mapa de actividades

| Actividad | Historias | Resultado esperado |
|---|---|---|
| Configurar restaurante | HU-01, HU-02 | Acceso al módulo y registro de áreas |
| Preparar catálogo | HU-03, HU-04 | Menú organizado con productos y precios |
| Organizar atención | HU-05, HU-06 | Mesas disponibles y personal asignado |
| Tomar pedidos | HU-07, HU-08 | Cuenta abierta y productos registrados |
| Coordinar cocina | HU-09, HU-10 | Comandas y seguimiento de preparación |
| Cobrar | HU-11, HU-12 | Cuenta cerrada y comprobante generado |
| Controlar inventario | HU-13 | Consumo de insumos según receta |
| Supervisar operación | HU-14 | Información y reportes |

## 5. Historias y criterios de aceptación

### HU-01 — Acceder al módulo Restaurante

**Como** administrador, **quiero** acceder al módulo Restaurante desde el menú principal de Leaf **para** encontrar sus funciones en un solo espacio.

**Criterios:**

1. **Dado** un usuario con un rol del restaurante, **cuando** entra al sistema, **entonces** ve el acceso **Restaurante** en el menú.
2. **Dado** el usuario está en Restaurante, **cuando** abre una función, **entonces** llega a una pantalla que trabaja con datos reales.
3. **Dado** una persona sin un rol del restaurante, **cuando** intenta abrir el punto de venta, **entonces** el servidor le niega el acceso.

**Prioridad:** Alta. **MVP:** Sí.

### HU-02 — Configurar ubicaciones

**Como** administrador, **quiero** registrar áreas como salón y terraza **para** organizar la distribución física del restaurante.

**Criterios:**

1. **Dado** un administrador en Áreas, **cuando** guarda un área con nombre, sucursal y capacidad, **entonces** el área queda registrada y aparece en el listado.
2. **Dado** el formulario no tiene nombre o sucursal, **cuando** pulsa Guardar, **entonces** el sistema no guarda y dice qué dato falta.
3. **Dado** un gerente asignado a una sucursal, **cuando** consulta las áreas, **entonces** solo ve las de su sucursal.

**Prioridad:** Alta. **MVP:** Sí.

### HU-03 — Administrar categorías y subcategorías

**Como** administrador, **quiero** organizar los platos en categorías y subcategorías **para** facilitar la navegación del menú.

**Criterios:**

1. **Dado** grupos de producto registrados en ERPNext, **cuando** abro la caja, **entonces** veo esas categorías para navegar el menú.
2. **Dado** un Perfil de POS limitado a ciertos grupos, **cuando** el cajero abre esa caja, **entonces** solo ve los productos de esos grupos.
3. **Dado** una categoría nueva, **cuando** la guardo, **entonces** queda en el catálogo nativo, sin una copia en el restaurante.

**Prioridad:** Alta. **MVP:** Sí.

### HU-04 — Administrar productos y precios

**Como** administrador, **quiero** registrar y consultar productos y precios **para** mantener actualizado el menú.

**Criterios:**

1. **Dado** un producto visible en el punto de venta con precio, **cuando** abro la caja, **entonces** aparece con el precio de la lista de esa caja.
2. **Dado** un producto con ISV de 15 %, 18 % o exento, **cuando** lo agrego a una cuenta, **entonces** el servidor calcula el impuesto que le corresponde.
3. **Dado** el navegador envía un precio alterado sin permiso, **cuando** se guarda la cuenta, **entonces** el servidor usa el precio real.

**Prioridad:** Alta. **MVP:** Sí.

### HU-05 — Configurar mesas

**Como** administrador, **quiero** registrar mesas asociadas a una ubicación **para** controlar su disponibilidad.

**Criterios:**

1. **Dado** un área registrada, **cuando** agrego una mesa con su número, **entonces** aparece en el mapa de esa área.
2. **Dado** una mesa con una cuenta abierta, **cuando** miro el mapa, **entonces** la mesa se muestra ocupada.
3. **Dado** una mesa inactiva, **cuando** intento abrir una cuenta en ella, **entonces** el sistema lo rechaza con un mensaje claro.

**Prioridad:** Alta. **MVP:** Sí.

### HU-06 — Gestionar meseros

**Como** administrador, **quiero** identificar los meseros **para** organizar la atención.

**Criterios:**

1. **Dado** un empleado activo con cargo Mesero, **cuando** abro la lista de Meseros, **entonces** aparece con su sucursal.
2. **Dado** un empleado que no es mesero o está inactivo, **cuando** se asigna como responsable de una cuenta, **entonces** el servidor lo rechaza.
3. **Dado** un mesero de otra sucursal, **cuando** se intenta asignar a la cuenta, **entonces** el servidor lo rechaza.

**Prioridad:** Media. **MVP:** Según validación.

### HU-07 — Abrir una cuenta

**Como** mesero, **quiero** abrir una cuenta para una mesa o cliente **para** registrar su consumo.

**Criterios:**

1. **Dado** una mesa disponible, **cuando** el mesero abre una cuenta, **entonces** la cuenta recibe un número y queda En curso.
2. **Dado** una atención sin mesa, **cuando** abre una cuenta para llevar, **entonces** se guarda con esa modalidad.
3. **Dado** un cajero de facturación directa, **cuando** intenta asignar una mesa, **entonces** el servidor se lo impide.

**Prioridad:** Alta. **MVP:** Sí.

### HU-08 — Agregar productos a una cuenta

**Como** mesero, **quiero** agregar platos y observaciones **para** registrar correctamente los pedidos.

**Criterios:**

1. **Dado** una cuenta en curso, **cuando** agrego un platillo con cantidad y nota, **entonces** el total se actualiza y la nota queda guardada.
2. **Dado** una cantidad de cero o negativa, **cuando** guardo la cuenta, **entonces** el sistema la rechaza.
3. **Dado** una cuenta ya facturada, **cuando** intento agregar un producto, **entonces** el servidor no permite modificarla.

**Prioridad:** Alta. **MVP:** Sí.

### HU-09 — Generar comandas

**Como** mesero, **quiero** enviar pedidos a cocina **para** iniciar su preparación.

**Criterios:**

1. **Dado** una cuenta con platillos pendientes, **cuando** pulso Enviar, **entonces** cada platillo llega a la estación que le corresponde.
2. **Dado** platillos que ya se enviaron, **cuando** vuelvo a enviar la cuenta, **entonces** solo salen los nuevos.
3. **Dado** un platillo enviado a cocina, **cuando** un mesero intenta eliminarlo, **entonces** se exige la autorización de un supervisor.

**Prioridad:** Alta. **MVP:** Posterior al flujo básico.

### HU-10 — Gestionar cocina KDS

**Como** personal de cocina, **quiero** visualizar pedidos pendientes y actualizar sus estados **para** coordinar la preparación.

**Criterios:**

1. **Dado** una comanda recibida, **cuando** cocina la avanza de etapa, **entonces** el cambio queda guardado y se ve en la pantalla.
2. **Dado** una pantalla de una sucursal, **cuando** llegan pedidos de otra, **entonces** no aparecen en ella.
3. **Dado** un usuario sin permiso sobre la cuenta, **cuando** intenta cambiar su preparación, **entonces** el servidor lo rechaza.

**Prioridad:** Media. **MVP:** No.

### HU-11 — Consultar precuenta

**Como** cajero o mesero, **quiero** consultar una precuenta **para** verificar los consumos antes del cobro.

**Criterios:**

1. **Dado** una cuenta con productos, **cuando** pido la precuenta, **entonces** veo productos, cantidades, impuesto y total.
2. **Dado** una precuenta impresa, **cuando** el cliente la recibe, **entonces** indica que no es una factura.
3. **Dado** un mesero, **cuando** consulta la precuenta, **entonces** puede verla, pero no cobrar.

**Prioridad:** Alta. **MVP:** Según alcance de cobro.

### HU-12 — Cerrar cuenta y registrar pago

**Como** cajero, **quiero** finalizar el consumo **para** completar la venta.

**Criterios:**

1. **Dado** un turno abierto y una cuenta con productos, **cuando** el cajero cobra el total, **entonces** se emite la factura nativa y la mesa queda libre.
2. **Dado** un pago menor que el total, **cuando** intenta validar, **entonces** el sistema lo rechaza.
3. **Dado** una cuenta ya facturada, **cuando** alguien intenta facturarla otra vez, **entonces** el servidor lo impide e indica la factura existente.

**Prioridad:** Alta. **MVP:** Sí, sujeto a integración validada.

### HU-13 — Controlar recetas e inventario

**Como** administrador, **quiero** asociar ingredientes a los platos **para** controlar el consumo de insumos.

**Criterios:**

1. **Dado** un platillo con receta activa, **cuando** se factura, **entonces** los insumos salen del inventario según la receta.
2. **Dado** una factura con insumos descontados, **cuando** se anula, **entonces** los insumos regresan al inventario.
3. **Dado** existencias insuficientes de un insumo controlado, **cuando** se intenta facturar, **entonces** el sistema avisa antes de emitir la factura.

**Prioridad:** Media. **MVP:** No.

### HU-14 — Consultar reportes

**Como** gerente, **quiero** consultar reportes de operación **para** evaluar ventas y desempeño.

**Criterios:**

1. **Dado** ventas registradas, **cuando** el gerente elige un rango de fechas, **entonces** el reporte muestra solo ese período.
2. **Dado** un reporte con resultados, **cuando** lo exporta, **entonces** descarga los mismos datos que ve.
3. **Dado** un mesero, **cuando** intenta abrir los reportes gerenciales, **entonces** el servidor le niega el acceso.

**Prioridad:** Media. **MVP:** No.

> **Nota del 17/12/2026.** En la semana 2 escribí estos criterios como listas. Los reescribí en formato Dado / Cuando / Entonces con el comportamiento que hoy tiene el sistema. La versión original está en el historial de Git.

## 6. Priorización por valor y riesgo

Se priorizan primero las historias que permiten validar la configuración y el flujo de atención, considerando tanto su valor como la incertidumbre técnica.

| Historia | Valor | Riesgo | Decisión |
|---|---|---|---|
| HU-01 Acceso al módulo | Alto | Bajo | Temprana |
| HU-02 Ubicaciones | Alto | Medio | Temprana |
| HU-03 y HU-04 Catálogo | Alto | Bajo | Reutilizar |
| HU-05 Mesas | Alto | Medio | Temprana |
| HU-07 y HU-08 Cuenta y pedido | Alto | Alto | Validar en MVP |
| HU-09 Comandas | Alto | Alto | Validar después del flujo inicial |
| HU-10 Cocina KDS | Medio | Alto | Iteración posterior |
| HU-12 Cobro | Alto | Alto | Validar integración |
| HU-13 Inventario | Alto | Alto | Iteración posterior |
| HU-14 Reportes | Medio | Medio | Iteración posterior |

## 7. MVP propuesto para la semana 5

El MVP busca validar un flujo mínimo y verificable:

1. Acceder al Workspace Restaurante.
2. Configurar ubicaciones y mesas.
3. Consultar el catálogo reutilizado de Leaf.
4. Abrir una cuenta.
5. Agregar productos y guardar un pedido.
6. Consultar el estado de la cuenta.
7. Completar el cierre o documentar la integración pendiente, según la viabilidad técnica validada.

El MVP debe guardar información real y comprobarse de extremo a extremo. Su disponibilidad en línea queda sujeta al despliegue y las pruebas.

### 7.1 Recorrido por rol y dos cortes

Así se lee el mapa de izquierda a derecha, según quién participa. El segundo corte lo agregué el 17/12/2026, con lo que construí después del MVP.

| Rol | Corte 1 · MVP (semana 5) | Corte 2 · Producto completo (semanas 6 a 10) |
| :--- | :--- | :--- |
| **Administrador** | HU-01 acceso, HU-02 áreas, HU-03 y HU-04 catálogo, HU-05 mesas | HU-13 recetas e inventario, configuración por caja en el Perfil de POS |
| **Mesero** | HU-07 abrir cuenta, HU-08 agregar productos | HU-06 meseros por sucursal, HU-09 comandas por estación, traslado y división de cuentas |
| **Cocina** | — | HU-10 pantalla de cocina con etapas y tiempos |
| **Cajero** | HU-12 cobro y factura | HU-11 precuenta, arqueo, cierre, formatos de factura y pantalla del cliente |
| **Gerente** | — | HU-14 reportes, tablero, bitácora de auditoría y alertas |

## 8. Definición de Hecho

La versión vigente, con pruebas y pipeline, está en el [README](../README.md#definición-de-hecho). Esta es la que escribí en la semana 2.

Una historia puede marcarse como terminada únicamente cuando:

- Cumple sus criterios de aceptación.
- Ha sido probada con datos persistentes.
- Respeta los permisos y validaciones.
- Está documentada.
- Su código está registrado en GitHub.
- Se ha verificado en el entorno de entrega requerido.
- No se presentan enlaces o pantallas provisionales como funcionalidades terminadas.

## 9. GitHub Backlog

Cada historia puede registrarse como un Issue identificado con HU-XX, su rol, acción, beneficio, criterios de aceptación, prioridad y etiqueta MVP cuando aplique. Desde el 17/12/2026, los issues del flujo básico (corte 1) llevan la etiqueta `mvp`.

Tablero recomendado: **Backlog → En curso → Hecho**.

La creación efectiva de Issues y etiquetas debe comprobarse directamente en GitHub.

## 10. Estado académico y técnico

**Semana 1:** inducción, sin programación.

**Semana 2:** observación de tres reuniones, análisis y preparación del entorno local. Este mapa es un artefacto de planificación.

**Semana 3:** inicio de programación; Workspace Restaurante, accesos reutilizados y DocType de Ubicaciones.

**Al 17/12/2026:** las 14 historias están construidas. Las pruebas que las cubren se listan en [`pruebas.md`](pruebas.md) y en la [bitácora de la semana 9](bitacora/semana-9.md).
