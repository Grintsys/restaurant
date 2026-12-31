# Manual de usuario por rol — LEAF Restaurante

Este manual explica, paso a paso, cómo usa el sistema cada persona del restaurante. Está escrito para quien atiende, cocina, cobra o administra, no para programadores. Está redactado para el equipo operativo y administrativo de LEAF ERP.

**Dirección del sistema:** la URL asignada a tu negocio en LEAF ERP (por ejemplo, https://demo.grintsys.com)
**Desarrollado por:** Juan Manuel Padilla, para Grintsys (LEAF ERP)

## Contenido

1. [Para todos: entrar, instalar la app y salir](#1-para-todos-entrar-instalar-la-app-y-salir)
2. [Perfil rol mesero](#2-perfil-rol-mesero)
3. [Perfil rol cocina](#3-perfil-rol-cocina)
4. [Perfil rol cajero](#4-perfil-rol-cajero)
5. [Perfil rol cajero de mostrador](#5-perfil-rol-cajero-de-mostrador)
6. [Perfil rol gerente o supervisor](#6-perfil-rol-gerente-o-supervisor)
7. [Perfil rol dueño o administrador](#7-perfil-rol-dueño-o-administrador)
8. [Preguntas frecuentes](#8-preguntas-frecuentes)

### ¿Qué puede hacer cada rol?

| Persona | Puede | No puede |
| :--- | :--- | :--- |
| **Mesero** | Ver el mapa de mesas, abrir cuentas, tomar pedidos, enviarlos a cocina, seguirlos en el monitor de cocina, pedir la precuenta, dividir o pasar cuentas | Cobrar, facturar, aplicar descuentos, cambiar la configuración ni cancelar sin el PIN de un supervisor |
| **Cocina** | Ver los pedidos en el monitor de cocina y avanzarlos de etapa | Cobrar ni cambiar pedidos |
| **Cajero** | Todo lo del punto de venta, más abrir y cerrar su turno, cobrar, facturar, registrar entradas y salidas de efectivo, hacer el arqueo y crear clientes | Configurar el sistema; cancelar una cuenta sin autorización de un supervisor |
| **Cajero de mostrador** | Todo lo del cajero, vendiendo directo sin mesa | Abrir cuentas de mesa |
| **Gerente o supervisor** | Configurar áreas, mesas, cocina, comandas y cajas de su sucursal; mantener productos, precios, clientes y métodos de pago; autorizar cancelaciones; ver reportes y el dashboard | Crear usuarios, borrar cajas, configurar el correo del sistema ni ver otras sucursales |
| **Dueño o administrador** | Todo, incluidas las cuentas de usuario, las cajas, las sucursales y el correo del sistema | — |

Cada persona solo ve la información de **su empresa y su sucursal**. Si algo no aparece, lo más probable es que tu usuario no tenga ese permiso: pídeselo al administrador.

---

## 1. Para todos: entrar, instalar la app y salir

### Entrar al sistema

1. Abre la dirección web de tu sistema LEAF ERP (por ejemplo, https://demo.grintsys.com) en el navegador del teléfono, la tablet o la computadora.
2. Pulsa **Iniciar sesión**.
3. Escribe el correo y la contraseña que te dio el administrador y pulsa **Iniciar sesión**.

![Pantalla de inicio de sesión](../restaurant/public/images/manual/mesero/01-iniciar-sesion.webp)

4. Para abrir el punto de venta, entra en **Restaurante → Punto de venta**.

Si olvidaste tu contraseña, en la pantalla de inicio pulsa **¿Olvidaste tu contraseña?** y sigue el enlace que llega a tu correo. El enlace sirve una sola vez y vence en poco tiempo.

### Abrir este manual desde el sistema

**Para qué sirve:** tener a mano la guía de tu rol mientras trabajas. Al entrar con tu usuario, el manual muestra solo el capítulo de tu perfil: el mesero ve lo del mesero, el cajero lo del cajero.

**Paso a paso:** hay dos caminos.

1. En el escritorio **Restaurante**, toca la tarjeta **Manual de usuario**.

![Tarjeta Manual de usuario en el escritorio](../restaurant/public/images/manual/general/g01-manual-escritorio.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Manual de usuario** | Abre este manual con la información de tu rol. |

2. O, en el punto de venta, toca el menú **☰** y luego **Manual de usuario**.

![Opción Manual de usuario en el menú del punto de venta](../restaurant/public/images/manual/general/g02-manual-punto-de-venta.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Menú ☰** | Abre las opciones generales del punto de venta. |
| 2 | **Manual de usuario** | Abre este manual. |

**Resultado:** en el navegador, el manual se abre en **otra pestaña**. Si instalaste la app, se abre **dentro de la app**: desde el escritorio, en la misma ventana; desde el punto de venta, en una ventana aparte, para que la cuenta que estás atendiendo siga abierta con sus platillos sin enviar. Para volver al sistema, toca **Ir al sistema** o cierra la ventana del manual.

A la izquierda está el **Contenido**. Toca el título de un capítulo para desplegar sus temas y toca un tema para ir directo a él, o escribe en **Buscar en el contenido**. Toca cualquier captura para verla en grande.

### Instalar la app en el teléfono o la tablet

**Para qué sirve:** abrir LEAF Restaurante desde un ícono en la pantalla de inicio, a pantalla completa y sin la barra del navegador. No se descarga de ninguna tienda.

**Paso a paso:**

1. En el punto de venta, toca el menú **☰** (arriba a la derecha).
2. Toca **Instalar aplicación**.

![Opción Instalar aplicación en el menú del punto de venta](../restaurant/public/images/manual/general/g03-instalar-app.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Menú ☰** | Abre las opciones generales del punto de venta. |
| 2 | **Instalar aplicación** | Pide al navegador que instale LEAF Restaurante. |

3. Acepta el mensaje del navegador. Si el navegador no lo muestra, el sistema te indica cómo hacerlo a mano:

![Mensaje con los pasos para instalar a mano](../restaurant/public/images/manual/general/g04-instalar-mensaje.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Instalar aplicación** | Explica dónde está la opción de instalar en Chrome, Edge o Safari. |

- **Android, Windows o Mac (Chrome o Edge):** abre el menú del navegador (los tres puntos) y elige **Instalar LEAF Restaurante** o **Agregar a la pantalla principal**.
- **iPhone o iPad:** abre la página en **Safari**, toca **Compartir** y luego **Agregar a pantalla de inicio**.

**Resultado:** el ícono de la hoja verde aparece en la pantalla de inicio. Al abrirlo, el sistema ocupa toda la pantalla.

> **Nota:** si ya está instalada, el sistema te avisa: «LEAF Restaurante ya está instalado en este navegador».

### Sin conexión

**Para qué sirve:** avisarte cuando el equipo perdió internet, en lugar de mostrar una pantalla en blanco.

![Pantalla Sin conexión a internet en el teléfono](../restaurant/public/images/manual/general/g07-sin-conexion.webp)

**Paso a paso:**

1. Revisa que el equipo tenga Wi-Fi o datos móviles.
2. Toca **Reintentar conexión**. Debajo del botón se indica si ya hay red y si el servidor responde.

**Resultado:** al volver la conexión aparece «Conexión restablecida» y el sistema te lleva a la página de inicio de LEAF Restaurante; desde ahí vuelves a entrar al punto de venta.

> **Importante:** pedidos, cocina, cobros y facturación necesitan el servidor. Mientras no haya conexión no se pueden hacer, pero **no se pierde** lo que ya estaba guardado.

### Cambiar al modo oscuro

**Para qué sirve:** oscurecer la pantalla para trabajar de noche o en cocinas con poca luz, sin deslumbrar.

**Paso a paso:**

1. En el punto de venta, toca el menú **☰**.
2. Toca **Cambiar al modo oscuro**.

![Opción Cambiar al modo oscuro en el menú](../restaurant/public/images/manual/general/g05-modo-oscuro-opcion.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Menú ☰** | Abre las opciones generales del punto de venta. |
| 2 | **Cambiar al modo oscuro** | Pasa todo el sistema a colores oscuros. |

**Resultado:** el sistema cambia a colores oscuros y lo recuerda la próxima vez que entres.

![Punto de venta en modo oscuro](../restaurant/public/images/manual/general/g06-modo-oscuro.webp)

Para volver, abre el mismo menú y toca **Cambiar al modo claro**.

### Salir

Pulsa el círculo con tus iniciales (arriba a la derecha) y luego **Log out** (cerrar sesión). Hazlo siempre en equipos compartidos: la sesión también vence sola después de un tiempo sin uso.

![Menú del usuario con la opción Log out](../restaurant/public/images/manual/mesero/23-cerrar-sesion.webp)

---

## 2. Perfil rol mesero

### 2.1 Antes de empezar

**A quién va dirigida.** Al mesero que trabaja con **su propia tablet**. Cada mesero inicia sesión con su usuario en su dispositivo; desde ahí abre las cuentas de sus mesas, toma los pedidos y los envía a cocina. Su usuario está ligado a su ficha de mesero, así que **todo lo que hace queda registrado a su nombre**.

> **Nota:** si el restaurante comparte pocas tablets entre varios meseros, el trabajo cambia: al abrir una cuenta se elige quién atiende y el sistema pide el PIN de ese mesero para abrir sus cuentas.

| El mesero **puede** | El mesero **no puede** |
| :--- | :--- |
| Abrir cuentas en las mesas o sin mesa | Cobrar ni facturar |
| Tomar pedidos, con opciones y notas para cocina | Aplicar descuentos ni cambiar precios |
| Enviar pedidos al monitor de cocina o imprimir comandas | Modificar la ficha de un cliente |
| Seguir la preparación en el monitor de cocina | Cancelar lo que ya se envió a cocina sin el **PIN de un supervisor** |
| Imprimir la precuenta y ajustar la propina | Cambiar la configuración del sistema |
| Dividir, transferir o juntar cuentas | Abrir o cerrar la caja |

#### Cómo leer este manual

Las capturas tienen **números en círculos naranjas**. Cada número marca dónde tocar, y la tabla que va debajo de la imagen explica qué hace ese elemento. Toca cualquier captura para verla en grande.

#### Íconos que vas a encontrar

| Ícono | Nombre | Qué hace |
| :---: | :--- | :--- |
| **☰** | Menú de opciones | Abre las opciones generales del punto de venta. |
| **⋮** | Acciones | Abre todo lo que se puede hacer con la cuenta abierta. |
| **🛍** | Cocina KDS | La bolsa de la barra superior abre el monitor de cocina. |
| **⇧** | Vaciar cuenta | Quita los platillos que todavía no se han enviado. |
| **🖨** | Comandar | Imprime la comanda en la estación de cocina o barra. |
| **✎** | Editar | Junto a «Servicio sugerido / Propina», abre la ventana de la propina. |
| **⌫** | Borrar | Borra el último número escrito o quita el platillo seleccionado. |
| **#** | Buscar mesa | En el mapa, abre una mesa escribiendo su número. |
| **ⓘ** | Información | Muestra el detalle de una orden. |
| **🗑** | Cancelar orden | Cancela una orden. Si ya se envió a cocina, pide el PIN del supervisor. |
| **👥** | Comensales | En el monitor de cocina, cuántas personas hay en la mesa. |
| **🕒** | Tiempo | En el monitor de cocina, minutos que lleva el pedido. |

#### Estados de un platillo

| Estado | Significado |
| :--- | :--- |
| *(sin etiqueta)* | Agregado a la cuenta, todavía no se envía a cocina. Se puede quitar sin autorización. |
| **En preparación** | Cocina ya lo recibió y lo está preparando. |
| **Listo** | Cocina lo terminó; está listo para llevarlo a la mesa. |
| **Entregado** | Ya se llevó a la mesa. |
| **Cancelado** | Se canceló con autorización de un supervisor. |

#### El recorrido completo, del inicio al final

1. **Iniciar sesión** en la tablet y abrir el **Punto de venta** (2.2).
2. En la pestaña **Mesas**, tocar la mesa y **abrir la cuenta** (2.4 y 2.6).
3. En la pestaña **Caja**, **agregar los platillos**, con sus opciones y notas (2.5 y 2.6).
4. **Enviar** el pedido al monitor de cocina o **comandarlo** a la impresora (2.6).
5. **Seguir la preparación** en **Cocina KDS** y llevar los platillos cuando estén listos (2.12).
6. Atender lo que pida la mesa: más platillos, dividir la cuenta, cambiarla de mesa (2.6 y 2.7).
7. Cuando el cliente pide la cuenta, imprimir la **precuenta** y ajustar la **propina** (2.7).
8. Avisar al **cajero**, que cobra y emite la factura. La mesa queda libre (2.14).

---

### 2.2 Iniciar sesión y conocer el escritorio

**Para qué sirve:** entrar al sistema con tu usuario y llegar a tus herramientas de trabajo.

**Paso a paso:**

1. En la tablet, abre el ícono de **LEAF Restaurante** o el navegador en la dirección del sistema.
2. Escribe el **correo** y la **contraseña** que te dio el administrador.
3. Toca **Iniciar sesión**.

![Pantalla de inicio de sesión](../restaurant/public/images/manual/mesero/01-iniciar-sesion.webp)

**Resultado:** aparece el escritorio **Restaurante**. En la barra de la izquierda solo verás **Restaurante**, y en **Operación diaria** las cuatro opciones del mesero.

![Escritorio del mesero con sus cuatro opciones](../restaurant/public/images/manual/mesero/02-escritorio-mesero.webp)

| N.º | Opción | Qué hace | Dónde se explica |
| :---: | :--- | :--- | :--- |
| 1 | **Punto de venta** | Abre la pantalla donde se toman los pedidos. Es la que más vas a usar. | 2.3 a 2.10 |
| 2 | **Cuentas** | Abre la lista de todas las cuentas del restaurante: en curso, facturadas y canceladas. | 2.11 |
| 3 | **Cocina KDS** | Abre el monitor de cocina para seguir tus pedidos. | 2.12 |
| 4 | **Manual de usuario** | Abre este manual, con la información de tu rol. | 2.13 |

---

### 2.3 El punto de venta: la barra superior

**Para qué sirve:** la barra superior está siempre visible. Desde ella cambias de pantalla, buscas platillos y abres las opciones.

**Paso a paso:** en el escritorio, toca **Punto de venta**. La pantalla se abre en la pestaña **Caja**.

![Barra superior del punto de venta](../restaurant/public/images/manual/mesero/pv-01-barra-superior.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Mesas** | Muestra el mapa del salón con las mesas y su estado (2.4). |
| 2 | **Caja** | Muestra la cuenta que estás atendiendo y el menú de platillos (2.5). |
| 3 | **Órdenes** | Muestra la lista de todas las cuentas abiertas (2.8). |
| 4 | **Nombre de la orden** | El nombre o número de la cuenta abierta. Tócalo para cambiarlo, por ejemplo a «Familia López». |
| 5 | **Buscar producto** | Encuentra un platillo escribiendo parte de su nombre. |
| 6 | **Cocina KDS** 🛍 | Abre el monitor de cocina (2.12). |
| 7 | **Tu usuario** | Muestra quién está trabajando en la tablet. Al tocarlo abre el menú de opciones. |
| 8 | **Menú ☰** | Abre las opciones generales del punto de venta (2.10). |

En el centro aparece el nombre del restaurante y la **sucursal** donde estás trabajando.

---

### 2.4 Pestaña Mesas: el mapa del salón

**Para qué sirve:** ver todas las mesas del local, con la misma distribución que tiene el salón, y saber cuáles están libres u ocupadas.

**Paso a paso:** toca la pestaña **Mesas**.

![Mapa de mesas del Salón principal](../restaurant/public/images/manual/mesero/pv-05-mapa-de-mesas.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **+ Nueva orden** | Abre una cuenta **sin mesa**, por ejemplo para llevar o para una entrega. |
| 2 | **Áreas** | Cada pestaña es un área del restaurante (Salón principal, Jardín, Terraza…). Toca un área para ver sus mesas. La pestaña resaltada es el área que estás viendo. |
| 3 | **Ocupación** | Personas sentadas sobre la capacidad del área: **7/48** quiere decir 7 personas de 48 lugares. Se pone en rojo cuando el área está llena. |
| 4 | **#** Buscar mesa | Abre una mesa escribiendo su número, sin buscarla en el mapa. |
| 5 | **Mesa ocupada** | Tiene una cuenta abierta. Muestra el nombre de la mesa, los asientos, **Ocupada** y el total consumido. Tócala para abrir su cuenta. |
| 6 | **Mesa disponible** | Está libre. Muestra el nombre, los asientos y **Disponible**. Tócala para abrir una cuenta nueva. |

Las plantas, divisiones y demás figuras del mapa son decoración: representan el local y no se tocan.

> **Consejo:** si no encuentras una mesa, revisa que estés en el área correcta o usa **#** y escribe su número.

---

### 2.5 Pestaña Caja: el menú y la cuenta

La pestaña **Caja** tiene dos partes: a la **derecha**, el menú de platillos; a la **izquierda**, la cuenta que estás atendiendo.

#### Grupos del menú y platillos

**Para qué sirve:** encontrar rápido lo que pide el cliente.

![Grupos del menú, platillos y cuenta](../restaurant/public/images/manual/mesero/pv-02-menu-y-platillos.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Grupos del menú** | Botones con las categorías: Entradas, Platos fuertes, Bebidas… Toca uno para ver solo sus platillos. Algunos grupos muestran su foto. |
| 2 | **Todos** | Muestra todos los platillos a la vez. |
| 3 | **Platillo** | Cada tarjeta muestra la foto, el nombre y el precio. **Toca la tarjeta para agregar el platillo a la cuenta.** |
| 4 | **Cantidad en la cuenta** | El número negro en la esquina dice cuántas unidades de ese platillo llevas en la cuenta. |
| 5 | **La cuenta** | Cada platillo que tocas aparece aquí, a la izquierda, con su cantidad, su descripción y su precio. |

#### La cuenta

**Para qué sirve:** ver lo que lleva la mesa, el estado de cada platillo y cuánto suma.

![Partes de la cuenta](../restaurant/public/images/manual/mesero/pv-03-la-cuenta.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Encabezado** | El nombre de la cuenta (por ejemplo, **00403** o **Mesa 2**) y el mesero que la atiende. |
| 2 | **+ Nueva** | Sale de esta cuenta sin cambiarla y deja la pantalla lista para una orden nueva. La cuenta sigue abierta en **Órdenes**. |
| 3 | **Línea del platillo** | Cantidad, nombre y precio. Tócala para **seleccionarla**: queda resaltada y los botones Nota, Cant. y ⌫ trabajan sobre ella. |
| 4 | **Estado** | Dónde va el platillo: sin etiqueta (sin enviar), **En preparación**, **Listo** o **Entregado**. |
| 5 | **Opciones** | Debajo del platillo, en cursiva, las opciones elegidas y su costo, por ejemplo **PEPSI GRANDE (+L 80.00)**. También aparecen aquí las notas para cocina. |
| 6 | **Servicio sugerido / Propina ✎** | Muestra la propina de la cuenta. Tócalo para cambiarla (2.7). |
| 7 | **Total** | Lo que pagará el cliente. Arriba se ven el **Subtotal** (sin impuestos) y los **Impuestos**. |

#### Botones de la cuenta y teclado

**Para qué sirve:** trabajar la cuenta: cliente, notas, modalidad, envío a cocina y cantidades.

![Botones de la cuenta y teclado numérico](../restaurant/public/images/manual/mesero/pv-04-botones-y-teclado.webp)

| N.º | Botón | Qué hace |
| :---: | :--- | :--- |
| 1 | **Cliente** | Abre **Elige un cliente** para poner en la cuenta un cliente ya registrado. Cuando hay uno, el botón muestra su nombre. |
| 2 | **Nota** | Agrega una indicación para cocina al platillo seleccionado (2.6). |
| 3 | **Modalidad** | Muestra **Comer en el local**, **Para llevar** o **Entrega**. Tócalo para cambiarla; sale impresa en la comanda. |
| 4 | **Vaciar cuenta** ⇧ | Quita los platillos de la cuenta. Lo que ya se envió a cocina pide el PIN del supervisor. |
| 5 | **Comandar** 🖨 | Imprime la comanda en la estación que elijas. El número entre paréntesis indica cuántos platillos faltan por mandar. |
| 6 | **Acciones ⋮** | Abre las acciones de la cuenta: precuenta, propina, dividir, transferir y más (2.7). |
| 7 | **Cant.** | Modo cantidad (activo en verde). Selecciona un platillo y escribe la cantidad con los números. |
| 8 | **%** | Descuento. **Apagado para el mesero.** |
| 9 | **Precio** | Cambiar el precio. **Apagado para el mesero.** |
| 10 | **+/-** | No se usa al tomar pedidos. |
| 11 | **⌫** | Borra el último número escrito. Si no hay número, quita el platillo seleccionado. |
| 12 | **Asignar mesa** | Pone la cuenta en una mesa del mapa. |
| 13 | **Asignar cuenta** | Abre la ventana con los datos de la cuenta: mesa, nombre, cliente, RTN, referencia e invitados. |

Los números **0 al 9** y la **coma** sirven para escribir cantidades.

> **Importante:** cuando la cuenta tiene platillos sin enviar, en lugar de **Asignar mesa** y **Asignar cuenta** aparece el botón verde **Enviar**, que manda el pedido al monitor de cocina.

---

### 2.6 Atender una mesa paso a paso

Este es el trabajo principal del mesero, en el orden en que se hace.

#### Paso 1. Abrir la cuenta

1. Toca la pestaña **Mesas** y elige el **área**.
2. Toca una mesa **Disponible**. Se abre la ventana **Abrir cuenta u orden**.

![Ventana para abrir la cuenta de la Mesa 2](../restaurant/public/images/manual/mesero/05-abrir-cuenta.webp)

3. Revisa o llena los datos:

| Campo | Qué poner |
| :--- | :--- |
| **Modalidad de servicio** | **Comer en el local**, **Para llevar** o **Entrega**. Sale impresa en la comanda. |
| **Mesa asignada** | Ya viene llena con la mesa que tocaste. |
| **Nombre de la cuenta u orden** | Ya viene con el nombre de la mesa. Puedes cambiarlo. |
| **Mesero que atenderá** | Aparece **tu nombre** y no se puede cambiar. |
| **Cliente** | Normalmente **CONSUMIDOR FINAL**. |
| **RTN del cliente** | Solo si el cliente pide factura con RTN. Queda **solo en esta cuenta**. |
| **Referencia (opcional)** | Algo que ayude a ubicar la cuenta: «Cumpleaños», «terraza norte». |
| **Invitados** | Cuántas personas se sentaron. |

4. Toca **Abrir cuenta u orden**. Con **Cancelar** cierras sin abrir nada.

**Resultado:** el sistema pasa a **Caja** con la cuenta vacía y su nombre arriba. En el mapa, la mesa aparece **Ocupada**.

#### Paso 2. Elegir el cliente o cambiar el RTN (si hace falta)

- **Cliente registrado:** toca **Cliente**, busca por nombre o RTN en **Buscar clientes** y toca el cliente. **Descartar** cierra sin cambiar.

  ![Elegir un cliente para la cuenta](../restaurant/public/images/manual/mesero/26-elegir-cliente.webp)

- **Cambiar el RTN después:** toca **Asignar cuenta**, cambia el **RTN del cliente** y confirma.

> **Importante:** el RTN que escribe el mesero queda solo en esa cuenta y en su factura. El cliente CONSUMIDOR FINAL no cambia y la siguiente cuenta empieza limpia. Si la ficha de un cliente tiene un error, avisa al cajero.

#### Paso 3. Agregar los platillos

1. Toca un **grupo** del menú o escribe en **Buscar producto**.
2. Toca el **platillo**. Se agrega a la cuenta, a la izquierda.
3. Si el platillo tiene **opciones** (término de la carne, bebida del combo, acompañamientos), se abre una ventana: elige las opciones y confirma. Las que tienen costo muestran cuánto suman.
4. Repite con cada platillo.

**Resultado:** cada platillo aparece en la cuenta, sin etiqueta de estado, y el **Total** se actualiza.

#### Paso 4. Ajustar cantidades

1. Toca la línea del platillo.
2. Revisa que **Cant.** esté en verde.
3. Escribe la cantidad con los números. **⌫** borra el último número.

> **Nota:** si un cliente quiere más unidades de un platillo que ya se envió a cocina, tócalo otra vez en el menú: se agrega como una línea nueva.

#### Paso 5. Agregar notas para cocina

1. Toca el platillo en la cuenta.
2. Toca **Nota**.
3. Toca un comentario rápido o escribe el tuyo:
   - **Esperar:** cocina espera tu aviso para prepararlo.
   - **Para servir:** se prepara para servirlo de inmediato.
   - **Urgente:** tiene prioridad.
   - **Sin aderezo**, **Término medio**, **Bien cocido:** indicaciones de preparación.
4. Toca **Aplicar**. **Descartar** sale sin guardar.

![Nota para cocina con comentarios rápidos](../restaurant/public/images/manual/mesero/13-nota-para-cocina.webp)

**Resultado:** la nota aparece debajo del platillo y sale en la comanda y en el monitor de cocina.

#### Paso 6. Enviar el pedido a cocina

Usa la forma que trabaje tu restaurante.

![Cuenta lista para enviar a cocina](../restaurant/public/images/manual/mesero/06-pedido-listo-para-enviar.webp)

**Opción A: monitor de cocina (botón «Enviar»).**

1. Revisa la cuenta.
2. Toca el botón verde **Enviar**. Muestra la estación y cuántos platillos van, por ejemplo **BISTRO 3**.

**Resultado:** cada platillo cambia a **En preparación** y aparece en el monitor de cocina.

**Opción B: comanda impresa (botón «Comandar»).**

1. Toca **Comandar**. Se abre la ventana con las **estaciones de impresión**; cada una dice cuántos platillos tiene pendientes y las que dicen **Sin pendientes** están apagadas.
2. Toca la estación o **Comandar todo** para enviar cada platillo a su estación.
3. Marca **Reimprimir también platillos ya comandados** solo si necesitas una copia de lo que ya se envió.
4. **Cerrar** sale sin imprimir.

![Elegir la estación de impresión al comandar](../restaurant/public/images/manual/mesero/25-comandar-estacion.webp)

**Resultado:** sale la comanda en la estación, con su número, la orden, la mesa o modalidad, tu nombre, la hora y los platillos con sus opciones y notas.

![Comanda impresa para Cocina general](../restaurant/public/images/manual/mesero/24-comanda-impresa.webp)

#### Paso 7. Atender pedidos adicionales

Puedes seguir agregando platillos a la misma cuenta durante toda la visita. Al volver a enviar o comandar, **solo sale lo nuevo**.

---

### 2.7 Acciones de la cuenta (botón ⋮)

**Para qué sirve:** todo lo que se hace con una cuenta abierta además de tomar el pedido.

**Paso a paso:** con la cuenta abierta en **Caja**, toca **⋮**.

![Ventana de Acciones](../restaurant/public/images/manual/mesero/pv-09-acciones.webp)

| N.º | Acción | Qué hace |
| :---: | :--- | :--- |
| 1 | **Nota para el cliente** | Texto que sale impreso en la **factura**, por ejemplo un agradecimiento. |
| 2 | **Precuenta** | Muestra e imprime el detalle de consumo antes de pagar. |
| 3 | **Invitado** | Cambia el número de personas de la mesa. El círculo muestra el número actual. |
| 4 | **Dividir** | Separa platillos en otra cuenta cuando cada cliente paga lo suyo. |
| 5 | **Transferir / Fusionar** | Pasa la cuenta completa a otra mesa o la junta con otra cuenta. |
| 6 | **Transferir comida** | Pasa solo algunos platillos a otra cuenta que ya existe. |
| 7 | **Definir nombre de la orden** | Cambia el número de la orden por un nombre fácil de reconocer. |
| 8 | **Información** | Datos del platillo seleccionado: inventario, precios e impuestos. |
| 9 | **Cancelar orden** | Cancela la cuenta completa. Si ya tiene platillos en cocina, pide el PIN del supervisor (2.9). |

La **×** de arriba cierra la ventana sin hacer nada.

#### Precuenta

1. Toca **Precuenta**. Aparece la vista previa con el número de precuenta, la orden, la mesa, tu nombre, los platillos, los impuestos y el **TOTAL CONSUMO**.
2. Toca **Imprimir precuenta** para entregarla al cliente.
3. Si el cliente quiere dejar propina, toca **Ajustar propina**.

![Precuenta de la Mesa 2](../restaurant/public/images/manual/mesero/16-precuenta.webp)

> **Importante:** la precuenta **no es la factura**. La factura la emite el cajero al cobrar.

#### Propina (servicio sugerido)

1. Desde la precuenta toca **Ajustar propina**, o toca **Servicio sugerido / Propina ✎** en la cuenta.
2. Elige **Sin propina**, **10 %**, **12 %** o **15 %** del subtotal, o escribe un monto en **O monto fijo de propina (L)**.
3. Toca **Aplicar propina**. **Cancelar** sale sin cambiar.

![Servicio sugerido o propina](../restaurant/public/images/manual/mesero/17-propina.webp)

**Resultado:** la propina aparece en la cuenta y se suma al total.

#### Dividir

1. Toca **Dividir**. A la izquierda aparecen los platillos de la cuenta.
2. Toca los platillos que se van a separar. A la derecha se ve cuánto suman y cuánto **queda en la cuenta original**.
3. Escribe el **Nombre de la nueva cuenta**, por ejemplo el nombre de la persona.
4. Toca **Dividir orden** para crear la cuenta nueva, o **Transferir** para pasar esos platillos a una cuenta que ya existe.
5. **Volver** regresa sin dividir.

![Dividir la cuenta](../restaurant/public/images/manual/mesero/18-dividir-cuenta.webp)

**Resultado:** aparece una cuenta nueva con el nombre de la mesa y «(Cuenta 2)». El cajero cobra cada cuenta por separado.

#### Transferir / Fusionar

1. Toca **Transferir / Fusionar**.
2. Elige el destino:
   - **Mesas activas:** pasa la cuenta a otra mesa, por ejemplo si los clientes se cambian de lugar.
   - **Cuentas activas:** junta esta cuenta con otra que ya está abierta.
   - **+ Nueva cuenta / orden:** la pasa a una cuenta nueva.
3. Usa **Buscar destino** si hay muchas opciones.
4. Toca el destino. Abajo se lee **Destino:** con lo que elegiste.
5. Toca **Transferir** o **Fusionar con cuenta**. **Volver** sale sin cambiar.

![Transferir la cuenta a otra mesa](../restaurant/public/images/manual/mesero/19-transferir-fusionar.webp)

![Fusionar con otra cuenta activa](../restaurant/public/images/manual/mesero/21-fusionar-con-cuenta.webp)

#### Definir nombre de la orden

1. Toca **Definir nombre de la orden**.
2. Escribe el nombre, por ejemplo «Familia López».
3. Toca **Aplicar**. **Descartar** sale sin cambiar.

![Definir el nombre de la orden](../restaurant/public/images/manual/mesero/27-nombre-de-la-orden.webp)

#### Información

1. Toca el platillo en la cuenta.
2. Toca **⋮ → Información**.

Muestra cómo se descuenta del **inventario**, sus **finanzas** (precio sin impuestos, impuesto y precio con impuestos) y los totales de la **orden**.

![Información del platillo seleccionado](../restaurant/public/images/manual/mesero/20-informacion-del-platillo.webp)

---

### 2.8 Pestaña Órdenes

**Para qué sirve:** ver todas las cuentas abiertas de la sucursal y retomar cualquiera.

**Paso a paso:** toca la pestaña **Órdenes**.

![Lista de órdenes](../restaurant/public/images/manual/mesero/pv-06-ordenes.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Buscar órdenes** | Encuentra una orden por su número, nombre o mesa. |
| 2 | **Estado** | Filtra por estado. **Activo** muestra las cuentas abiertas. |
| 3 | **Modalidad** | Muestra solo **Comer en el local**, **Para llevar** o **Entrega**. |
| 4 | **Páginas** | Avanza o regresa cuando hay muchas órdenes. Al lado se lee cuántas hay, por ejemplo **1-8 / 8**. |
| 5 | **Fila de la orden** | Fecha y hora, nombre y número (ORD-…), modalidad, mesa, total y estado. Tócala para ver su vista previa. |
| 6 | **ⓘ** | Abre la información de la orden: estado, quién la atiende, hora y comensales. |
| 7 | **🗑** | Cancela la orden. Si tiene platillos en cocina, pide el PIN del supervisor. |

![Detalle de la orden](../restaurant/public/images/manual/mesero/10-detalle-de-la-orden.webp)

#### Vista previa y retomar una orden

Al tocar una fila, a la derecha aparece su vista previa.

![Vista previa de una orden](../restaurant/public/images/manual/mesero/pv-07-vista-previa-orden.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Orden seleccionada** | Queda resaltada en verde. |
| 2 | **Vista previa** | Platillos, cliente, subtotal, impuestos, propina y total de la orden. |
| 3 | **Ver Precuenta** | Abre la precuenta para imprimirla. |
| 4 | **Cargar orden** | Abre la orden en **Caja** para seguir trabajando en ella. |

---

### 2.9 Cancelar con autorización del supervisor

**Para qué sirve:** evitar que se borre un pedido o un platillo sin control. Lo que ya se envió a cocina solo se cancela con el permiso de un supervisor, y queda registrado quién lo autorizó y por qué.

**Cuándo aparece:**

- Al **cancelar la orden completa** (🗑 en Órdenes o **Cancelar orden** en Acciones).
- Al **quitar o bajar la cantidad** de un platillo que ya está en cocina.
- Al **reimprimir comandas** desde el menú ☰.

**Paso a paso:**

1. Aparece **Autorización de supervisor requerida**, con la operación, la cuenta, el platillo y tu usuario.
2. Llama al supervisor. Él escribe su **PIN o código de supervisor**.
3. Escribe el **Motivo de cancelación**, por ejemplo «Error de digitación» o «El cliente cambió de opinión».
4. Toca **Autorizar**. **Cancelar** sale sin borrar nada.

![Autorización para cancelar la orden completa](../restaurant/public/images/manual/mesero/11-cancelar-orden-pin.webp)

![Autorización para cancelar un producto enviado a cocina](../restaurant/public/images/manual/mesero/14-cancelar-producto-pin.webp)

> **Nota:** los platillos que **todavía no se envían** a cocina se quitan sin PIN: selecciónalos y toca **⌫**.

---

### 2.10 Menú ☰ del punto de venta

**Para qué sirve:** opciones generales de la tablet.

**Paso a paso:** toca **☰**, arriba a la derecha.

![Menú de opciones del mesero](../restaurant/public/images/manual/mesero/pv-08-menu-opciones.webp)

| N.º | Opción | Qué hace |
| :---: | :--- | :--- |
| 1 | **Cambiar al modo oscuro** | Pone la pantalla en colores oscuros, útil de noche. Vuelve a tocarlo para el modo claro. |
| 2 | **Reimprimir Comandas** | Imprime otra vez una comanda que ya salió. Pide el PIN del supervisor. |
| 3 | **Panel administrativo** | Regresa al escritorio **Restaurante**. |
| 4 | **Instalar aplicación** | Instala el punto de venta en la tablet para abrirlo como una aplicación. |
| 5 | **Manual de usuario** | Abre este manual en otra pestaña, sin cerrar la cuenta que estás atendiendo. |

**Instalar la aplicación:** toca **Instalar aplicación** y acepta el mensaje del navegador. Queda un ícono con la hoja verde para abrir el sistema a pantalla completa.

**Si se va el internet:** revisa el Wi-Fi de la tablet y toca **Reintentar conexión**. Lo que ya estaba guardado no se pierde, pero no se pueden enviar pedidos hasta que vuelva la conexión.

---

### 2.11 Cuentas del restaurante

**Para qué sirve:** consultar todas las cuentas de la sucursal, también las ya facturadas o canceladas, y ver su detalle completo.

**Paso a paso:** en el escritorio **Restaurante**, toca **Cuentas**. Se abre la lista **Cuenta del restaurante**.

![Lista de cuentas del restaurante](../restaurant/public/images/manual/mesero/cu-01-lista-de-cuentas.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Filtros rápidos** | Escribe en un campo para buscar por identificador, nombre de la cuenta, estado, modalidad, área, mesa, cliente o mesero. |
| 2 | **Filtrar** | Arma filtros más detallados. El ícono de al lado los quita. |
| 3 | **Fila de la cuenta** | Nombre de la cuenta, estado, mesa, cliente, mesero, total y hace cuánto se modificó. Tócala para abrir su detalle. |
| 4 | **En curso** | La cuenta está abierta: todavía se está atendiendo. |
| 5 | **Cancelada** | La cuenta se canceló. Las cuentas cobradas aparecen como **Facturada**. |
| 6 | **Conteo** | Cuántas cuentas se muestran del total, por ejemplo **20 de 120**. Abajo de la lista se cargan más. |

#### El detalle de una cuenta

Al tocar una cuenta se abre su ficha, organizada en pestañas.

![Detalle de la cuenta](../restaurant/public/images/manual/mesero/cu-02-detalles.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Pestañas** | **Detalles**, **Productos**, **Pagos**, **Información adicional** y **Nota para el cliente**. Toca una para ver esa parte. |
| 2 | **Abrir en Punto de Venta** | Abre esta cuenta en la pestaña **Caja** para seguir atendiéndola. |
| 3 | **Impresión** | Imprime la cuenta o la precuenta. |
| 4 | **Estado** | Estado de la cuenta: **En curso**, **Facturada** o **Cancelada**. |

**Detalles:** nombre de la cuenta, estado, modalidad, área, mesa, sucursal, invitados, cliente, RTN y mesero que la atiende.

> **Importante:** esta ficha es para **consultar**. Para trabajar la cuenta usa **Abrir en Punto de Venta**: así el sistema aplica todas las reglas de cocina, cancelaciones y cobro.

**Productos:** el detalle de platillos con su cantidad, precio e importe, y los **totales**: subtotal sin ISV, importes gravados al 15 % y al 18 %, ISV, propina y **Total general**.

![Pestaña Productos](../restaurant/public/images/manual/mesero/cu-03-productos.webp)

**Pagos:** el control de facturación. Indica si ya se generó la **precuenta** y su número; cuando el cajero cobra, muestra la **factura de venta** con sus datos fiscales.

![Pestaña Pagos](../restaurant/public/images/manual/mesero/cu-04-pagos.webp)

**Información adicional:** la caja (punto de venta), el turno, la empresa, la moneda, el cajero, la lista de precios y los datos de cocina: estado en cocina, hora programada y cuántas veces se comandó.

![Pestaña Información adicional](../restaurant/public/images/manual/mesero/cu-05-informacion-adicional.webp)

**Nota para el cliente:** el texto que saldrá en la factura y una **referencia interna**.

![Pestaña Nota para el cliente](../restaurant/public/images/manual/mesero/cu-06-nota-para-el-cliente.webp)

Debajo de las pestañas está el **historial**: quién creó la cuenta, qué cambió y cuándo.

---

### 2.12 Cocina KDS: seguir tus pedidos

**Para qué sirve:** saber si tus pedidos van a tiempo y cuándo están listos para llevarlos a la mesa, sin ir a la cocina.

**Paso a paso:**

1. En el escritorio toca **Cocina KDS**, o en el punto de venta toca la bolsa 🛍 de la barra superior.
2. Aparecen las pantallas de cocina. Cada una muestra sus etapas, cuántos pedidos hay **En progreso** y el **Tiempo promedio**.
3. Toca **Pantalla de preparación**.

![Pantallas de cocina disponibles](../restaurant/public/images/manual/mesero/07-pantallas-de-cocina.webp)

![Pantalla de preparación](../restaurant/public/images/manual/mesero/kd-01-pantalla-de-preparacion.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Todas** | Muestra los pedidos de todas las etapas. |
| 2 | **Preparación** | Pedidos que cocina está preparando. El número dice cuántos hay. |
| 3 | **Entrega** | Pedidos listos para llevar a la mesa. |
| 4 | **Completado** | Pedidos que ya se entregaron. |
| 5 | **Tarjeta del pedido** | Arriba, la mesa (**T2** es la Mesa 2) o el nombre de la orden y 👥 cuántas personas. Si la cuenta se envió a cocina en varias tandas, cada tanda dice, por ejemplo, **Grupo 1 de 3**. |
| 6 | **Tiempo** 🕒 | Minutos desde que se envió. **Se pone en rojo** cuando pasa del tiempo esperado. |
| 7 | **Platillos** | Cantidad, platillo, opciones y notas. |
| 8 | **Cerrar** | Sale del monitor. |
| 9 | **Filtros** | Muestra u oculta el panel de filtros de cocina. |
| 10 | **Modo oscuro** | Cambia los colores de la pantalla. |

**Cómo usarlo en el turno:**

1. Revisa **Preparación**: ahí están tus pedidos mientras se cocinan.
2. Si un tiempo está **en rojo**, el pedido va atrasado: pregunta en cocina qué pasa.
3. Cuando el pedido pasa a **Entrega**, recógelo y llévalo a la mesa.
4. En **Completado** confirmas lo que ya se entregó.

> **Importante:** el mesero solo **observa**. Cambiar los pedidos de etapa le corresponde a cocina; no toques las tarjetas ni **Regresar a etapa anterior**.

**Pantalla del estado de la orden:** en las pantallas de cocina, toca **Pantalla del estado de la orden**. Muestra en grande qué órdenes están **Casi lista** y cuáles están **Lista**, para verlo de lejos.

![Pantalla del estado de la orden](../restaurant/public/images/manual/mesero/kd-02-estado-de-la-orden.webp)

---

### 2.13 Manual de usuario

**Para qué sirve:** consultar este manual cuando tengas una duda, sin salir del sistema.

**Paso a paso:** toca **Manual de usuario** en el escritorio, o **☰ → Manual de usuario** en el punto de venta.

El manual muestra **solo la información del rol mesero**. A la izquierda está el **Contenido**: toca un tema para ir a esa parte o escribe en **Buscar en el contenido**. Se abre en otra pestaña, o en otra ventana si instalaste la aplicación, para que la cuenta que estás atendiendo siga abierta.

---

### 2.14 Cerrar la atención y terminar el turno

**Cuando el cliente pide la cuenta:**

1. Toca **⋮ → Precuenta** e imprímela.
2. Ajusta la **propina** si el cliente lo pide.
3. Si cada persona paga lo suyo, usa **⋮ → Dividir**.
4. Entrega la precuenta y **avisa al cajero**.

**Lo que hace el cajero:** cobra, emite la factura y cierra la cuenta. La cuenta pasa a **Facturada** y la mesa vuelve a **Disponible** en el mapa.

**Al terminar el turno:**

1. Revisa en **Órdenes** que no te queden cuentas abiertas.
2. Toca el círculo con tus iniciales y luego **Log out** para cerrar sesión.

![Cerrar sesión](../restaurant/public/images/manual/mesero/23-cerrar-sesion.webp)

---

## 3. Perfil rol cocina

Cocina puede trabajar con las **comandas impresas**, con el **monitor de cocina** en una pantalla, o con ambos.

### Abrir el monitor de cocina

1. Entra en **Restaurante → Cocina KDS**.
2. Aparecen las pantallas configuradas (por ejemplo, Cocina o Barra).
3. Pulsa **Pantalla de preparación** en la tuya.

### Trabajar los pedidos

1. Cada pedido aparece como una tarjeta con su número, mesa o modalidad, los platillos, sus opciones y el tiempo que lleva.
2. Toca un platillo cuando esté hecho: queda tachado.
3. Cuando todos los platillos de la tarjeta están marcados, el pedido avanza a la siguiente etapa: **Preparación → Entrega → Completado**.
4. Pulsa **Listo** para retirar del monitor un pedido completado. El pedido y la factura no se borran; solo salen de la pantalla.

El temporizador cambia de color cuando un pedido tarda más de lo esperado.

### Pantalla del estado de la orden

En la misma página, **Pantalla del estado de la orden** muestra en una pantalla grande qué pedidos están en preparación y cuáles están listos para entregar.

---

## 4. Perfil rol cajero

### 4.1 Antes de empezar

**A quién va dirigida.** Al cajero: la persona que recibe las precuentas, cobra, entrega la factura y responde por el dinero de la caja durante su turno.

El cajero trabaja en el **mismo punto de venta que el mesero**: también puede abrir cuentas, agregar platillos y enviarlos a cocina. La diferencia es que **abre un turno de caja, cobra, factura y cuadra el dinero**.

| El cajero **puede** | El cajero **no puede** |
| :--- | :--- |
| Abrir y cerrar su turno de caja | Cancelar lo que ya se envió a cocina sin el **PIN de un supervisor** |
| Cobrar las cuentas de todos los meseros de su sucursal | Reimprimir comandas sin el **PIN de un supervisor** |
| Emitir la factura, imprimirla y enviarla por correo o WhatsApp | Cambiar la configuración del sistema |
| Aplicar descuentos autorizados por el restaurante | Ver las cuentas de otra sucursal |
| Registrar entradas y salidas de efectivo, hacer el arqueo y el cierre | Crear usuarios |
| Crear clientes y corregir sus datos | |

#### Cómo leer las capturas

Las capturas tienen **números en círculos naranjas**. Cada número marca dónde tocar, y la tabla que va debajo explica qué hace ese elemento. Toca cualquier captura para verla en grande.

#### El turno completo, del inicio al final

1. **Iniciar sesión** y abrir el **Punto de venta** (4.2).
2. **Abrir la caja** con el fondo inicial (4.3).
3. En **Órdenes**, buscar la cuenta del cliente que llega con su precuenta (4.5).
4. Tocar **Pago**, elegir el método de pago y **Validar** (4.6 a 4.8).
5. **Imprimir** la factura o enviarla (4.9).
6. Registrar las **entradas y salidas de efectivo** que no son ventas (4.12).
7. Al terminar, contar el dinero en el **arqueo de caja** (4.13).
8. **Cerrar la caja registradora** (4.14).

---

### 4.2 Iniciar sesión y conocer el escritorio

**Para qué sirve:** entrar al sistema con tu usuario y llegar a tus herramientas de trabajo.

**Paso a paso:**

1. Abre el ícono de **LEAF Restaurante** o el navegador en la dirección del sistema.
2. Escribe el **correo** y la **contraseña** que te dio el administrador.
3. Toca **Iniciar sesión**.

**Resultado:** aparece el escritorio **Restaurante** con las cuatro opciones del cajero.

![Escritorio del cajero con sus cuatro opciones](../restaurant/public/images/manual/cajero/cj-01-escritorio-cajero.webp)

| N.º | Opción | Qué hace | Dónde se explica |
| :---: | :--- | :--- | :--- |
| 1 | **Punto de venta** | Abre la caja: cobrar, facturar, arqueo y cierre. Es la que más vas a usar. | 4.3 a 4.15 |
| 2 | **Cuentas** | Abre la lista de todas las cuentas de la sucursal: en curso, facturadas y canceladas. | 4.16 |
| 3 | **Manual de usuario** | Abre este manual, con la información de tu rol. | 4.18 |
| 4 | **Clientes** | Abre la lista de clientes para buscarlos, crearlos o corregirlos. | 4.17 |

---

### 4.3 Abrir la caja

**Para qué sirve:** registrar con cuánto dinero empiezas el turno. Es lo primero que pide el sistema: **sin un turno abierto no se puede cobrar ni facturar**.

**Paso a paso:**

1. En el escritorio, toca **Punto de venta**. Si no tienes un turno abierto, aparece la ventana **Crear Turno de Apertura de POS**.

![Ventana de apertura de caja](../restaurant/public/images/manual/cajero/cj-02-apertura-de-caja.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Empresa** | La empresa para la que vas a facturar. Normalmente ya viene elegida. |
| 2 | **Perfil de Punto de Venta** | Tu caja y su sucursal, por ejemplo **POS 01 HNL**. Revisa que sea la tuya. |
| 3 | **Monto de Apertura** | El dinero con el que empiezas, por cada método de pago. |
| 4 | **Enviar** | Abre el turno y carga el punto de venta. |
| 5 | **Cancelar** | Regresa al escritorio sin abrir el turno. |

2. Cuenta el **fondo de caja** (o caja chica): los billetes y monedas que te entregaron para dar vuelto.
3. Escribe esa cantidad en **Efectivo**, por ejemplo **1000.00**. Si empiezas sin fondo, deja **0.00**.
4. Deja en **0.00** las tarjetas y las transferencias, porque al abrir todavía no has cobrado.
5. Toca **Enviar**.

**Resultado:** aparece «Turno de Punto de Venta abierto correctamente» y, debajo del nombre del restaurante, se lee tu caja en lugar de «Sin turno abierto».

> **Importante:** cuenta el fondo antes de escribirlo. Si el monto de apertura no es el real, al final del turno aparecerá un faltante o un sobrante.

---

### 4.4 El punto de venta del cajero

**Para qué sirve:** conocer la pantalla donde vas a cobrar. Las pestañas y el menú de platillos son los mismos que usa el mesero.

![Una cuenta abierta en la pestaña Caja](../restaurant/public/images/manual/cajero/cj-04-cuenta-en-caja.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Nombre de la orden** | La cuenta que tienes abierta. |
| 2 | **Platillos** | Lo que consumió el cliente, con sus opciones, notas y precios. |
| 3 | **Totales** | Subtotal, impuestos, propina y **Total** a cobrar. |
| 4 | **Cliente** | Pone en la cuenta un cliente registrado, para la factura con nombre y RTN (4.8). |
| 5 | **%** y **Precio** | Descuento o cambio de precio del platillo seleccionado, si tu caja lo permite. |
| 6 | **Acciones ⋮** | Precuenta, dividir, transferir y más (4.10). |
| 7 | **Enviar** | Manda a cocina los platillos que faltan por enviar. |
| 8 | **Pago** | Abre la pantalla de cobro. **Este botón no lo tiene el mesero.** |

#### Las pestañas

| Pestaña | Para qué la usa el cajero |
| :--- | :--- |
| **Mesas** | Ver el mapa del salón y abrir la cuenta de una mesa tocándola. |
| **Caja** | Trabajar la cuenta: agregar platillos, revisar el total y cobrar. |
| **Órdenes** | Ver todas las cuentas de los meseros y elegir la que se va a cobrar. |

#### Tomar un pedido desde la caja

Si un cliente pide directamente en la caja:

1. En **Caja**, elige el grupo del menú o escribe en **Buscar producto**.
2. Toca cada platillo. Si tiene opciones, elígelas y confirma.
3. Para cambiar la cantidad, toca la línea del platillo, revisa que **Cant.** esté en verde y escribe el número. **⌫** borra.
4. Para una indicación a cocina, toca el platillo y luego **Nota**.
5. Toca el botón de **modalidad** para elegir **Comer en el local**, **Para llevar** o **Entrega**.
6. Toca **Asignar mesa** si el cliente se sienta en una mesa.
7. Toca **Enviar** o **Comandar** 🖨 para mandar el pedido a cocina.

**Resultado:** la cuenta queda abierta y lista para cobrarse con **Pago**.

---

### 4.5 Buscar la cuenta que se va a cobrar

**Para qué sirve:** encontrar la cuenta, orden o mesa del cliente que llega a pagar con su **precuenta**.

**Paso a paso:** toca la pestaña **Órdenes**. Ahí están todas las cuentas abiertas por los meseros.

![Pestaña Órdenes con la cuenta de la Mesa 2 seleccionada](../restaurant/public/images/manual/cajero/cj-03-ordenes.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Órdenes** | Abre la lista de cuentas. |
| 2 | **Buscar órdenes** | Escribe el número de orden, la mesa o el nombre que aparece en la precuenta. |
| 3 | **La cuenta** | **Tócala dos veces** para abrirla en Caja. Con un toque solo ves su vista previa, a la derecha. |
| 4 | **Ver Precuenta** | Abre la precuenta, por si hay que imprimirla otra vez. |
| 5 | **Cargar orden** | Abre la cuenta en **Caja**. Hace lo mismo que tocarla dos veces. |

**Resultado:** la cuenta se abre en **Caja**, con todos sus platillos.

> **Consejo:** antes de cobrar, compara el número de orden y el total con la precuenta que trae el cliente.

---

### 4.6 La pantalla de pago

**Para qué sirve:** registrar cómo paga el cliente y emitir la factura.

**Paso a paso:** con la cuenta abierta en **Caja**, toca **Pago**.

![Pantalla de pago](../restaurant/public/images/manual/cajero/cj-05-pantalla-de-pago.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Métodos de pago** | Los que tiene habilitados tu caja: efectivo, tarjeta de crédito, transferencia u otros. |
| 2 | **Total** | Lo que debe pagar el cliente. |
| 3 | **Cliente** | A nombre de quién sale la factura. Si no pide nombre, queda **CONSUMIDOR FINAL** (4.8). |
| 4 | **Recibo/Factura** | Datos fiscales de la factura: RTN y factura exonerada (4.8). |
| 5 | **Propina** | Agrega o cambia la propina que deja el cliente. |
| 6 | **Descuento global** | Aplica un porcentaje de descuento a toda la cuenta (4.7). |
| 7 | **Teclado** | Escribe el monto recibido. **+10**, **+20** y **+50** suman esa cantidad. **⌫** borra el último número. |
| 8 | **Regresar** | Vuelve a la cuenta sin cobrar. |
| 9 | **Validar** | Cobra y emite la factura. Se enciende cuando el pago cubre el total. |

> **Importante:** si la cuenta lleva **propina** o **descuento**, aplícalos **antes** de elegir el método de pago, porque cambian el total que se cobra.

#### Pago en efectivo exacto

El cliente entrega la cantidad justa.

![Pago en efectivo exacto](../restaurant/public/images/manual/cajero/cj-06-efectivo-exacto.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Efectivo** | Tócalo: el sistema pone el total de la cuenta. |
| 2 | **Línea del pago** | Muestra el método y el monto. |
| 3 | **Total cubierto** | Confirma que no falta nada por cobrar. |
| 4 | **Validar** | Tócalo para terminar el cobro. |

#### Pago en efectivo con vuelto

El cliente entrega más dinero que el total. En el ejemplo, la cuenta es de **L 652.50** y entrega **L 1,000.00**.

![Pago en efectivo con cambio](../restaurant/public/images/manual/cajero/cj-07-efectivo-con-cambio.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Teclado** | **Primero** escribe lo que te entregan: **1000**. |
| 2 | **Efectivo** | Después toca **Efectivo**. |
| 3 | **Línea del pago** | Muestra el efectivo recibido. |
| 4 | **Cambio** | El vuelto que debes entregar: **L 347.50**. |
| 5 | **Validar** | Termina el cobro. |

#### Pago con tarjeta o transferencia

1. Cobra en la terminal de tarjetas, o confirma que la transferencia haya llegado a la cuenta del restaurante.
2. Toca **Tarjetas de crédito** o **Transferencia bancaria**. El sistema pone el total.
3. Toca **Validar**.

> **Atención:** solo el **efectivo** puede dar vuelto. Con tarjeta o transferencia se cobra como máximo lo que falta por pagar.

#### Pago mixto: efectivo y tarjeta

El cliente paga una parte con cada método. En el ejemplo, **L 200.00** en efectivo y el resto con tarjeta.

![Pago mixto con efectivo y tarjeta](../restaurant/public/images/manual/cajero/cj-08-pago-mixto.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Teclado** | Escribe la primera parte: **200**. |
| 2 | **Efectivo** | Tócalo para registrar esos L 200.00. |
| 3 | **Primera línea** | El efectivo recibido. |
| 4 | **Tarjetas de crédito** | Tócalo después: el sistema pone solo lo que falta. |
| 5 | **Segunda línea** | Lo que se cobra en la tarjeta: **L 452.50**. |
| 6 | **Total cubierto** | Las dos partes suman el total. |
| 7 | **Validar** | Termina el cobro. |

#### Pago mixto: tarjeta y transferencia

Se hace igual con cualquier combinación, según lo que indique el cliente.

![Pago mixto con tarjeta y transferencia](../restaurant/public/images/manual/cajero/cj-09-tarjeta-y-transferencia.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Primera línea** | Escribe el monto de la tarjeta y toca **Tarjetas de crédito**. |
| 2 | **Transferencia bancaria** | Tócalo para registrar el resto. |
| 3 | **Segunda línea** | Lo que se cobra por transferencia. Toca una línea y usa el teclado para corregir su monto. |
| 4 | **×** | Quita un pago que se registró por error. |
| 5 | **Validar** | Termina el cobro. |

Si todavía falta dinero, abajo se lee **Restante** con la cantidad pendiente y **Validar** queda apagado.

---

### 4.7 Aplicar un descuento global

**Para qué sirve:** rebajar un porcentaje a toda la cuenta, por ejemplo el descuento de tercera edad o una promoción del restaurante.

**Paso a paso:**

1. En la pantalla de pago, antes de elegir el método, toca **Descuento global**.
2. Escribe el **porcentaje**, sin el signo: para 25 % escribe **25**.
3. Toca **Aplicar**.

![Aplicar un descuento global](../restaurant/public/images/manual/cajero/cj-12-descuento-global.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Descuento global** | Abre la ventana del descuento. |
| 2 | **Descuento Global (%)** | El porcentaje que se rebaja. **0** quita el descuento. |
| 3 | **Aplicar** | Rebaja el total. La **×** cierra sin cambiar. |

**Resultado:** el total baja y el botón muestra el porcentaje, por ejemplo **Descuento global (25%)**.

> **Importante:** es un **porcentaje**, no una cantidad en lempiras. Aplica solo los descuentos que autoriza el restaurante y pide el documento que los respalde.

---

### 4.8 Factura con nombre, RTN o exonerada

**Para qué sirve:** emitir la factura a nombre de una persona o empresa. Si el cliente no lo pide, la factura sale como **CONSUMIDOR FINAL** y puedes saltar esta parte.

#### Elegir el cliente

1. En la pantalla de pago, toca el botón del **cliente**.

![Ventana Elige un cliente](../restaurant/public/images/manual/cajero/cj-11-elegir-cliente.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Crear** | Registra un cliente nuevo (4.17). |
| 2 | **Buscar clientes** | Busca por nombre, RTN, correo o teléfono. |
| 3 | **Cliente** | Tócalo para ponerlo en la cuenta. |
| 4 | **Editar cliente** | Corrige el nombre, RTN, dirección, correo o teléfono. Termina con **Guardar y Seleccionar**. |

2. Toca el cliente. **Descartar** cierra sin cambiar.

**Resultado:** el botón muestra el nombre del cliente y la factura sale con su RTN.

#### Recibo/Factura: RTN y exonerados

![Datos fiscales de la factura](../restaurant/public/images/manual/cajero/cj-10-recibo-factura.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Cliente a facturar** | El cliente de la factura. |
| 2 | **RTN del Cliente** | Escríbelo aquí si solo necesitas el RTN en esta factura. |
| 3 | **Factura Exonerada** | Márcala si el cliente presenta su documento de exoneración. Se abren los campos para escribir los números. |
| 4 | **Emitir Factura SAR y Cobrar** | **Cobra de una vez** con el método y el monto de esta misma ventana. |
| 5 | **Volver** | Regresa a la pantalla de pago sin cobrar. |

> **Atención:** en esta ventana se cobra con **un solo método de pago**. Si el pago es mixto, elige el cliente con su RTN y cobra desde la pantalla de pago con **Validar**.

---

### 4.9 Importe pagado: imprimir o enviar la factura

**Para qué sirve:** entregar la factura al cliente. Esta pantalla aparece al tocar **Validar**.

![Pantalla Importe pagado](../restaurant/public/images/manual/cajero/cj-13-importe-pagado.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Importe pagado** | Lo que se cobró. |
| 2 | **Factura Fiscal SAR** | El número de la factura y el cliente. |
| 3 | **Regresar** | Vuelve al punto de venta. |
| 4 | **Imprimir** | Abre la factura para imprimirla. |
| 5 | **Enviar por Correo** | Envía la factura al correo del cliente. |
| 6 | **Enviar por WhatsApp** | Comparte la factura por WhatsApp. |
| 7 | **Continuar** | Vuelve al punto de venta, listo para el siguiente cliente. |

Los botones de correo y WhatsApp aparecen solo si tu caja los tiene activados.

> **Importante:** en este punto la venta **ya está cobrada y facturada**. Regresar o Continuar no la anulan.

#### Imprimir la factura

1. Toca **Imprimir**. Se abre la vista previa.

![Vista previa de la factura](../restaurant/public/images/manual/cajero/cj-14-factura-vista-previa.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Vista previa** | La factura como va a salir: datos del restaurante, número, cliente, orden, mesero, cajero, platillos e impuestos. |
| 2 | **Imprimir Factura SAR** | Manda la factura a la impresora. |
| 3 | **Ver factura completa** | Abre el registro de la factura en el sistema. Sale del punto de venta. |
| 4 | **Cerrar** | Regresa a Importe pagado. |

2. Toca **Imprimir Factura SAR**. Se abre la ventana de impresión del navegador.

![Ventana de impresión del navegador](../restaurant/public/images/manual/cajero/cj-15-imprimir-factura.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Destino** | La impresora. Elige la de tickets de tu caja. |
| 2 | **Imprimir** | Imprime la factura. |
| 3 | **Cancelar** | Cierra sin imprimir. La factura ya emitida no cambia. |

**Resultado:** sale la factura para entregarla al cliente.

#### Enviar por correo

![Enviar la factura por correo](../restaurant/public/images/manual/cajero/cj-16-enviar-por-correo.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Correo electrónico del cliente** | Escríbelo y léeselo al cliente para confirmarlo. |
| 2 | **Enviar** | Manda la factura. Aparece el aviso de que se envió. |

#### Enviar por WhatsApp

![Compartir la factura por WhatsApp](../restaurant/public/images/manual/cajero/cj-17-enviar-por-whatsapp.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Número WhatsApp** | Con el código del país y sin espacios, por ejemplo **504** y los ocho números. Si lo dejas vacío, eliges el contacto en WhatsApp. |
| 2 | **Abrir WhatsApp** | Abre WhatsApp con el mensaje listo. **Falta tocar Enviar en WhatsApp.** |

#### Reimprimir una factura anterior

1. En **Órdenes**, cambia el filtro **Activo** por **Facturadas** y busca la cuenta.
2. Tócala una vez para ver su vista previa.
3. Toca **🖨 Factura SAR** y luego **Imprimir Factura SAR**.

---

### 4.10 Acciones de la cuenta (botón ⋮)

**Para qué sirve:** lo que se puede hacer con una cuenta abierta además de cobrarla.

**Paso a paso:** con la cuenta abierta en **Caja**, toca **⋮**.

![Ventana de Acciones del cajero](../restaurant/public/images/manual/cajero/cj-20-acciones-cajero.webp)

| N.º | Acción | Qué hace |
| :---: | :--- | :--- |
| 1 | **Nota para el cliente** | Texto que sale impreso en la factura, por ejemplo un agradecimiento. |
| 2 | **Precuenta** | Muestra e imprime el consumo antes de pagar. Desde ahí, **Pasar a Facturar** te lleva al cobro. |
| 3 | **Invitado** | Cambia el número de personas y muestra cuánto le toca a cada una. |
| 4 | **Dividir** | Separa platillos en otra cuenta cuando cada cliente paga lo suyo. |
| 5 | **Transferir / Fusionar** | Pasa la cuenta completa a otra mesa o la junta con otra cuenta. |
| 6 | **Transferir comida** | Pasa solo algunos platillos a otra cuenta. |
| 7 | **Definir nombre de la orden** | Cambia el número de la orden por un nombre fácil de reconocer. |
| 8 | **Lista de precios** | Cambia la lista de precios de la cuenta, si el restaurante usa varias. |
| 9 | **Información** | Datos del platillo seleccionado: inventario, precios e impuestos. Se enciende al seleccionar un platillo. |
| 10 | **Cancelar orden** | Cancela la cuenta completa. Si ya tiene platillos en cocina, pide el PIN del supervisor. |

#### Cobrar por separado

1. Toca **⋮ → Dividir**.
2. Toca los platillos de la primera persona y escribe su nombre.
3. Toca **Dividir orden**.
4. Cobra cada cuenta por separado desde **Órdenes**.

![Dividir la cuenta para cobrar por separado](../restaurant/public/images/manual/mesero/18-dividir-cuenta.webp)

#### Cancelar una cuenta o un platillo

Lo que ya se envió a cocina solo se cancela con el permiso de un supervisor:

1. Aparece **Autorización de supervisor requerida**.
2. El supervisor escribe su **PIN**.
3. Se escribe el **motivo** de la cancelación.
4. Toca **Autorizar**.

**Resultado:** queda registrado quién autorizó la cancelación y por qué.

---

### 4.11 Menú ☰ del punto de venta

**Para qué sirve:** aquí están las herramientas de la caja.

**Paso a paso:** toca **☰**, arriba a la derecha.

![Menú de opciones del cajero](../restaurant/public/images/manual/cajero/cj-21-menu-cajero.webp)

| N.º | Opción | Qué hace |
| :---: | :--- | :--- |
| 1 | **Pantalla del cliente** | Abre una segunda pantalla para que el cliente vea lo que se le cobra (4.15). |
| 2 | **Cambiar al modo oscuro** | Pone la pantalla en colores oscuros. Se vuelve con la misma opción. |
| 3 | **Entrada/salida de efectivo** | Registra dinero que entra o sale sin ser una venta (4.12). |
| 4 | **Arqueo de caja** | Cuenta el dinero y lo compara con el sistema (4.13). |
| 5 | **Reimprimir Comandas** | Imprime otra vez una comanda que ya salió. Pide el PIN del supervisor. |
| 6 | **Panel administrativo** | Regresa al escritorio **Restaurante**. |
| 7 | **Instalar aplicación** | Instala LEAF Restaurante para abrirlo como una aplicación. |
| 8 | **Manual de usuario** | Abre este manual sin cerrar la cuenta que estás atendiendo. |
| 9 | **Cerrar caja registradora** | Termina tu turno de caja (4.14). |

Arriba a la izquierda se lee tu caja; el punto verde indica que el turno está abierto.

---

### 4.12 Entrada y salida de efectivo

**Para qué sirve:** registrar el dinero que entra o sale de la caja **sin ser una venta**. Si no lo registras, el arqueo mostrará un sobrante o un faltante.

**Paso a paso:**

1. Toca **☰ → Entrada/salida de efectivo**.

![Crear un ingreso o retiro de efectivo](../restaurant/public/images/manual/cajero/cj-26-entrada-salida-efectivo.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Tipo** | **Retiro:** sale dinero de la caja. **Ingreso:** entra dinero a la caja. |
| 2 | **Monto** | La cantidad en lempiras. |
| 3 | **Nota** | El motivo. Es obligatorio: «Pago a proveedor de hielo», «Cambio sencillo para caja». |
| 4 | **Enviar** | Registra el movimiento. **Cerrar** sale sin guardar. |

2. Elige el tipo, escribe el monto y el motivo, y toca **Enviar**.

| Ejemplo | Tipo |
| :--- | :--- |
| Se paga al proveedor del hielo con dinero de la caja | **Retiro** |
| Se lleva parte del efectivo a la caja fuerte | **Retiro** |
| El gerente trae monedas para dar vuelto | **Ingreso** |

**Resultado:** el movimiento queda guardado en tu turno y se toma en cuenta en el arqueo y en el cierre. La próxima vez que abras esta ventana verás la lista de movimientos del turno.

---

### 4.13 Arqueo de caja

**Para qué sirve:** ayudarte a **cuadrar la caja**. Escribes el dinero que tienes y el sistema lo compara con lo que debería haber.

#### Los dos tipos de arqueo

| Tipo | Qué hace | Cuándo usarlo |
| :--- | :--- | :--- |
| **Arqueo Parcial** | Guarda el conteo y **el turno sigue abierto**. | Para revisar la caja durante el día y **antes de cerrar**, así tienes tiempo de aclarar una diferencia. |
| **Arqueo de Cierre** | Guarda el conteo y **cierra el turno de inmediato**. | Cuando ya revisaste todo y quieres terminar el turno en un solo paso. |

> **Atención:** la ventana se abre con **Arqueo de Cierre** elegido. Si solo quieres revisar la caja, toca **Arqueo Parcial** antes de grabar.

#### Contar el dinero

1. Toca **☰ → Arqueo de caja** y elige **Arqueo Parcial**.

![Arqueo de caja: conteo del efectivo](../restaurant/public/images/manual/cajero/cj-27-arqueo-de-caja.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Tipo de arqueo** | **Arqueo Parcial** o **Arqueo de Cierre**. |
| 2 | **Fondo de caja** | El dinero con el que abriste el turno. |
| 3 | **Según cajero** | La suma de lo que vas escribiendo, por cada método de pago. Se llena sola. |
| 4 | **Métodos de pago** | Toca cada pestaña para escribir su detalle: efectivo, tarjetas, transferencias u otros. |
| 5 | **Cantidad** | Cuántos billetes o monedas tienes de cada denominación. El sistema calcula el total. |
| 6 | **Reiniciar conteo** | Pone en cero las cantidades para volver a contar. |
| 7 | **Ingresos y egresos** | Los movimientos de efectivo del turno. |
| 8 | **Observaciones** | Escribe el motivo si hubo un faltante o un sobrante. |
| 9 | **Grabar** | Guarda el arqueo y muestra el resultado. |

2. Escribe el **Fondo de caja**: el mismo monto con el que abriste.
3. **Separa el fondo** y cuenta el resto del efectivo. En **Cantidad** escribe cuántos billetes y monedas hay de cada valor. Ejemplo: dos billetes de L 500 se escriben como **2**, no como 1000.

> **Importante:** el fondo se escribe aparte. Si también lo cuentas en los billetes, saldrá un sobrante que no existe.

#### Escribir las tarjetas y las transferencias

4. Toca la pestaña **Tarjetas de crédito** y escribe lo que cobraste con tarjeta. Haz lo mismo con cada método que hayas recibido.

![Arqueo de caja: detalle de tarjetas](../restaurant/public/images/manual/cajero/cj-22-arqueo-tarjetas.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Pestañas** | Cambia entre efectivo, tarjetas y transferencias. |
| 2 | **Banco** | El banco de la terminal o de la transferencia. Si la lista está vacía, pide al administrador que registre los bancos. |
| 3 | **POS o lote** | El número del lote de la terminal. En transferencias es el **No. de transferencia**. |
| 4 | **Monto** | El total del comprobante. |
| 5 | **+ Nuevo** | Agrega otra fila, por ejemplo para otra terminal u otra transferencia. |
| 6 | **+ Nuevo ingreso o egreso** | Registra un movimiento de efectivo que faltaba. |
| 7 | **Importar movimientos** | Trae al arqueo los ingresos y egresos que ya registraste en el turno. |

5. Si hubo entradas o salidas de efectivo, toca **Importar movimientos**, deja marcados los que correspondan y toca **Importar seleccionados**. Al grabar, el sistema toma en cuenta **todos** los movimientos del turno, aunque no los importes.
6. Escribe una **observación** si hace falta.
7. Toca **Grabar**.

#### Leer el resultado

![Resultado del arqueo con un faltante](../restaurant/public/images/manual/cajero/cj-23-arqueo-resultado.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Arqueo No.** | El número con el que quedó guardado. |
| 2 | **Según sistema / Según cajero** | Compara cada método, para ver dónde está la diferencia. |
| 3 | **Resultado** | Indica si la caja está cuadrada, con sobrante o con faltante, y cuánto. |
| 4 | **Imprimir ticket** | Imprime el arqueo en la impresora de tickets. |
| 5 | **Imprimir carta** | Imprime el arqueo en una hoja tamaño carta. |
| 6 | **Salir** | Cierra la ventana. |

| Resultado | Qué significa | Qué hacer |
| :--- | :--- | :--- |
| **Cuadrado** | Lo que contaste es igual a lo que dice el sistema. | Imprime el arqueo y sigue con el cierre. |
| **Sobrante** | Hay **más** dinero del que debería. | Revisa si contaste el fondo dos veces, si faltó entregar un vuelto o si faltó registrar un ingreso. |
| **Faltante** | Hay **menos** dinero del que debería. | Vuelve a contar, revisa los comprobantes de tarjeta y transferencia, y si faltó registrar un retiro. |

En el ejemplo, el sistema esperaba **L 2,517.00** y el cajero contó **L 2,467.00**: faltan **L 50.00**, y la tabla muestra que están en el efectivo.

Un arqueo grabado no se modifica. Para corregir el conteo, haz otro **Arqueo Parcial**. Si la diferencia sigue, escribe el motivo en **Observaciones** y avisa al supervisor.

> **Nota:** algunas cajas trabajan con **arqueo ciego**: el sistema solo indica si la caja cuadra, sobra o falta, sin mostrar sus montos.

---

### 4.14 Cerrar la caja registradora

**Para qué sirve:** terminar tu turno. El monto que escribas aquí es **el que queda registrado en el sistema**, junto con la diferencia si la hay.

**Antes de cerrar**, haz un **Arqueo Parcial** (4.13) y revisa en **Órdenes** que no queden cuentas por cobrar.

**Paso a paso:**

1. Toca **☰ → Cerrar caja registradora**.

![Cierre de caja registradora](../restaurant/public/images/manual/cajero/cj-24-cierre-de-caja.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Resumen del turno** | Por cada método de pago: apertura, pagos, entradas y salidas, lo **Contado** y la **Diferencia**. |
| 2 | **Conteo de efectivo** | El dinero que contaste. |
| 3 | **Arqueo por denominación** | Abre el arqueo en **Arqueo de Cierre** para contar por billetes. |
| 4 | **Nota de cierre** | Escribe aquí cualquier aclaración. |
| 5 | **Entrada/salida de efectivo** | Registra un movimiento que faltaba. |
| 6 | **Venta diaria** | Muestra el resumen de ventas del turno. |
| 7 | **Descartar** | Sale sin cerrar la caja. |
| 8 | **Cerrar caja registradora** | Cierra el turno. |

2. Compara cada monto con el de tu arqueo: **deben coincidir**.
3. En **Conteo de efectivo** escribe **todo** el efectivo de la gaveta, **con el fondo incluido**. Revisa también el monto de los demás métodos de pago.
4. Escribe una **nota de cierre** si hace falta.
5. Toca **Cerrar caja registradora**.

> **Importante:** las casillas ya vienen llenas con el monto que el sistema espera. No cierres sin cambiarlas por lo que **realmente contaste**.

#### Si hay una diferencia

Cuando lo contado no coincide con lo esperado, el sistema te avisa antes de cerrar.

![Aviso de diferencia al cerrar la caja](../restaurant/public/images/manual/cajero/cj-25-diferencia.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Diferencia** | El método de pago y cuánto sobra o falta. |
| 2 | **Continuar de todos modos** | Cierra la caja y deja registrada la diferencia. |
| 3 | **Descartar** | Regresa al cierre para volver a contar o corregir. |

**Resultado:** el turno se cierra, se abre el reporte de cierre para imprimirlo y aparece otra vez la ventana de apertura. Si ya terminaste, toca **Cancelar** en esa ventana para volver al escritorio.

> **Nota:** si grabaste un **Arqueo de Cierre**, el turno ya quedó cerrado y no tienes que hacer este paso.

---

### 4.15 Pantalla del cliente

**Para qué sirve:** si la caja tiene **dos monitores**, el cliente puede ver en el segundo lo que se le está facturando.

**Paso a paso:**

1. Conecta el segundo monitor a la computadora.
2. Toca **☰ → Pantalla del cliente**. Aparece una vista previa.
3. Toca **Abrir en pantalla secundaria en vivo**.
4. Arrastra la ventana nueva al monitor del cliente y ponla a pantalla completa con la tecla **F11**.

![Pantalla que ve el cliente](../restaurant/public/images/manual/cajero/cj-28-pantalla-del-cliente.webp)

| N.º | Elemento | Qué muestra |
| :---: | :--- | :--- |
| 1 | **Imagen del restaurante** | El logo o las imágenes que configuró el restaurante. |
| 2 | **Platillos** | Cada platillo con su cantidad, opciones y precio. |
| 3 | **Totales** | Subtotal, impuestos y **Total**. |

**Resultado:** cada platillo que agregas en la caja aparece al momento en la pantalla del cliente.

> **Consejo:** si la ventana no se abre, el navegador la bloqueó. Permite las **ventanas emergentes** de este sitio e inténtalo de nuevo.

---

### 4.16 Cuentas

**Para qué sirve:** consultar cualquier cuenta de la sucursal, también las ya facturadas o canceladas.

**Paso a paso:** en el escritorio, toca **Cuentas**.

![Lista de cuentas de la sucursal](../restaurant/public/images/manual/mesero/cu-01-lista-de-cuentas.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Filtros rápidos** | Busca por nombre de la cuenta, estado, mesa, cliente o mesero. |
| 2 | **Filtrar** | Arma filtros más detallados. |
| 3 | **Fila de la cuenta** | Tócala para abrir su detalle. |
| 4 | **En curso** | La cuenta todavía se está atendiendo. |
| 5 | **Cancelada** | La cuenta se canceló. Las cobradas aparecen como **Facturada**. |
| 6 | **Conteo** | Cuántas cuentas se muestran del total. |

En el detalle de la cuenta, la pestaña **Productos** muestra lo consumido y la pestaña **Pagos** muestra la precuenta y la factura. Para cobrar una cuenta en curso, toca **Abrir en Punto de Venta**.

---

### 4.17 Clientes

**Para qué sirve:** registrar a los clientes que piden factura con su nombre y RTN, y corregir sus datos. Cada cliente se registra una sola vez y queda disponible para las próximas facturas.

**Paso a paso:** en el escritorio, toca **Clientes**.

![Lista de clientes](../restaurant/public/images/manual/cajero/cj-18-clientes.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **+ Agregar Cliente** | Abre la ventana para registrar un cliente nuevo. |
| 2 | **Filtros rápidos** | Busca por identificador, nombre, categoría o territorio. |
| 3 | **Filtrar** | Arma filtros más detallados. |
| 4 | **Cliente** | Tócalo para abrir su ficha y corregir sus datos. |

#### Crear un cliente

1. Busca primero el nombre, para no registrarlo dos veces.
2. Toca **+ Agregar Cliente**. En el punto de venta se llega a la misma ventana con **Cliente → Crear**.

![Registrar un cliente nuevo](../restaurant/public/images/manual/cajero/cj-19-cliente-nuevo.webp)

| N.º | Elemento | Qué hace |
| :---: | :--- | :--- |
| 1 | **Nombre del cliente** | Nombre de la persona o razón social, como debe salir en la factura. |
| 2 | **Tipo de Cliente** | **Compañía** para empresas o **Individual** para personas. |
| 3 | **ID de impuesto** | El **RTN**, sin guiones ni espacios. |
| 4 | **Detalles de contacto y dirección** | Tócalos para agregar correo, teléfono y dirección. |
| 5 | **Edit Full Form** | Abre la ficha completa, con todos los campos. |
| 6 | **Guardar** | Registra el cliente. |

3. Llena el nombre, el tipo y el RTN. La categoría y el territorio ya vienen llenos.
4. Léele al cliente el nombre y el RTN antes de guardar.
5. Toca **Guardar**.

**Resultado:** el cliente queda registrado y ya se puede elegir al cobrar (4.8).

> **Importante:** no cambies los datos de **CONSUMIDOR FINAL**. Es el cliente general que usan todas las facturas sin nombre.

---

### 4.18 Manual, modo oscuro e instalación

**Manual de usuario.** Ábrelo desde el escritorio o con **☰ → Manual de usuario**. Muestra solo la información de tu rol. A la izquierda está el **Contenido**: toca un tema para ir a él o escribe en **Buscar en el contenido**.

**Modo oscuro.** Toca **☰ → Cambiar al modo oscuro** para trabajar de noche sin deslumbrarte. El sistema lo recuerda la próxima vez que entres.

**Instalar la aplicación.** Toca **☰ → Instalar aplicación** y acepta el mensaje del navegador. Queda un ícono con la hoja verde para abrir el sistema a pantalla completa.

**Sin conexión.** Si se va el internet, revisa la red y toca **Reintentar conexión**. Cobrar y facturar necesitan el servidor; lo que ya estaba guardado no se pierde.

---

### 4.19 Dudas frecuentes del cajero

**El punto de venta me pide abrir la caja.**
No tienes un turno abierto. Escribe el fondo de caja y toca **Enviar** (4.3).

**El botón Validar está apagado.**
El pago todavía no cubre el total, o se registró de más con tarjeta o transferencia. Revisa las líneas del pago (4.6).

**Elegí mal el método de pago y no he validado.**
Toca la **×** de esa línea y elige el método correcto.

**El cliente perdió su factura.**
Reimprímela desde **Órdenes** (4.9).

**El arqueo me da faltante.**
Vuelve a contar los billetes y revisa los comprobantes y los retiros sin registrar. Si sigue, escribe el motivo y avisa al supervisor (4.13).

**Grabé el arqueo y se cerró el turno.**
Estaba elegido **Arqueo de Cierre**. Para seguir cobrando, abre un turno nuevo (4.3).

#### Al terminar el turno

1. Entrega el dinero, los comprobantes y el arqueo impreso a tu supervisor.
2. En el escritorio, toca el círculo con tus iniciales y luego **Log out** para cerrar sesión.

---

## 5. Perfil rol cajero de mostrador

Es un cajero que vende directo, sin mesa: por ejemplo, en un mostrador o en pedidos para llevar.

1. Abre el punto de venta. La cuenta aparece como **Venta directa**.
2. Agrega los productos y elige la modalidad (**Para llevar**, por ejemplo).
3. Pulsa **Comandar** si el pedido pasa por cocina.
4. Pulsa **Pago** y cobra igual que en la [sección del cajero](#46-la-pantalla-de-pago).

El cajero de mostrador no abre cuentas en mesas ni asigna mesas: el sistema no se lo permite.

---

## 6. Perfil rol gerente o supervisor

El usuario con el perfil **Supervisor de Restaurante** supervisa el servicio, organiza el salón, mantiene el menú y revisa el funcionamiento de la caja y la cocina. Trabaja en la sucursal que el administrador le ha asignado.

### 6.1 Iniciar sesión y conocer el escritorio

1. Abre LEAF Restaurante e inicia sesión con el correo y la contraseña de tu cuenta.
2. En el escritorio, selecciona **Restaurante**. Encontrarás las opciones de operación diaria, catálogos y configuración.

![Escritorio del supervisor con los accesos de operación diaria y catálogo](../restaurant/public/images/manual/supervisor/01-escritorio.png)

| Opción | Para qué sirve |
| :--- | :--- |
| **Dashboard** | Supervisar ventas, ocupación de mesas y pedidos de cocina. |
| **Punto de venta**, **Cuentas** y **Nueva cuenta** | Atender cuentas, supervisar pedidos, comprobar su cobro y facturación o comenzar una orden nueva. |
| **Mesas**, **Mapa de mesas**, **Meseros** y **Áreas** | Organizar el salón, su distribución y consultar al personal de servicio. |
| **Comandas**, **Cocina KDS** y **Etapas de preparación** | Organizar la preparación y el seguimiento de los pedidos. |
| **Productos y platillos**, **Categorías y subcategorías** y **Precios de productos** | Mantener el catálogo de venta y sus precios. |
| **Denominaciones de efectivo**, **Métodos de pago** y **Bancos** | Organizar el conteo de efectivo y mantener los registros de métodos de cobro y bancos. |
| **Clientes** | Consultar y registrar los clientes del restaurante. |
| **Reportes** y **Configuración** | Consultar resultados y crear o configurar las cajas. |
| **Alertas de Telegram** | Administrar las alertas de caja. |
| **Manual de usuario** | Consultar esta guía durante el trabajo. |

En el menú público del escritorio también encontrarás **Inicio**, **Contabilidad**, **Compras**, **Ventas**, **Almacén**, **Usuarios**, **Sitio web**, **Manufactura** y **Soporte**. Las herramientas disponibles dentro de cada espacio dependen de tus permisos.

### 6.2 Punto de venta: supervisar y atender cuentas

**Para qué sirve:** supervisar la atención del salón, apoyar al mesero o cajero cuando sea necesario y comprobar que los pedidos, pagos y facturas se registren correctamente.

#### Conocer las pantallas del punto de venta

1. En **Restaurante → Operación diaria**, pulsa **Punto de venta**. **Nueva cuenta** también te lleva a esta herramienta para empezar una orden.
2. Revisa la empresa, sucursal y caja que aparecen en el encabezado. Si tienes que cobrar, selecciona tu Perfil de Punto de Venta y abre el turno con el fondo real de caja cuando el sistema lo solicite.
3. Usa las pestañas de la barra superior para cambiar de actividad.

![Barra superior compartida del punto de venta](../restaurant/public/images/manual/mesero/pv-01-barra-superior.webp)

| Opción | Qué hace |
| :--- | :--- |
| **Mesas** | Consulta las áreas, su ocupación y las mesas disponibles u ocupadas. Pulsa una mesa para abrir su cuenta. |
| **Caja** | Muestra el menú, la cuenta activa, sus platillos, importes y acciones. |
| **Órdenes** | Localiza las cuentas abiertas, consulta su detalle y retoma una orden. |
| **Buscar producto** | Localiza un platillo por su nombre. Los grupos del menú permiten filtrar por categoría. |
| **Cocina KDS** | Permite abrir el monitor de preparación y seguir los pedidos del restaurante. |
| **Menú ☰** | Reúne las opciones generales, las operaciones de caja disponibles para tu perfil y el manual de usuario. |

#### Abrir una mesa y atender un pedido

![Vista de las mesas durante la operación](../restaurant/public/images/manual/mesero/pv-05-mapa-de-mesas.webp)

1. Selecciona un área y toca una mesa disponible. Indica los invitados y los datos de la cuenta que solicite la pantalla. Para atender un pedido sin mesa, usa **+ Nueva orden** y elige la modalidad correspondiente.
2. En **Caja**, selecciona la categoría y toca cada platillo que pida el cliente. Ajusta sus opciones, cantidades y notas antes de enviar.
3. Selecciona el cliente si corresponde y verifica la modalidad, el subtotal, los impuestos, la propina y el total que muestra el sistema.
4. Pulsa **Enviar** para comunicar el pedido a cocina o **Comandar** para dirigirlo a las estaciones configuradas. Si se muestran varias estaciones, elige una o **Comandar todo**.
5. Abre **Cocina KDS** para seguir la preparación. Puedes regresar a **Órdenes** y abrir la misma cuenta para agregar un pedido adicional.

![Menú de platillos y cuenta activa](../restaurant/public/images/manual/mesero/pv-02-menu-y-platillos.webp)

![Botones de la cuenta y teclado numérico](../restaurant/public/images/manual/mesero/pv-04-botones-y-teclado.webp)

| Elemento | Qué hace |
| :--- | :--- |
| **Cliente** | Busca y selecciona al cliente de la cuenta. |
| **Nota** | Agrega instrucciones de preparación al platillo seleccionado. |
| **Modalidad** | Cambia entre Comer en el local, Para llevar o Entrega. |
| **Cant.** | Permite cambiar la cantidad de un platillo con el teclado numérico. |
| **%** y **Precio** | Permiten aplicar descuentos o cambios de precio cuando la caja y los permisos lo admiten. |
| **⌫** | Borra la última cifra escrita o quita la línea seleccionada, respetando la autorización que corresponda. |
| **Vaciar cuenta** | Permite quitar platillos, aplicando las restricciones para los que ya se enviaron a cocina. |
| **Comandar** | Abre la impresión por estaciones y muestra los platillos que faltan por comandar. |
| **Acciones ⋮** | Abre las herramientas adicionales de la cuenta. |

#### Supervisar cambios en una cuenta

![Acciones disponibles durante el cobro y la supervisión](../restaurant/public/images/manual/cajero/cj-20-acciones-cajero.webp)

| Acción | Cuándo utilizarla |
| :--- | :--- |
| **Precuenta** | Revisar e imprimir el consumo antes de cobrar. |
| **Propina** | Revisar o ajustar el servicio sugerido antes del pago. |
| **Invitado** | Actualizar el número de comensales. |
| **Dividir** | Separar los platillos y cantidades que pagará cada cliente. |
| **Transferir / Fusionar** | Cambiar la cuenta de mesa o unirla con otra cuenta activa. |
| **Transferir comida** | Mover únicamente algunos platillos a otra cuenta. |
| **Definir nombre de la orden** | Identificar la cuenta mediante un nombre fácil de reconocer. |
| **Lista de precios** | Elegir otra lista habilitada para la cuenta, si corresponde. |
| **Información** | Consultar información del platillo seleccionado. |
| **Cancelar orden** | Cancelar una cuenta abierta siguiendo las autorizaciones y motivos solicitados por el sistema. |

Para dividir una cuenta, selecciona los platillos, indica las cantidades y confirma **Dividir orden**. Luego localiza ambas cuentas en **Órdenes**. Para transferir, comprueba la mesa o cuenta de destino antes de confirmar. Revisa los platillos y el total después de cada operación.

![División de los platillos de una cuenta](../restaurant/public/images/manual/mesero/18-dividir-cuenta.webp)

#### Revisar el cobro y la facturación

1. Cuando la cuenta esté lista, imprime la **Precuenta** si el cliente la solicita. Si vas a cobrar personalmente, confirma que tienes un turno de caja abierto.
2. Abre la orden desde **Órdenes** o **Mesas**, verifica sus platillos y pulsa **Pago**.
3. Revisa el cliente, los datos de **Recibo/Factura**, la propina y cualquier descuento autorizado antes de registrar los métodos de pago.
4. En efectivo exacto, toca **Efectivo**. Si el cliente entrega más, escribe primero la cantidad recibida y después toca **Efectivo**; revisa el cambio.
5. Para tarjeta o transferencia, confirma primero el pago. Para un pago mixto, escribe el importe del primer método, selecciónalo y aplica los demás al saldo pendiente.
6. Cuando el total esté cubierto, pulsa **Validar**. Revisa la pantalla de **Importe pagado** y el número de factura. Puedes imprimirla o compartirla por los canales habilitados en la caja.

![Pantalla de pago y métodos disponibles](../restaurant/public/images/manual/cajero/cj-05-pantalla-de-pago.webp)

![Ejemplo de pago mixto](../restaurant/public/images/manual/cajero/cj-08-pago-mixto.webp)

![Confirmación del importe pagado](../restaurant/public/images/manual/cajero/cj-13-importe-pagado.webp)

**Resultado:** la orden queda facturada cuando el cobro termina correctamente. Consulta su factura desde **Cuentas** y confirma que la mesa haya quedado disponible cuando corresponda.

#### Controlar la caja durante el turno

Desde el menú **☰** del punto de venta puedes acceder a las operaciones de caja que estén habilitadas para tu usuario.

- **Apertura:** registra el fondo real por método de pago y verifica la caja y sucursal seleccionadas.
- **Entrada y salida de efectivo:** registra el importe y el motivo de cada movimiento del turno.
- **Arqueo:** cuenta el efectivo, registra los comprobantes de los demás métodos y compara el total contado con el total del sistema.
- **Cierre de caja:** revisa la apertura, los cobros, los movimientos, las diferencias y el conteo final antes de confirmar el cierre. Revisa el ticket de cierre si necesitas dejar constancia del resultado.

![Arqueo de caja con las denominaciones de efectivo](../restaurant/public/images/manual/cajero/cj-27-arqueo-de-caja.webp)

> **Importante:** utiliza el PIN de supervisor y registra el motivo cuando autorices una operación de otro usuario. Si existe una diferencia de caja, revisa los movimientos y los comprobantes antes de confirmar el cierre.

---

### 6.3 Cuentas: consultar el historial de órdenes

**Para qué sirve:** dar seguimiento a las cuentas en curso, facturadas y canceladas, conocer quién las atendió y verificar su consumo y cobro.

1. Entra en **Restaurante → Cuentas**.
2. Utiliza los filtros por identificador, nombre, estado, modalidad, área, mesa, cliente o mesero. Pulsa **Filtrar** para combinar criterios y el icono del embudo de limpieza para retirarlos.
3. Busca la fila de la cuenta y pulsa su nombre. Revisa su estado y el total antes de abrirla en el punto de venta.

![Listado de cuentas del restaurante](../restaurant/public/images/manual/mesero/cu-01-lista-de-cuentas.webp)

| Estado | Qué significa |
| :--- | :--- |
| **En curso** | La cuenta sigue abierta y puede atenderse en el punto de venta. |
| **Facturada** | La cuenta tiene una factura asociada. Consulta sus datos en Pagos. |
| **Cancelada** | El servicio se canceló. Consulta el motivo y el historial disponible. |

![Ficha de una cuenta del restaurante](../restaurant/public/images/manual/mesero/cu-02-detalles.webp)

| Pestaña o botón | Qué revisar |
| :--- | :--- |
| **Detalles** | Modalidad, estado, área, mesa, sucursal, invitados, cliente, RTN y mesero. |
| **Productos** | Cantidades, precios, importes, impuestos, propina y total. |
| **Pagos** | Precuenta y factura de venta, cuando ya fueron generadas. |
| **Información adicional** | Caja, turno, empresa, cajero, moneda, lista de precios y datos de cocina. |
| **Nota para el cliente** | Mensaje que acompaña la factura y referencia interna. |
| **Historial** | Cambios registrados en la cuenta y su autor. |
| **Abrir en Punto de Venta** | Regresa al POS para continuar la operación de una cuenta que pueda atenderse. |
| **Impresión** | Permite consultar e imprimir la cuenta o precuenta. |

![Detalle de productos y total](../restaurant/public/images/manual/mesero/cu-03-productos.webp)

![Datos de pagos y facturación](../restaurant/public/images/manual/mesero/cu-04-pagos.webp)

> **Importante:** utiliza el punto de venta para cambiar o cobrar una orden abierta. En la ficha de cuentas puedes revisar su información y el historial de la operación.

---

### 6.4 Mesas: consultar, crear y actualizar mesas

**Para qué sirve:** registrar cada mesa del restaurante, conocer a qué área pertenece, cuántas personas admite y cuál es su estado operativo.

#### Consultar el listado de mesas

1. En el escritorio **Restaurante**, pulsa **Mesas**.
2. Se abre la lista **Mesa del restaurante** con las mesas que tienes permiso de consultar.

![Listado de mesas del restaurante y filtros disponibles](../restaurant/public/images/manual/supervisor/02-listado-mesas.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Agregar Mesa del restaurante** | Abre un formulario en blanco para crear una mesa. |
| **Identificador, Área, Sucursal, Número de mesa y Estado** | Filtros rápidos para localizar mesas concretas. |
| **Filtrar** y el embudo de limpieza | Permiten combinar criterios de búsqueda y retirar los filtros aplicados. |
| **Orden de visualización** | Permite ordenar la lista según el criterio seleccionado. |
| **List View** | Selector de la vista de los registros. |
| **Actualizar** (flecha circular) | Vuelve a consultar la lista. |
| **⋯** | Muestra las acciones adicionales disponibles en la lista según tus permisos. |
| **Asignado a**, **Creado por** y **Etiquetas** | Filtros adicionales del escritorio. **Guardar Filtro** guarda una combinación para volver a usarla. |
| **Casilla y corazón** | La casilla selecciona registros y el corazón permite marcarlos como favoritos. |
| **Fila de la mesa** | Muestra número, estado, área, sucursal, asientos y forma. Pulsa el número para abrir el registro. |
| **Conteo** | Indica las mesas mostradas del total encontrado, por ejemplo 20 de 29. |

#### Crear una mesa

1. Pulsa **Agregar Mesa del restaurante** (arriba a la derecha).
2. En el formulario, busca y selecciona el **Área** a la que pertenece la mesa. La **Sucursal** se completa con la sucursal de esa área.
3. Escribe un número o código de mesa, indica los asientos y selecciona la forma y el estado.
4. Completa el orden, color y observaciones cuando correspondan. Verifica los campos marcados con asterisco.

![Formulario de creación de una mesa con datos de ejemplo](../restaurant/public/images/manual/supervisor/03-nueva-mesa.png)

| Campo | Qué significa y cómo llenarlo |
| :--- | :--- |
| **Área** | Salón, terraza, jardín u otro espacio que ya se registró. Busca su nombre y selecciónalo. |
| **Sucursal** | Local al que pertenece el área. El sistema la obtiene automáticamente del área seleccionada. Para otra sucursal, selecciona un área de esa sucursal. |
| **Número de mesa** | Identificación física de la mesa, por ejemplo 8 o T-2. Debe ser única dentro de su área. |
| **Asientos** | Cantidad de personas que puede atender la mesa. Introduce un número entero mayor que cero. |
| **Forma** | Cuadrada, rectangular, redonda, ovalada o una representación de cancha, según el diseño del establecimiento. |
| **Estado** | Disponible, Ocupada, Reservada o Inactiva, según su situación operativa. Una mesa nueva que está libre normalmente se registra como Disponible. |
| **Orden de visualización** | Número para organizar la mesa dentro del área. |
| **Color** | Color identificador de la mesa. Pulsa la muestra para elegir otro si necesitas distinguirla visualmente. |
| **Observaciones** | Información complementaria, por ejemplo una referencia de ubicación o una característica especial. |

5. Pulsa **Guardar**. Si se señala un campo incorrecto, corrígelo y vuelve a guardar.
6. Regresa mediante **Mesa del restaurante**, en la ruta superior, y utiliza los filtros por área o número para localizar el registro recién creado.

**Resultado:** la mesa queda registrada y disponible para organizarla en el mapa del área. Puedes abrirla desde su fila para consultar o modificar sus datos. En su ficha también tienes los accesos **Abrir mapa de mesas** y **Ver área**.

| Estado | Significado |
| :--- | :--- |
| **Disponible** | Mesa libre para la atención. |
| **Ocupada** | Mesa que se está utilizando. |
| **Reservada** | Mesa identificada en ese estado para la operación. |
| **Inactiva** | Mesa temporalmente fuera de servicio. |

> **Importante:** durante una atención, verifica las cuentas abiertas de una mesa antes de modificar su estado. El punto de venta gestiona la disponibilidad conforme avanza el servicio.

---

### 6.5 Mapa de mesas: diseñar la distribución del restaurante

**Para qué sirve:** representar en pantalla el salón tal como está en el local, colocando mesas, sillas, decoración y fondos para que el personal identifique fácilmente las ubicaciones.

#### Abrir el editor y seleccionar el área

1. Entra en **Restaurante → Mapa de mesas**.
2. Selecciona un área en la lista desplegable y activa **Editor del mapa**.
3. Observa el plano y los contadores de mesas disponibles, ocupadas y reservadas.

![Editor del mapa con mesas, sillas, decoración y controles de diseño](../restaurant/public/images/manual/supervisor/04-editor-mapa.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Contadores de estados** | Indican cuántas mesas del área están disponibles, ocupadas o reservadas. |
| **Editor del mapa** | Muestra las herramientas de edición del plano. |
| **Vista operativa** | Muestra la distribución para consultar los estados de las mesas durante el servicio. Una mesa vinculada permite acceder a las opciones operativas que estén autorizadas. |
| **Configurar área** | Abre la ficha del área seleccionada. Entre paréntesis indica el número de mesas que pertenecen al área. |
| **Catálogo de mesas** | Abre el listado de registros de mesas filtrado por el área seleccionada. |
| **Selector de área** | Permite elegir otro espacio del restaurante. |
| **+ Nuevo** | Acceso directo al formulario Nueva área para registrar un espacio. |
| **Agregar elemento** | Abre el catálogo de mesas, sillas, decoración y fondos. |
| **Ancho** y **Alto** | Ajustan las dimensiones visuales del elemento seleccionado en el plano. |
| **Rotación** | Cambia la orientación del elemento seleccionado. |
| **Limpiar** | Quita todos los elementos visuales del plano después de que confirmes la operación. |
| **Guardar** | Registra los cambios del diseño del área seleccionada. |
| **Área activa, Sucursal y Fondo** | Identifican el plano y el acabado del piso que estás editando. |

#### Agregar elementos al mapa

Pulsa **Agregar elemento** para abrir el catálogo. Elige una de sus cuatro categorías.

| Categoría | Qué permite agregar |
| :--- | :--- |
| **Mesas** | Cuadradas, redondas, rectangulares, ovaladas y representaciones de canchas. Cada mesa visual puede asociarse con un registro real del área. |
| **Sillas** | Silla de comedor, butaca roja y taburete naranja, entre las opciones del catálogo. Representan visualmente el mobiliario. |
| **Decoración** | Plantas, muros, puertas abatibles, señalización de baños y etiquetas de zona para representar la distribución física. |
| **Fondos** | Cambia el acabado visual del piso para el área. Para usar una imagen propia, primero cárgala desde la ficha del área. |

1. Selecciona el artículo que quieres agregar. Aparecerá en el plano, seleccionado para que puedas colocarlo.
2. Arrástralo hasta su ubicación. Si necesitas ajustar elementos ya colocados, pulsa su círculo de selección. El borde de selección indica cuál estás editando.
3. Cambia **Ancho** y **Alto** si hace falta. Estos controles alteran el tamaño de la figura dentro del diseño; la capacidad de comensales se configura en el registro de la mesa.
4. Usa las flechas de **Rotación** para orientar el objeto a izquierda (270°), arriba (0°), abajo (180°) o derecha (90°). El deslizador permite elegir un ángulo más preciso.
5. Repite con las demás mesas, muebles y elementos decorativos.

#### Vincular una mesa con su posición

1. Agrega una figura desde la categoría **Mesas** y colócala en el lugar correspondiente.
2. Pulsa el botón **Asignar mesa** de la figura. Si ya está vinculada, el botón muestra su número, asientos y estado.
3. En **Seleccionar mesa del área o crear nueva**, elige una mesa existente que esté disponible para vincular o selecciona **Crear una mesa nueva para esta posición**.
4. Si creas una mesa nueva, completa su número, capacidad y estado. La forma corresponde al tipo de mesa visual elegido.
5. Pulsa **Asignar a esta ubicación** y verifica que aparezca la etiqueta identificadora sobre la mesa.
6. Pulsa **Guardar** en el editor para registrar el plano.

**Resultado:** la posición queda asociada a la mesa utilizada por el punto de venta. El personal puede identificarla por su número y estado.

#### Corregir y guardar el diseño

El botón rojo de papelera de cada objeto permite quitarlo del mapa después de confirmar. **Limpiar** permite retirar todas las figuras de una vez y comenzar otro diseño. Ambas operaciones modifican el plano visual; para eliminar definitivamente un registro de mesa se utilizan las acciones de gestión de mesas.

Cuando termines, pulsa **Guardar**. Comprueba el indicador **Diseño sincronizado** en la parte inferior y cambia a **Vista operativa** para revisar el resultado. Si el indicador muestra **Cambios pendientes de guardar**, guarda antes de salir o cambiar de área.

---

### 6.6 Áreas: organizar los espacios del restaurante

**Para qué sirve:** definir los salones, terrazas, barras y jardines por sucursal, su capacidad estimada, el tipo de espacio y su distribución de mesas.

#### Consultar las áreas creadas

1. Selecciona **Restaurante → Áreas**.
2. En la **Vista de tarjetas**, observa los espacios disponibles para tu usuario. Cada tarjeta muestra nombre, sucursal, capacidad, icono y estado.
3. Usa **Buscar área o sucursal** para encontrar un espacio. Pulsa su tarjeta para abrir la ficha y revisar o modificar su información.

![Listado de áreas en vista de tarjetas](../restaurant/public/images/manual/supervisor/05-listado-areas.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Agregar Área** | Abre el formulario para crear un espacio nuevo. |
| **Vista de tarjetas** | Presenta las áreas como tarjetas con su información principal. |
| **Buscar área o sucursal** | Filtra las tarjetas por lo que escribas. |
| **Actualizar** | Vuelve a consultar las áreas. |
| **⋯** y filtros laterales | Acciones y criterios adicionales de consulta que estén disponibles. |

#### Crear un área

1. Pulsa **Agregar Área**. Aparecerá la pantalla **Nueva área**, con el estado Sin guardar.
2. Completa los datos de **Información del área** y comprueba la vista previa del piso.

![Formulario Nuevo área antes de guardar y sección de mesas vinculadas](../restaurant/public/images/manual/supervisor/06-nueva-area.png)

| Campo | Qué significa |
| :--- | :--- |
| **Nombre del área** | Nombre para reconocer el espacio, por ejemplo Terraza o Salón principal. |
| **Sucursal** | Local al que pertenece. Si es la oficina principal, selecciona el registro de sucursal que represente ese establecimiento. |
| **Capacidad estimada (personas)** | Aforo total aproximado del área, expresado como un número entero mayor que cero. |
| **Estado** | Activa para un área en funcionamiento o Inactiva para un espacio que se deja fuera de operación. |
| **Tipo de espacio (icono)** | Terraza, Salón, Barra o Jardín. Identifica visualmente el espacio en el listado. |
| **Fondo del piso en el mapa** | Apariencia del plano, por ejemplo Madera cálida. Si eliges Imagen propia, puedes subir una foto o plano en JPG, PNG o WEBP. |
| **Orden de visualización** | Controla la posición en el listado. Los números menores aparecen primero. |
| **Descripción u observaciones** | Explicación opcional de hasta 500 caracteres para identificar las características o el uso del espacio. |

3. Pulsa **Guardar área**. Los campos con asterisco son obligatorios.
4. Verifica que el indicador cambie a **Guardada**. El sistema habilita las opciones para diseñar el plano y agregar mesas.

> **Nota:** puedes pulsar **Cancelar** o la flecha de regreso si quieres salir del formulario. Guarda los datos antes de abandonar la ficha cuando desees conservarlos.

#### Consultar un área guardada y sus mesas vinculadas

![Ejemplo de un área guardada, su plano y las mesas vinculadas](../restaurant/public/images/manual/supervisor/07-area-guardada.png)

En la ficha de un área guardada dispones de las siguientes herramientas.

| Elemento | Qué hace |
| :--- | :--- |
| **Plano de mesas del área** | Vista previa de las mesas vinculadas, su distribución y disponibilidad. |
| **Diseñar en Mapa de Mesas**, **Mapa de mesas** y **Abrir mapa de mesas** | Accesos al editor del mapa de esta misma área. |
| **Mesas vinculadas** | Muestra las mesas que pertenecen al área con su código, capacidad, tipo y estado. |
| **Agregar mesa** | Abre una ventana para crear una mesa vinculada automáticamente a esta área. Se habilita después de guardar el área. |
| **Editar** | Modifica el número, capacidad, forma, estado, color u observaciones de una mesa. |
| **Papelera** | Solicita confirmación para eliminar el registro de la mesa, sujeto a las reglas del sistema. |
| **Guardar área** | Guarda los cambios de información del área. |

Para agregar una mesa desde aquí, pulsa **Agregar mesa**, completa el número o código, capacidad, forma, estado y los datos opcionales. Pulsa **Crear mesa** y verifica que aparezca en la tabla. Si una mesa ya existe y pertenece a esta área, se muestra automáticamente en Mesas vinculadas. Puedes colocarla en el plano mediante **Asignar mesa** en el editor.

**Resultado:** el área queda disponible en el listado y en el selector del mapa, con sus mesas vinculadas. Regresa a Áreas y búscala por nombre o sucursal para comprobar el registro.

---

### 6.7 Comandas: configurar estaciones de cocina e impresión

**Para qué sirve:** organizar los destinos de preparación del restaurante. Mediante los grupos de artículos puedes dirigir bebidas, platos fuertes y otras categorías a la barra, cocina o estación que corresponda.

#### Consultar las comandas configuradas

1. En el escritorio **Restaurante**, pulsa **Comandas**.
2. Utiliza **Buscar comanda o sucursal** para localizar una estación configurada.

![Listado de comandas con sucursal, impresora, grupos y estado](../restaurant/public/images/manual/supervisor/08-listado-comandas.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Agregar Comanda** | Abre una ventana de configuración para crear una estación. |
| **Comanda** | Nombre descriptivo de la estación que recibirá los pedidos. |
| **Sucursal** | Local en el que trabaja la estación. |
| **Impresora** | Destino de impresión o modalidad configurada para esa estación. |
| **Grupos asignados** | Categorías de platillos y productos que recibe. |
| **Estado** | Indica si la comanda está Activa o Inactiva. |
| **Editar** | Abre la configuración de una comanda existente. |
| **20, 100, 500, 2500** | Cantidad de registros que se pueden mostrar por página. |
| **Actualizar** y **⋯** | Recargan la lista y muestran las acciones adicionales disponibles, respectivamente. |

#### Crear una comanda

1. Pulsa **Agregar Comanda**. Se abrirá la ventana **Nueva comanda**.
2. Escribe el nombre o descripción y selecciona la sucursal. Comprueba la casilla Activa.
3. Configura la modalidad de impresión y los ajustes de la estación.

![Ventana Nueva comanda con datos generales, impresora y grupos](../restaurant/public/images/manual/supervisor/09-nueva-comanda.png)

| Campo | Qué significa |
| :--- | :--- |
| **Nombre o descripción de la comanda** | Nombre que reconocerá el equipo, por ejemplo Cocina general o Barra de bebidas. |
| **Sucursal** | Local al que pertenece esa estación. |
| **Activa** | Habilita la estación para la operación. Desmárcala si se encuentra fuera de servicio. |
| **¿Dónde se imprime?** | Elige cómo se enviará el ticket de cocina a la estación. |
| **Imprimir automáticamente al pulsar Enviar** | Permite solicitar la impresión de esa estación al enviar los platillos desde el punto de venta. |
| **Ancho de papel** | 80 mm o 58 mm, según el rollo de papel de la impresora. |
| **Imprimir el logo de la empresa** | Incluye el logo registrado en la empresa en el ticket de cocina. Conviene elegir un diseño pequeño y de buen contraste. |
| **Imprimir los componentes de la receta** | Incluye debajo del platillo los componentes de su receta y las cantidades según lo pedido, cuando corresponda. |

El selector de impresión ofrece estas alternativas.

| Modalidad | Cuándo usarla |
| :--- | :--- |
| **Impresora de esta computadora** | Cuando se imprime desde el equipo que atiende. Se abre la ventana de impresión para elegir una impresora instalada. |
| **Impresora de red (IP)** | Para enviar el ticket a la impresora térmica de una estación conectada a la red del restaurante. Aparecen los campos **Dirección IP de la impresora** y **Puerto de la impresora**. Usa los valores de su configuración real; el puerto habitual es 9100. |
| **Solo pantalla de cocina (sin imprimir)** | Cuando el destino trabaja con el monitor de cocina y no requiere un ticket impreso. |

#### Asignar los grupos y guardar

1. En **Grupos asignados**, escribe el nombre de una categoría en **Buscar grupo**.
2. Marca las casillas de los grupos de platillos que recibirá esa estación. Por ejemplo, selecciona Entradas y Platos fuertes para cocina, o Bebidas para barra, si esos grupos existen en tu catálogo.
3. Revisa el contador de grupos seleccionados. Puedes asignar un mismo grupo a varias comandas si debe llegar a más de un destino.
4. Pulsa **Guardar** para registrar la comanda. Si quieres salir sin registrar la configuración, pulsa **Cancelar** o cierra la ventana.
5. Regresa al listado de Comandas y verifica su nombre, sucursal, modalidad de impresión, grupos asignados y estado.

> **Importante:** la selección de grupos es exacta. Marcar un grupo padre no marca automáticamente sus subgrupos. Selecciona expresamente cada grupo que debe recibir la estación.

**Resultado:** la comanda queda configurada. Al utilizar **Enviar** o **Comandar** en el punto de venta, los pedidos de esa sucursal podrán dirigirse a las estaciones activas que correspondan con sus grupos asignados. Comprueba una orden de demostración para confirmar que llega al destino esperado.

---

### 6.8 Meseros: consultar y registrar al personal

**Para qué sirve:** consultar, registrar y actualizar al personal de servicio del restaurante. Entra desde **Restaurante → Meseros**. Se abre el formulario y listado estándar de empleados de LEAF ERP con la designación Mesero, limitado por las empresas y sucursales autorizadas para tu cuenta.

#### Consultar el listado de meseros

![Listado de empleados filtrado por el puesto Mesero](../restaurant/public/images/manual/supervisor/10-listado-meseros.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Agregar Empleado** | Abre el formulario estándar para registrar un mesero nuevo. |
| **Identificador, Nombre completo y Departamento** | Permiten buscar un empleado por sus datos. |
| **Filtrar** | Muestra y ajusta los criterios de búsqueda. Al entrar desde Meseros, se filtra por el puesto Mesero y los estados operativos. |
| **Nombre completo, Estado, Puesto e Identificador** | Muestran la información principal de cada empleado. Pulsa su nombre para abrir y editar la ficha. |
| **List View, Actualizar y ⋯** | Cambian la vista, recargan la lista y muestran las acciones adicionales autorizadas. |
| **Asignado a, Creado por y Etiquetas** | Filtros adicionales que puedes combinar y guardar. |
| **20, 100, 500, 2500** | Ajustan cuántos registros se muestran por página. |

#### Crear un mesero

1. Pulsa **Agregar Empleado** y abre la pestaña **Overview** (información general).
2. Completa los datos personales obligatorios, los detalles de la compañía y el puesto **Mesero**. Los campos marcados con un asterisco son obligatorios.

![Formulario Nuevo Empleado con la sección Acceso POS Restaurante](../restaurant/public/images/manual/supervisor/11-nuevo-empleado.png)

| Campo | Qué significa |
| :--- | :--- |
| **Secuencia** | Serie utilizada para generar el identificador único del empleado. |
| **Primer nombre, Segundo nombre y Apellido** | Datos con los que se identificará al mesero. El primer nombre es obligatorio. |
| **Género** | Registro de género disponible en el sistema. |
| **Fecha de nacimiento** | Fecha de nacimiento del empleado. |
| **Saludo** | Tratamiento opcional de cortesía. |
| **Fecha de ingreso** | Día en que el empleado comenzó a trabajar. |
| **Estado** | Activo, Inactivo, Suspendido o Retirado, según su situación. Un mesero que atiende el restaurante debe estar activo. |
| **Compañía** | Empresa para la que trabaja el mesero. |
| **Puesto** | Selecciona Mesero. Este puesto identifica al personal de servicio en el listado del restaurante. |
| **Sucursal** | Local donde trabaja el mesero. Selecciona la que corresponda. |
| **Departamento** | Departamento al que pertenece, cuando esté configurado. |
| **Enviar informes a** | Empleado responsable de supervisarlo, si corresponde. |
| **Número de empleado** | Identificación interna adicional que maneja la empresa. |
| **Detalles de usuario** | Despliega los datos de vinculación con una cuenta de acceso existente. Si necesita una cuenta nueva, coordina su creación y la asignación del perfil con el administrador. |

El formulario también contiene las pestañas **Joining** (ingreso laboral), **Dirección y Contactos**, **Attendance & Leaves** (asistencia y permisos), **Salario**, **Personal**, **Profile** (perfil) y **Salir** (información de salida laboral). Úsalas para mantener los datos que correspondan al expediente; la configuración de atención del restaurante se concentra en el puesto, la sucursal y el acceso al POS.

#### Acceso POS Restaurante y PIN

3. En **Acceso POS Restaurante**, localiza el campo **PIN / Clave POS Restaurante** e introduce la clave que utilizará ese empleado.

| Elemento | Qué hace |
| :--- | :--- |
| **PIN / Clave POS Restaurante** | Permite identificar al empleado al desbloquear sus cuentas en el punto de venta cuando el sistema solicita el PIN. Se guarda protegido. |
| **Crear usuario** | Permite iniciar la creación de una cuenta de acceso cuando se tienen los permisos correspondientes. El administrador asigna el perfil y las restricciones de acceso. |

El PIN de un mesero permite identificarlo y desbloquear las cuentas que le corresponden. Si la cuenta de un empleado tiene el rol de supervisor autorizado, su PIN también permite aprobar operaciones que requieren supervisión. El permiso de autorización depende del rol del usuario vinculado al empleado.

4. Pulsa **Guardar**. Si faltan datos obligatorios, complétalos y vuelve a guardar.
5. Regresa al listado de Meseros, busca su nombre y comprueba su identificación, puesto y estado. Puedes abrir la ficha posteriormente para actualizar sus datos o cambiar el PIN.

**Resultado:** el mesero queda registrado con su información laboral y configuración de acceso al punto de venta. Para operar con usuario propio, debe tener una cuenta vinculada con los permisos correspondientes.

> **Importante:** cada empleado utiliza su propio PIN. No compartas el PIN del supervisor con otros usuarios ni lo incluyas en las capturas del manual.

---

### 6.9 Cocina KDS: supervisar y configurar la preparación

**Para qué sirve:** conocer el progreso de los pedidos, identificar demoras y organizar las pantallas donde trabaja el personal de cocina.

1. Entra en **Restaurante → Cocina KDS** o desde el icono de cocina en el punto de venta.
2. Revisa las pantallas configuradas, los pedidos en progreso y el tiempo promedio. Selecciona **Pantalla de preparación** en la estación que quieres supervisar.

![Pantallas de cocina disponibles](../restaurant/public/images/manual/mesero/07-pantallas-de-cocina.webp)

![Monitor de preparación de pedidos](../restaurant/public/images/manual/mesero/kd-01-pantalla-de-preparacion.webp)

| Elemento | Qué hace |
| :--- | :--- |
| **Todas, Preparación, Entrega y Completado** | Filtran los pedidos por etapa. Los nombres dependen de la configuración de la pantalla. |
| **Tarjeta del pedido** | Indica número de orden o mesa, platillos, opciones, notas y el tiempo transcurrido. |
| **Temporizador** | Permite identificar pedidos que superan el tiempo esperado de preparación. |
| **Platillos** | Al marcar un platillo preparado, se actualiza su progreso. Completa los platillos de la tarjeta según el trabajo real de la cocina. |
| **Regresar a etapa anterior** | Corrige el avance de un pedido cuando corresponde y tu usuario está autorizado. |
| **Filtros, Modo oscuro y Cerrar** | Ajustan la consulta, la apariencia o permiten salir de la pantalla. |

El supervisor debe controlar los pedidos demorados, verificar con el equipo cuáles están listos y asegurar el traspaso de los platillos a la mesa. Consulta **Pantalla del estado de la orden** para conocer qué pedidos están en preparación o listos para entregar.

![Pantalla pública de estados de la orden](../restaurant/public/images/manual/mesero/kd-02-estado-de-la-orden.webp)

#### Crear o mantener una pantalla de cocina

1. Entra en **Restaurante → Cocina KDS** y pulsa **Nuevo**.
2. Escribe el nombre de la pantalla, elige las cajas y categorías que muestra y al menos tres **etapas** (por ejemplo, Preparación, Entrega y Completado), con su color y tiempo.
3. Si quieres, activa el retiro automático de pedidos completados después de unos minutos.
4. Guarda.

### 6.10 Manual de usuario del supervisor

**Para qué sirve:** consultar las instrucciones de supervisión, configuración y operación del restaurante mientras trabajas.

1. En **Restaurante → Operación diaria**, pulsa **Manual de usuario**. Si estás en el punto de venta, también puedes abrirlo desde el menú **☰ → Manual de usuario**.
2. Comprueba que el encabezado indique **Perfil rol gerente o supervisor**. El contenido y el índice corresponden a este capítulo.
3. Elige un tema en **Contenido** o escribe en **Buscar en el contenido** para localizar rápidamente una instrucción. Pulsa las capturas para ampliarlas.

![Acceso al manual de usuario desde el menú del punto de venta](../restaurant/public/images/manual/general/g02-manual-punto-de-venta.webp)

**Resultado:** el manual muestra el capítulo de gerente o supervisor, incluyendo los procedimientos de caja, cuentas y cocina adaptados a este perfil. Pulsa **Ir al sistema** o cierra la ventana del manual cuando quieras regresar a tu trabajo.

---

### 6.11 Productos y platillos: gestionar el catálogo de Restaurante

**Para qué sirve:** registrar los artículos vendidos, los ingredientes y el menú del restaurante, decidir cuáles llevan inventario y configurar recetas y opciones para los clientes.

#### Abrir el catálogo y consultar los productos

1. En el escritorio **Restaurante**, baja hasta la sección **Catálogo** y pulsa **Productos y platillos**.

![Sección Catálogo del escritorio de Restaurante](../restaurant/public/images/manual/supervisor/12-catalogo-escritorio.png)

2. Se abre la lista **Producto**, donde puedes consultar los artículos registrados para Restaurante.

![Listado de productos, platillos e ingredientes](../restaurant/public/images/manual/supervisor/13-listado-productos.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Agregar Producto** | Abre el formulario para crear un artículo nuevo. |
| **Identificador, Nombre del artículo y Grupo de Producto** | Filtros para localizar por código, nombre o categoría. |
| **Posee variantes** y **Variante de** | Filtran las familias de productos y sus variantes, cuando existan. |
| **Filtrar** | Muestra el criterio aplicado al catálogo y permite agregar otras condiciones de búsqueda. |
| **Última actualización el** | Criterio de ordenación de los registros. |
| **Nombre del artículo, Estado, Grupo de Productos e Identificador** | Muestran el nombre, disponibilidad, categoría y código de cada producto. Pulsa el nombre para editar la ficha. |
| **List View, Actualizar y ⋯** | Cambian la vista, recargan la lista o muestran las acciones adicionales autorizadas. |
| **Asignado a, Creado por y Etiquetas** | Permiten combinar filtros adicionales. |
| **Conteo** | Indica cuántos productos se muestran del total encontrado. |

#### Crear un producto rápido

1. Pulsa **Agregar Producto**. Se muestra el formulario **Nuevo/a: Producto** con la pestaña **Detalles**.

![Formulario de creación de un producto](../restaurant/public/images/manual/supervisor/14-nuevo-producto.png)

| Campo u opción | Qué significa |
| :--- | :--- |
| **Código del Producto** | Código único que identifica el artículo en el sistema. Usa una referencia fácil de reconocer. |
| **Nombre del artículo** | Nombre que identifica el producto o platillo en el catálogo y en el punto de venta. |
| **Grupo de Productos** | Categoría a la que pertenece, por ejemplo Bebidas, Entradas o Materia prima. |
| **Unidad de Medida (UdM) predeterminada** | Unidad principal del artículo, por ejemplo Nos. para unidades, libras o kilogramos para ingredientes. |
| **Deshabilitado** | Impide utilizar el artículo como producto activo. Déjalo desmarcado si va a estar disponible. |
| **Permitir Elemento Alternativo** | Habilita el uso de artículos alternativos en los procesos de LEAF ERP que admiten sustituciones. |
| **Mantener Stock** | Indica que LEAF ERP debe llevar las existencias y movimientos de inventario de ese mismo artículo. |
| **Posee variantes** | Convierte el artículo en una plantilla con variantes, por ejemplo tamaños o presentaciones. Las ventas utilizan sus variantes concretas. |
| **Incluir artículo en fabricación** | Identifica el artículo para los procesos nativos de fabricación que correspondan. |
| **Stock de apertura** | Cantidad inicial que se registra al crear un producto inventariable cuando se cuenta con la autorización y configuración de almacén necesarias. |
| **Tasa de valoración** | Valor unitario de inventario requerido para valorar las existencias iniciales, cuando corresponda. |
| **Precio de venta estándar** | Precio de venta inicial. Guarda la ficha y confirma la lista de precios utilizada por el punto de venta. |
| **Es activo fijo** | Identifica un bien destinado a gestionarse como activo fijo. Los platillos y los productos de venta habitual normalmente no usan esta opción. |
| **Descripción** | Abre el espacio para agregar información adicional sobre el artículo. |

2. Llena el código, nombre, grupo y unidad de medida. Selecciona las opciones según el tipo de artículo que quieres registrar.
3. Si ya conoces el precio de venta, indícalo en **Precio de venta estándar**. Los demás datos se completan según la operación del restaurante.
4. Pulsa **Guardar**. Una vez guardado, aparece la ficha completa del producto.

#### Producto guardado y herramientas disponibles

![Ficha de un platillo guardado sin inventario propio](../restaurant/public/images/manual/supervisor/15-producto-guardado.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Imagen del artículo** | Permite identificar visualmente el producto. Puedes cargar una imagen desde su ficha mediante el control de imagen o **Adjuntar Archivo** y seleccionarla como imagen del artículo. |
| **Asignado a, Compartido con y Etiquetas** | Organizan el seguimiento del registro según los permisos disponibles. |
| **Ver** y **Acciones** | Abren consultas y operaciones relacionadas con el producto que estén habilitadas. |
| **Duplicar** | Facilita la creación de un artículo nuevo tomando como base la información actual. Verifica el código y los datos antes de guardar la copia. |
| **‹ / ›** | Permiten desplazarse entre registros cuando están disponibles. |
| **Imprimir** y **⋯** | Abren las opciones de impresión y acciones adicionales. |
| **Guardar** | Registra las modificaciones de la ficha. |
| **Sobre entrega / recibo de recibo (%)** | Tolerancia porcentual de entrega o recepción del producto en los flujos que la utilizan. |
| **Sobre la asignación de facturación (%)** | Tolerancia porcentual de facturación cuando el flujo estándar la admite. |

Las pestañas del producto organizan su información según la configuración del artículo.

| Pestaña | Para qué sirve |
| :--- | :--- |
| **Detalles** | Identificación, tipo, imagen y características principales del artículo. |
| **Inventario** | Unidades, conversiones, almacenes, reposición y otros datos de existencias cuando el producto mantiene stock. |
| **Tablero** | Consulta información y documentos relacionados con el artículo, si están disponibles. |
| **Contabilidad** | Configuración contable del artículo para las operaciones estándar que correspondan. |
| **Compras** y **Ventas** | Datos comerciales, unidades y operaciones de compra o venta del artículo. |
| **Impuesto** | Consulta y selección de los impuestos configurados en LEAF ERP para ese producto. |
| **Calidad** | Configuración de inspecciones de calidad cuando aplica. |
| **Manufactura** | Información relacionada con la fabricación, según el tipo de producto. |
| **Restaurante** | Visibilidad en el punto de venta, receta, opciones del cliente y apariencia de la tarjeta del menú. |

**Resultado:** el producto queda registrado. Puedes regresar al listado, buscarlo por código o nombre y continuar su configuración.

#### Completar los datos de contabilidad, compras, ventas e impuestos

Abre el producto guardado y revisa las pestañas que correspondan a su uso. En los datos predeterminados del artículo por compañía puedes configurar el **almacén predeterminado**, la lista de precios, el proveedor, los centros de costo y las cuentas de ingresos y gastos que estén autorizadas para tu empresa.

| Pestaña | Qué revisar |
| :--- | :--- |
| **Contabilidad** | Los datos y cuentas contables predeterminados por compañía que corresponden a las operaciones del artículo, incluidos los almacenes cuando aparecen dentro de los valores predeterminados. |
| **Compras** | Si el artículo se compra, su unidad de compra, proveedor y datos comerciales que correspondan. Por ejemplo, el restaurante compra los ingredientes de una receta. |
| **Ventas** | Si se permite vender el artículo y su unidad de venta. Un platillo del menú debe estar habilitado para la venta y contar con el precio de la lista que utiliza la caja. |
| **Impuesto** | Las plantillas de impuesto del producto que LEAF ERP utiliza al calcular su facturación. |

Para el inventario de Restaurante, revisa también **Restaurante → Configuración** y abre el Perfil de POS correspondiente a la sucursal. La factura del punto de venta utiliza el **Almacén** de ese perfil para los productos o componentes que actualizan existencias. El almacén predeterminado del artículo sirve de referencia en los demás flujos estándar donde corresponda.

Para configurar el impuesto, abre **Impuesto**, agrega la plantilla del producto que la empresa haya configurado y verifica su aplicación, por ejemplo las plantillas de ISV 15 % o ISV 18 % utilizadas por el proyecto. En el caso de bebidas alcohólicas, selecciona la plantilla específica que corresponda a su clasificación fiscal y esté aprobada por el responsable de contabilidad. La clasificación aplicable requiere validación tributaria local.

Pulsa **Guardar** después de revisar la información. Cuando realices una venta de prueba, comprueba el almacén utilizado y los impuestos que calcula la factura. LEAF ERP aplica la configuración de la empresa y del producto al generar el documento.

#### Decidir si el producto debe mantener stock

La opción **Mantener Stock** determina qué artículo controla el inventario. Elige según cómo se prepara y se vende cada producto.

| Caso | Mantener Stock | Configuración |
| :--- | :--- | :--- |
| Ingrediente, empaque o artículo en existencias (harina, carne, botella, bandeja) | Marcado | Registra su unidad de inventario, existencias y movimientos en LEAF ERP. |
| Producto terminado que se almacena y se vende directamente (bebida embotellada) | Marcado | El inventario de ese producto se descuenta en las ventas que actualizan existencias. |
| Platillo que se prepara con ingredientes (hamburguesa o pizza) | Desmarcado | Activa su receta en Restaurante y configura los componentes inventariables que se consumen al facturar. |
| Platillo, servicio o menú sin control de componentes | Desmarcado | Puede venderse mediante su precio sin gestionar existencias del artículo terminado. |

Para un artículo inventariable, las entradas y salidas se registran mediante los documentos de inventario de LEAF ERP, de acuerdo con los permisos del usuario. El Kardex o historial de inventario permite consultar los movimientos. Para un platillo con receta, el consumo se registra sobre los componentes inventariables mediante la factura que actualiza stock.

> **Importante:** define correctamente Mantener Stock desde la creación. LEAF ERP puede impedir cambiar ese indicador o la unidad base cuando ya existen movimientos históricos de inventario.

#### Configurar la pestaña Restaurante

1. Abre el producto y pulsa la pestaña **Restaurante**.

![Opciones propias de Restaurante con una receta configurada y el botón Editar componentes habilitado](../restaurant/public/images/manual/supervisor/16-producto-restaurante.png)

| Opción | Qué hace |
| :--- | :--- |
| **Mostrar en el POS de restaurante** | Incluye el artículo en el catálogo del punto de venta de Restaurante. Marca esta opción cuando el artículo se venda en el menú. Los ingredientes de uso interno pueden permanecer fuera del menú. |
| **Activar receta** | Habilita la configuración de componentes necesarios para preparar una unidad del platillo. El producto terminado debe tener Mantener Stock desmarcado y sus componentes deben mantener inventario. |
| **Activar opciones del platillo** | Habilita los grupos de preferencias, extras, sustituciones y opciones de combos que podrá elegir el cliente. |
| **Color en Punto de Venta** | Define el color identificador de la tarjeta del producto, especialmente cuando no tiene fotografía o como acento visual. |

2. Marca las opciones que necesitas y pulsa **Guardar** en la ficha. El sistema habilitará las secciones de receta y opciones según las casillas guardadas.

#### Activar y configurar una receta

1. Si el platillo se prepara con ingredientes, confirma en **Detalles** que **Mantener Stock** esté desmarcado.
2. En **Restaurante**, marca **Activar receta** y guarda el producto.
3. En **Componentes de la receta**, pulsa **Agregar componentes** o **Editar componentes**, si ya existe una receta. Se abre la tabla **Componentes por unidad de platillo**.
4. Pulsa **Añadir fila** y selecciona cada ingrediente o empaque registrado. Indica sus cantidades y unidades.

![Ventana Componentes de la receta con los ingredientes y sus cantidades por platillo](../restaurant/public/images/manual/supervisor/17-editar-receta.png)

| Campo o botón | Qué hace |
| :--- | :--- |
| **Componente** | Busca un artículo activo que mantenga inventario, por ejemplo carne, pan o empaque. |
| **Nombre** | Muestra el nombre del artículo seleccionado. |
| **Cantidad** | Define cuánto se utiliza para preparar una unidad del platillo. |
| **Unidad** | Indica la unidad de la cantidad. Si se deja vacía, se usa la unidad de inventario del ingrediente; otra unidad necesita una conversión válida. |
| **Añadir fila** | Incorpora otro componente. |
| **Guardar receta** | Registra los componentes y sus cantidades. |
| **Abrir paquete de productos** | Consulta el paquete nativo donde se conserva la receta activa. |

5. Guarda la receta y revisa la tabla de componentes y la cantidad de inventario equivalente. Cuando factures un platillo mediante el flujo que actualiza stock, LEAF ERP descontará los componentes correspondientes.

En el ejemplo de **Combo familiar #5**, la receta por cada combo incluye una Pepsi de dos litros, dos bandejas, tres unidades de tajadas y un pollo entero. Si se vende más de un combo, las cantidades de los componentes se multiplican según las unidades vendidas.

También puedes ofrecer un platillo sin contabilizar existencias propias ni componentes. Para ello, deja **Mantener Stock** y **Activar receta** desmarcados, habilita su venta en el punto de venta y configura su precio. Podrás facturarlo como un artículo sin stock. Si después necesitas controlar los componentes, comprueba primero las condiciones de edición de recetas que indica el sistema.

> **Importante:** si una receta nativa existente está protegida o el producto tiene documentos históricos que impiden crearla desde este editor, el sistema mostrará el motivo. Conserva la información histórica y sigue la opción que indique el mensaje.

#### Activar opciones del platillo y combos

1. Marca **Activar opciones del platillo** y pulsa **Guardar**.
2. En **Opciones del platillo y combos**, pulsa **Agregar grupo de opciones**. Define un grupo, como Lados, Bebidas o Extras.

![Platillo con receta y opciones activadas, grupos configurados y vista previa](../restaurant/public/images/manual/supervisor/18-receta-y-opciones.png)

![Ventana Editar grupo de opciones con moneda, selección y productos adicionales](../restaurant/public/images/manual/supervisor/19-editar-grupo-opciones.png)

| Campo | Qué significa |
| :--- | :--- |
| **Nombre del grupo** | Nombre que verá el personal al elegir las opciones del platillo. |
| **Mínimo de selecciones** | Número mínimo de opciones que se deben escoger. Con cero el grupo puede ser opcional. |
| **Máximo de selecciones** | Cantidad máxima que el cliente puede elegir de ese grupo. |
| **Moneda de los adicionales** | Moneda en la que se configuran los suplementos de precio. |
| **Grupo inactivo** | Permite dejar temporalmente el grupo fuera de uso. |
| **Opciones disponibles** | Tabla de elecciones que pertenecerán al grupo. Pulsa Añadir fila para incorporar cada una. |

3. Para cada opción, selecciona su efecto y completa los campos que correspondan.

| Efecto | Qué hace |
| :--- | :--- |
| **Solo indicación** | Registra una preferencia, por ejemplo "bien cocido", sin agregar un artículo de inventario. |
| **Sustituir componente** | Reemplaza un ingrediente de la receta por otro permitido. Requiere una receta activa y un componente válido para sustituir. |
| **Agregar componente** | Añade un ingrediente o extra que tendrá su propio consumo de inventario cuando se facture. |
| **Incluir en combo** | Permite seleccionar un platillo, producto o bebida para formar parte del menú combinado. |

| Campo o botón | Qué hace |
| :--- | :--- |
| **Producto** | Artículo asociado a la opción, cuando el efecto lo requiere. |
| **Opción** | Texto que verá el usuario, por ejemplo Papas grandes. |
| **Adicional** | Suplemento monetario. Usa cero si la opción está incluida en el precio. |
| **Cantidad, Unidad y Componente que sustituye** | Datos adicionales que se completan en el detalle de la fila cuando el efecto los requiere. |
| **Predeterminada** | Marca una opción como selección inicial sin exceder el máximo del grupo. |
| **Guardar grupo** | Registra el grupo y sus opciones. |
| **Editar grupo** | Permite modificar un grupo existente. |
| **Vista previa del modal** | Simula la selección de opciones y suplementos para comprobar cómo se presentará el platillo. |

4. Guarda el grupo. Comprueba sus opciones, importes y límites de selección. Abre la vista previa para revisar la configuración y vuelve al punto de venta para comprobar el comportamiento del platillo con una cuenta de demostración.

En el ejemplo de la captura, el grupo QA solicita exactamente una selección y ofrece una caja de tajada familiar con un adicional de L 1.00. La fila nueva que aparece vacía debe completarse o retirarse antes de guardar. Cuando el cliente selecciona ese platillo en el punto de venta, puede elegir las opciones configuradas dentro de los límites del grupo; el sistema incluye el adicional autorizado en el precio y utiliza sus componentes inventariables al facturar cuando el efecto de la opción corresponda.

**Resultado:** el producto queda preparado para su uso en el menú, con su precio, apariencia, receta y grupos de opciones según lo que se haya configurado.

---

### 6.12 Categorías y subcategorías: organizar el menú

**Para qué sirve:** agrupar los productos y platillos por tipo para facilitar su búsqueda en el punto de venta y el análisis del catálogo en los reportes. Puedes crear categorías generales y, dentro de ellas, categorías más específicas.

#### Consultar el árbol de grupos de productos

1. Entra en **Restaurante → Catálogo → Categorías y subcategorías**.
2. Se abrirá **Árbol Grupo de Productos**, con los grupos que pertenecen al catálogo.

![Árbol de grupos de productos con categorías principales y subcategorías](../restaurant/public/images/manual/supervisor/20-arbol-categorias.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Todos los grupos de artículos** | Raíz de la estructura. De ella dependen las categorías principales. |
| **Carpeta** | Identifica un grupo que puede contener subgrupos. Pulsa su nombre o icono para desplegarlo. |
| **Círculo** | Identifica una categoría final a la que se pueden asociar artículos. |
| **Desplegar todo** y **Expandir todo** | Controles de la vista para contraer o abrir las ramas del árbol y revisar su estructura. |
| **⋯** | Muestra las acciones adicionales disponibles en la vista. |
| **+ Nuevo** | Abre el formulario para crear una categoría o subcategoría. |

#### Crear una categoría o subcategoría

1. Pulsa **+ Nuevo**. Si deseas crear una subcategoría, selecciona el grupo del que dependerá y utiliza la opción de agregar un grupo hijo, cuando esté disponible.
2. Escribe el **Nombre del grupo de productos** y selecciona el **Grupo de productos padre**. Para una categoría principal, selecciona **Todos los grupos de artículos** como padre. Para una subcategoría, selecciona la categoría que corresponda.
3. Marca **Es grupo** cuando ese registro deba contener otras categorías. Deja la opción desmarcada si será una categoría final a la que asociarás productos.
4. Si el grupo tiene una imagen, puedes agregarla en su ficha. Los datos predeterminados, impuestos y ajustes adicionales se completan únicamente cuando correspondan a la configuración aprobada por la empresa.
5. Pulsa **Guardar** y verifica que el registro aparezca bajo el grupo padre correcto.

Ejemplo de organización del menú:

```text
Todos los grupos de artículos
├── Bebidas
│   ├── Refrescos
│   └── Bebidas alcohólicas
├── Entradas
└── Platos fuertes
    ├── Hamburguesas
    └── Pollo
```

#### Asignar los productos a sus grupos

Abre **Productos y platillos**, selecciona un producto, busca su **Grupo de Productos** en Detalles y guarda la ficha. Comprueba que esté habilitado para el punto de venta de Restaurante. Desde el POS, revisa que el producto aparezca en el grupo correspondiente. Los informes que permiten filtrar por grupo también podrán aprovechar esta clasificación.

---

### 6.13 Precios de productos: asignar y actualizar los importes de venta

**Para qué sirve:** registrar el precio de un producto en una lista de precios determinada, de modo que el punto de venta pueda utilizar el importe correspondiente a la caja y al menú.

#### Consultar los precios registrados

1. Entra en **Restaurante → Catálogo → Precios de productos**.
2. Se abre **Precio de Productos**. Busca un artículo por código, nombre o lista de precios.

![Listado de precios de productos con listas e importes](../restaurant/public/images/manual/supervisor/21-listado-precios.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Agregar Precio de Productos** | Abre el formulario rápido para registrar un precio. |
| **Identificador, Código del Producto, Nombre del artículo, Lista de precios y Referencia** | Filtros que ayudan a encontrar registros concretos. |
| **Nombre del artículo y Código del Producto** | Identifican el artículo asociado al precio. |
| **Marca** | Muestra la marca cuando el producto la tiene registrada. |
| **Lista de precios** | Identifica el catálogo de precios al que pertenece el importe. Un mismo producto puede tener precios en listas diferentes. |
| **Precio** | Importe registrado en la moneda de su lista. |
| **Filtrar, Actualizar y ⋯** | Permiten aplicar filtros, recargar el listado y consultar las acciones adicionales disponibles. |
| **20, 100, 500, 2500** | Cantidad de registros que se muestran por página. |

#### Crear un precio de producto

1. Pulsa **Agregar Precio de Productos**.

![Formulario rápido para asignar precio a un producto](../restaurant/public/images/manual/supervisor/22-nuevo-precio.png)

| Campo o botón | Qué hace |
| :--- | :--- |
| **Código del Producto** | Busca y selecciona el artículo que ya existe en el catálogo. |
| **Lista de precios** | Elige la lista en la que registrarás el importe, por ejemplo Venta estándar o la lista específica del restaurante. |
| **Precio** | Escribe el importe que se utilizará para esa lista y unidad de medida. |
| **Edit Full Form** | Abre la ficha completa para revisar datos adicionales como moneda, unidad de medida, vigencia y condiciones del precio, cuando correspondan. |
| **Guardar** | Registra el precio. |
| **×** | Cierra el formulario rápido. |

2. En el ejemplo de la captura, se selecciona el producto con código 00001 y se indica un precio de L 50.00. Completa también la lista de precios y pulsa **Guardar**.
3. Verifica que aparezca el registro en el listado. Para actualizar un precio existente, abre su fila, revisa la lista y unidad de medida, modifica el importe y guarda.

> **Importante:** comprueba qué lista de precios tiene asignada el **Perfil de POS** de la caja. Un precio guardado en otra lista puede no ser el que se utilice al tomar pedidos. Verifica el importe en una orden de demostración.

---

### 6.14 Etapas de preparación: configurar los tiempos de cocina

**Para qué sirve:** definir los estados y colores que permiten al personal revisar el avance de los platillos en el monitor KDS y detectar pedidos que superan el tiempo previsto en cada etapa.

#### Consultar las etapas registradas

1. En **Restaurante → Catálogo**, pulsa **Etapas de preparación**.
2. Observa el listado con el nombre y temporizador de alerta de cada etapa.

![Listado de etapas de preparación y temporizadores de alerta](../restaurant/public/images/manual/supervisor/23-listado-etapas.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Agregar Etapa de preparación** | Abre el formulario para registrar una etapa. |
| **Identificador y Nombre de la etapa** | Permiten localizar etapas específicas. |
| **Nombre de la etapa** | Muestra la denominación que identifica cada avance del pedido. |
| **Temporizador de alerta (min)** | Minutos configurados para advertir una demora de esa etapa. |
| **Filtrar, Actualizar y ⋯** | Permiten consultar, recargar y acceder a las acciones adicionales disponibles. |
| **Fila de la etapa** | Abre el registro para revisar o editar su nombre, color y tiempo. |

#### Crear una etapa de preparación

1. Pulsa **Agregar Etapa de preparación**.

![Formulario rápido para crear una etapa, elegir un color y asignar el tiempo de alerta](../restaurant/public/images/manual/supervisor/24-nueva-etapa.png)

| Campo o botón | Qué hace |
| :--- | :--- |
| **Nombre de la etapa** | Nombre visible en el monitor, por ejemplo Preparación, Entrega o Completado. |
| **Color** | Selecciona un color identificador pulsando la muestra. Facilita distinguir las etapas en cocina. |
| **Temporizador de alerta (min)** | Define cuántos minutos deben pasar antes de avisar que un pedido está demorado en esa etapa. Con cero, se desactiva su alerta de demora. |
| **Edit Full Form** | Abre la ficha completa de la etapa. |
| **Guardar** | Registra la etapa para utilizarla en las pantallas de cocina. |

2. Escribe el nombre, elige el color, asigna los minutos y guarda. Por ejemplo, la lista de la captura utiliza 10 minutos en Preparación, 5 minutos en Entrega y 0 en Completado.
3. Abre **Restaurante → Cocina KDS** y configura la pantalla correspondiente con las etapas en el orden de trabajo. Selecciona los estados que acabas de crear y guarda la configuración de la pantalla.

**Resultado:** el monitor muestra las etapas configuradas y sus tiempos. El equipo avanza los pedidos cuando termina su trabajo; el temporizador ayuda a identificar demoras y no finaliza automáticamente el pedido por alcanzar el tiempo de alerta.

---

### 6.15 Métodos de pago: configurar las formas de cobro

**Para qué sirve:** definir cómo puede pagar el cliente y qué cuenta contable existente utiliza LEAF ERP para registrar cada forma de cobro en la empresa correspondiente.

#### Consultar los métodos disponibles

1. En **Restaurante → Catálogo**, pulsa **Métodos de pago**. Se abre el listado nativo **Modo de pago** de Contabilidad.

![Listado de modos de pago con el botón Agregar Modo de pago habilitado](../restaurant/public/images/manual/supervisor/25-listado-metodos-pago.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Identificador** | Permite buscar un método por su nombre. |
| **Tipo** | Filtra por la clasificación del método de pago. |
| **Estado** | Indica si el método está habilitado o deshabilitado. |
| **Modo de pago** | Nombre que identifica al método, por ejemplo Efectivo, Cheque, Tarjetas de crédito o Transferencia bancaria. |
| **Agregar Modo de pago** | Abre el formulario para registrar otro método cuando el usuario tiene permiso de creación. |
| **Filtrar, Actualizar y ⋯** | Permiten ajustar la consulta, recargar y consultar las acciones adicionales de la vista. |
| **Fila del método** | Abre su ficha para consultar o modificar la configuración. |

#### Crear y vincular un método de pago

1. Pulsa **Agregar Modo de pago**. Se abre una ventana de creación rápida.

![Ventana Nuevo Modo de pago con el campo de nombre y botones de guardado](../restaurant/public/images/manual/supervisor/26-nuevo-modo-pago.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Modo de pago** | Escribe el nombre que aparecerá en el listado y durante el cobro, por ejemplo Transferencia móvil. |
| **Guardar** | Crea el registro con el nombre indicado. Después puedes abrir su ficha desde el listado para completar los demás datos. |
| **Edit Full Form** | Abre directamente el formulario completo para configurar el tipo y las cuentas contables antes de guardar. |
| **×** | Cierra la ventana de creación rápida. |

2. Selecciona **Edit Full Form** o abre el método recién guardado. Escribe o confirma el nombre del método, elige su tipo y comprueba que esté habilitado.

| Campo | Qué significa |
| :--- | :--- |
| **Modo de pago** | Nombre que reconocerá el cajero durante el cobro, por ejemplo Transferencia bancaria. |
| **Tipo** | Clasificación estándar: Efectivo (Cash), Banco (Bank), General o Teléfono (Phone). El tipo Efectivo tiene un tratamiento específico para el conteo de efectivo y el cambio de caja. |
| **Habilitado** | Permite utilizar el método. LEAF ERP impide deshabilitarlo mientras siga asignado a un Perfil de POS. |
| **Cuentas** | Tabla donde se selecciona la cuenta contable asociada a cada compañía. |
| **Compañía** | Empresa que utilizará el método. Debe corresponder a la cuenta contable seleccionada. |
| **Cuenta predeterminada** | Cuenta existente de caja, banco o cuentas por cobrar que corresponda al método y a la compañía. Usa la indicada por el responsable contable. |
| **Añadir fila** | Agrega la configuración de otra compañía autorizada si necesita utilizar ese método. Cada compañía aparece una sola vez en la tabla. |
| **Guardar** | Registra el método y las cuentas asociadas. |

3. Agrega la compañía y su cuenta predeterminada. Selecciona una cuenta existente que pertenezca a esa misma empresa.
4. Pulsa **Guardar** y comprueba que el método aparezca habilitado en la lista.

#### Habilitar el método en el punto de venta

1. Abre **Restaurante → Configuración** y selecciona el Perfil de POS de la caja de tu sucursal.
2. En sus métodos de pago, agrega el método que guardaste y revisa el método predeterminado cuando corresponda. Guarda el Perfil de POS.
3. Regresa al punto de venta, abre una cuenta de demostración y pulsa **Pago**. Comprueba que el nuevo método aparezca entre las opciones habilitadas y que puedas seleccionarlo al registrar el cobro.

**Resultado:** el cajero puede identificar la forma de pago del cliente y LEAF ERP utiliza la cuenta contable configurada para ese método al emitir la factura y sus documentos correspondientes. El supervisor puede crear y editar los modos de pago; las cuentas contables se seleccionan del catálogo existente.

---

### 6.16 Denominaciones de efectivo: configurar billetes y monedas

**Para qué sirve:** mantener el catálogo de billetes y monedas que utiliza el personal para contar el efectivo de la caja durante un arqueo o cierre. Cada denominación tiene un valor unitario y una moneda.

#### Consultar las denominaciones registradas

1. Entra en **Restaurante → Catálogo → Denominaciones de efectivo**.
2. Se abrirá la lista de denominaciones configuradas, con los billetes y monedas disponibles para la operación.

![Listado de denominaciones de efectivo con los valores, tipos y orden de visualización](../restaurant/public/images/manual/supervisor/27-listado-denominaciones.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Agregar Denominación de efectivo** | Abre el formulario para crear un billete o moneda. |
| **Identificador, Etiqueta, Moneda y Tipo** | Filtros para buscar una denominación concreta. |
| **Estado / Habilitado** | Indica si se encuentra disponible en el catálogo de conteo. |
| **Etiqueta** | Nombre que identifica el billete o moneda. |
| **Moneda** | Código de la divisa, por ejemplo HNL. |
| **Tipo** | Distingue Billete de Moneda. |
| **Valor unitario** | Importe que representa una pieza de esa denominación. |
| **Orden de visualización** | Número que controla la posición en la lista. Los valores menores aparecen primero. |
| **Filtrar, Actualizar y ⋯** | Permiten consultar, recargar y acceder a las acciones adicionales autorizadas. |
| **Fila de la denominación** | Abre la ficha para consultar o modificar sus datos. |

#### Crear una denominación de efectivo

1. Pulsa **Agregar Denominación de efectivo**. Aparecerá el formulario **Nuevo/a: Denominación de efectivo**.

![Formulario de creación de una denominación de efectivo](../restaurant/public/images/manual/supervisor/28-nueva-denominacion.png)

| Campo | Qué significa |
| :--- | :--- |
| **Etiqueta** | Nombre que reconocerá el cajero, por ejemplo Billetes L 50 o Moneda L 0.50. |
| **Moneda** | Selecciona la divisa a la que pertenece la denominación. HNL identifica el lempira en la configuración de ejemplo. |
| **Tipo** | Selecciona Billete o Moneda según la pieza física que vas a contar. |
| **Valor unitario** | Importe de un billete o moneda, mayor que cero. Por ejemplo, 50.00 para un billete de L 50. |
| **Orden de visualización** | Posición de la denominación en el catálogo. Introduce un número para organizar la secuencia de conteo. |
| **Habilitado** | Marca la casilla para que la denominación pueda utilizarse durante los futuros conteos de efectivo. |
| **Guardar** | Registra el catálogo de la denominación. |

2. Completa los datos, comprueba que el valor y tipo coincidan con la pieza física y pulsa **Guardar**.
3. Regresa al listado y busca la denominación creada por su etiqueta o moneda. Para corregirla, abre su ficha, modifica el campo correspondiente y guarda.

#### Utilizar las denominaciones en el arqueo

Al realizar un **Arqueo de caja**, selecciona la sección de efectivo y registra cuántas piezas tienes de cada denominación. El sistema multiplica la cantidad por su valor unitario y suma los resultados para establecer el efectivo contado.

Por ejemplo, si cuentas 4 billetes de L 50 y 3 monedas de L 1, el efectivo correspondiente suma L 203. Utiliza el importe contado para comparar la caja física con el total que registra el sistema.

**Resultado:** la denominación queda disponible en el catálogo de efectivo para los conteos que utilizan su moneda. Si no se utiliza una denominación, puedes deshabilitarla; conserva el registro histórico de los arqueos ya efectuados.

---

### 6.17 Bancos: mantener el catálogo de instituciones financieras

**Para qué sirve:** registrar los bancos que pueden utilizarse en el restaurante para identificar operaciones de cheque, tarjetas o transferencias durante el arqueo de caja.

1. Entra en **Restaurante → Catálogo → Bancos**. Se abrirá el listado estándar de Banco de LEAF ERP.

![Listado de bancos sin registros, con las opciones para crear el primero](../restaurant/public/images/manual/supervisor/29-listado-bancos.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Agregar Banco** | Abre el formulario para registrar una institución financiera. |
| **Crea tu primer Banco** | Acceso directo a la creación cuando el catálogo está vacío. |
| **Identificador y Número rápido** | Permiten buscar por los datos del banco. |
| **List View, Actualizar, Filtrar y ⋯** | Cambian la vista, recargan, filtran y muestran las opciones adicionales autorizadas. |

2. Pulsa **Agregar Banco** o **Crea tu primer Banco**. Se abrirá la ventana de creación rápida.

![Formulario de creación rápida de un banco](../restaurant/public/images/manual/supervisor/30-nuevo-banco.png)

| Campo o botón | Qué hace |
| :--- | :--- |
| **Nombre del banco** | Nombre oficial o nombre con el que el restaurante identifica a la institución. Es obligatorio. |
| **Número rápido** | Identificación SWIFT del banco, cuando corresponda. Utiliza el dato proporcionado por la institución financiera. |
| **Edit Full Form** | Abre la ficha completa para registrar otros datos del banco, como sitio web o contacto. |
| **Guardar** | Registra el banco en el catálogo. |
| **×** | Cierra la ventana de creación. |

3. Escribe el nombre y los datos adicionales que correspondan, luego pulsa **Guardar**.
4. Verifica que el registro aparezca en el listado. Para corregir datos de un banco existente, abre su nombre, edita la ficha y guarda.

El catálogo de bancos identifica instituciones financieras. Para la gestión de cuentas de una compañía, utiliza las fichas **Cuenta bancaria** y las cuentas contables correspondientes de Contabilidad, conforme a la configuración de la empresa.

En el arqueo, utiliza el banco que corresponda al comprobante del medio de pago cuando el sistema solicite esa información.

---

### 6.18 Clientes: registrar y actualizar los datos de facturación

**Para qué sirve:** mantener un directorio de los clientes para emitir facturas con sus datos, consultar su información y reutilizar los registros en sus próximas compras.

1. Entra en **Restaurante → Clientes y reportes → Clientes**.
2. Revisa si el cliente ya está registrado antes de agregarlo.

![Listado de clientes con filtros y opción Agregar Cliente](../restaurant/public/images/manual/supervisor/31-listado-clientes.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Agregar Cliente** | Abre la creación rápida del registro. |
| **Identificador, Nombre del cliente, Categoría de Cliente y Territorio** | Filtros rápidos para localizar un cliente. |
| **Nombre, Estado, Categoría, Territorio e Identificador** | Datos principales del registro. Pulsa el nombre para consultar su ficha. |
| **List View, Actualizar, Filtrar y ⋯** | Cambian la vista, recargan los datos, permiten filtrar y muestran las acciones adicionales. |
| **Asignado a, Creado por y Etiquetas** | Permiten organizar los registros y guardar filtros frecuentes. |

3. Pulsa **Agregar Cliente**.

![Ventana Nuevo Cliente con los datos generales, fiscales, contacto y dirección](../restaurant/public/images/manual/supervisor/32-nuevo-cliente.png)

| Campo o botón | Qué significa |
| :--- | :--- |
| **Nombre del cliente** | Nombre de la persona o razón social que debe aparecer en las facturas. Es obligatorio. |
| **Tipo de Cliente** | Compañía para una empresa, Individual para una persona u otra opción disponible que corresponda. |
| **Categoría de Cliente** | Grupo comercial al que pertenece, por ejemplo Comercial. Selecciona una categoría existente. |
| **Territorio** | Región o zona comercial a la que se asocia el cliente. |
| **Código de referencia** | Referencia interna o comercial, cuando el proceso de la empresa la utiliza. |
| **Referral Company** | Compañía asociada a la referencia del cliente, cuando corresponda a la configuración de la empresa. |
| **ID de impuesto** | Identificación tributaria que se utilizará en la facturación del cliente. Introduce los datos correctos, por ejemplo el RTN cuando corresponda. |
| **Detalles de Contacto Principal** | Despliega los datos del contacto para registrar su teléfono y correo, cuando estén disponibles. |
| **Detalles de la Dirección Primaria** | Despliega los datos de la dirección principal del cliente, incluyendo la ubicación y demás campos disponibles. |
| **Edit Full Form** | Abre la ficha completa para registrar datos adicionales. |
| **Guardar** | Registra el cliente en LEAF ERP. |
| **×** | Cierra la ventana sin continuar la creación rápida. |

4. Completa los campos obligatorios y los datos de contacto y facturación necesarios. Verifica el nombre y la identificación tributaria con el cliente antes de guardar.
5. Pulsa **Guardar**. Busca el registro desde Clientes y confirma que aparezca habilitado.

**Resultado:** el cliente queda disponible para seleccionarlo en el punto de venta al emitir sus facturas. Conserva el registro **CONSUMIDOR FINAL** para las ventas que utilizan ese cliente general.

---

### 6.19 Reportes: consultar los resultados del restaurante

**Para qué sirve:** analizar ventas, pagos, desempeño del personal, cuadre de caja, tiempos de preparación y consumo de inventario a partir de los documentos registrados.

1. Entra en **Restaurante → Clientes y reportes → Reportes**.
2. Selecciona uno de los once reportes del menú lateral izquierdo.
3. Selecciona la **Empresa** y completa las fechas **Desde** y **Hasta**. Elige la **Sucursal** si deseas limitar la consulta a un local. Otros campos aparecen según el reporte seleccionado.
4. Pulsa **Consultar**. Revisa los totales, las gráficas y los detalles disponibles.

![Reporte de ventas por producto, filtros y clasificación de los artículos vendidos](../restaurant/public/images/manual/supervisor/33-reporte-productos.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Menú lateral** | Cambia entre los reportes disponibles. La opción seleccionada se resalta. |
| **Empresa** | Selecciona la compañía de la que se consultarán los datos. |
| **Desde / Hasta** | Define el rango de fechas de la consulta. |
| **Sucursal** | Limita el reporte a una sucursal autorizada. Si queda en Todas, se consultan las sucursales disponibles para el usuario. |
| **Grupo de productos, Turno, Rol, Ordenar por y otros filtros** | Refinan la consulta de acuerdo con el reporte seleccionado. |
| **Consultar** | Actualiza el contenido con los filtros elegidos. |
| **Ver reporte completo** | Abre el reporte con sus registros detallados y opciones de consulta. |
| **Descargar PDF** | Genera el documento para revisión o impresión. |
| **Descargar Excel** | Genera el archivo para trabajar los datos en una hoja de cálculo. |
| **Tablas, gráficas y etiquetas** | Presentan los importes y cantidades del período, con totales o comparaciones según el reporte. |

#### Los once reportes del restaurante

| Reporte | Qué permite analizar |
| :--- | :--- |
| **1. Ventas por producto** | Unidades vendidas, total vendido sin ISV y clasificación de los productos más y menos vendidos. Las cantidades descuentan devoluciones. |
| **2. Ventas por producto detallado** | Desglose detallado de la venta por artículo y sus documentos asociados. |
| **3. Ventas por hora** | Distribución de ventas durante las horas de operación. |
| **4. Ventas por día** | Comportamiento diario de las ventas durante el período elegido. |
| **5. Ventas por modalidad** | Comparación de cuentas por Comer en el local, Para llevar y Entrega. |
| **6. Ventas por método de pago** | Total recaudado, distribución por método, tendencias y pagos combinados. |
| **7. Ventas por mesero y cajero** | Desempeño del personal, ventas, órdenes, ticket promedio y propinas. |
| **8. Ajustes de ventas** | Descuentos, facturas anuladas y devoluciones durante el período. |
| **9. Cuadre de caja por turno** | Comparación de importes registrados y contados para cada turno y sus diferencias. |
| **10. Tiempos de cocina** | Duraciones y comportamiento de preparación a partir de los pedidos y pantallas de cocina. |
| **11. Consumo de insumos** | Cantidades de insumos consumidos según el movimiento de inventario del restaurante, sus filtros y devoluciones. |

#### Interpretar ejemplos de los reportes

En **Ventas por producto**, puedes pulsar la fila de un artículo para desplegar su detalle. Utiliza **Grupo de productos** y **Ordenar por** para identificar los productos de mayor movimiento o comparar categorías. Revisa la tabla de cantidades y totales, así como las secciones Qué se vendió más y Lo que menos se vendió.

![Reporte de rendimiento por mesero y cajero](../restaurant/public/images/manual/supervisor/34-reporte-personal.png)

En **Ventas por mesero y cajero**, selecciona el **Rol** o el **Turno** si necesitas concentrarte en una parte de la operación. Las tarjetas superiores muestran ventas totales, empleados activos, mejor desempeño y ticket promedio. En la gráfica puedes cambiar entre **Ventas** y **Órdenes** y en la tabla inferior buscar un empleado y consultar sus importes, propinas y desempeño.

![Reporte de ventas por método de pago con distribución, tendencia y pagos combinados](../restaurant/public/images/manual/supervisor/35-reporte-pagos.png)

En **Ventas por método de pago**, las tarjetas muestran cuánto se registró por efectivo, tarjeta, transferencia y demás métodos configurados. La distribución y tendencia permiten comparar los cobros durante el período. **Pagos combinados** identifica facturas que usaron dos o más métodos. En el detalle puedes localizar una factura, mesa o cliente para revisar sus importes.

**Resultado:** después de consultar un reporte, puedes revisar los resultados en pantalla y exportarlos mediante **Descargar PDF** o **Descargar Excel**. Selecciona siempre la empresa, sucursal y período correctos antes de compartir un reporte.

---

### 6.20 Configuración: crear y administrar las cajas

**Para qué sirve:** definir cómo trabaja cada caja del restaurante: quién la usa, qué productos vende, qué métodos de pago admite, cómo factura y qué pantallas muestra. En el sistema, la configuración de una caja se llama **Perfil de POS**.

| Puedes | No puedes |
| :--- | :--- |
| Crear una caja, cambiar su configuración y sus datos fiscales, y deshabilitarla | Borrar una caja ni cambiar la de otra sucursal, si tienes una sucursal asignada |

#### Consultar las cajas existentes

1. Entra en **Restaurante → Configuración → Configuración**. Se abre la lista **Perfil de POS**.

![Listado de perfiles de POS por compañía y sucursal](../restaurant/public/images/manual/supervisor/36-listado-perfiles-pos.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Agregar Perfil de POS** | Abre el formulario para crear una caja. |
| **Identificador y Sucursal** | Filtros rápidos para localizar una caja. |
| **Estado, Compañía y Sucursal** | Informan si la caja está habilitada y a qué empresa y local pertenece. |
| **Fila del perfil** | Abre la configuración guardada para consultarla o actualizarla. |

#### Crear o cambiar una caja

1. Pulsa **Agregar Perfil de POS** para crear una caja, o abre una existente.
2. Completa las secciones que se explican a continuación.
3. Pulsa **Guardar**.

#### Datos generales, usuarios y métodos de pago

El formulario está dividido en secciones que puedes completar recorriendo la página.

![Nuevo Perfil de POS con datos generales, usuarios autorizados y métodos de pago](../restaurant/public/images/manual/supervisor/38-pos-datos-usuarios-pagos.png)

| Campo | Qué significa |
| :--- | :--- |
| **Nombre** | Identifica la caja, por ejemplo POS Salón HNL. |
| **Compañía** | Empresa propietaria de la caja y sus transacciones. |
| **Sucursal** | Establecimiento que utilizará este perfil. |
| **Cliente** | Cliente predeterminado para la facturación de la caja, según su proceso de venta. |
| **Seleccione el tipo de transacción** | Tipo de documento utilizado por la configuración de facturación de la empresa. |
| **Prefijo** | Serie o prefijo autorizado que corresponde a la configuración fiscal y tipo de transacción. Selecciona el configurado para la empresa. |
| **Almacén** | Almacén que utilizará el punto de venta para el movimiento de existencias cuando corresponda. |
| **Dirección de la Compañía** | Dirección que corresponde a la empresa o establecimiento para las operaciones y documentos configurados. |
| **Deshabilitado** | Deja fuera de uso una caja sin perder su historial. Úsalo en lugar de borrarla. |

En **Aplicable para Usuarios**, pulsa **Añadir Fila** para seleccionar cada usuario autorizado. Marca **Predeterminado** si corresponde que este perfil sea su caja principal. Revisa las cuentas de acceso antes de guardar.

En **Métodos de pago**, pulsa **Añadir Fila** para agregar los modos que aceptará la caja. Selecciona un **Modo de pago** existente. **Predeterminado** identifica el método inicial; **Permitir devoluciones** permite utilizar ese método en las operaciones de devolución que lo admitan. Puedes utilizar el icono de edición de fila para revisar los campos de la tabla.

#### Configuración general, filtros y ajustes de impresión

![Configuración de imágenes, precios, grupos de productos y formatos de impresión](../restaurant/public/images/manual/supervisor/39-pos-filtros-impresion.png)

| Campo | Qué significa |
| :--- | :--- |
| **Ocultar imágenes de productos** | Muestra el menú sin las fotos de los artículos cuando está marcado. |
| **Permitir cambiar el precio** | Habilita la edición del precio desde el punto de venta según los permisos y reglas aplicables. |
| **Grupos de productos** | Restringe el catálogo a los grupos autorizados para esta caja. Usa Añadir Fila para agregar los grupos que correspondan. |
| **Formatos de Impresión** | Formato que utilizará la caja para sus documentos de venta. |
| **Membrete** | Encabezado institucional que se utiliza en los formatos que lo contemplan. |
| **Formato movimientos de efectivo** | Formato para imprimir los comprobantes de entradas y salidas de caja. |
| **Términos y Condiciones** | Información comercial que se incorpora al documento cuando corresponde. |
| **Imprimir Encabezado** | Encabezado de impresión configurado para el documento. |
| **Formato de cierre de caja** | Formato de impresión que se utiliza para el cierre de caja. |

#### Contabilidad y dimensiones contables

![Configuración contable, impuestos, centros de costos y operación del restaurante](../restaurant/public/images/manual/supervisor/40-pos-contabilidad-operacion.png)

Completa los datos contables con las cuentas, plantillas, precios y dimensiones existentes que corresponden a la compañía.

| Campo | Qué significa |
| :--- | :--- |
| **Lista de precios** | Lista que utiliza el POS para determinar el precio de los productos. |
| **Los precios ya incluyen el impuesto** | Marcado, la venta usa el precio del menú con el impuesto incluido. Desmarcado, los impuestos aplicables se agregan al cobrar. |
| **Divisa / Moneda** | Moneda en que trabaja la caja. |
| **Cuenta de Desajuste** | Cuenta autorizada para registrar ajustes de diferencias que el sistema procesa conforme a su configuración. |
| **Desajuste de centro de costos** | Centro de costos relacionado con esa cuenta de ajuste. |
| **Límite de desajuste** | Límite de diferencia por decimales que puede ajustarse automáticamente según la configuración. |
| **Cuenta para Monto de Cambio** | Cuenta asignada al manejo del cambio cuando corresponde a la operación. |
| **Desactivar redondeo** | Permite trabajar con el importe de la factura y sus centavos exactos. |
| **Cuenta de ingresos** | Cuenta contable donde se registra el ingreso que corresponda a las ventas. |
| **Cuenta de costos** | Cuenta contable aplicable al costo de operación o ventas cuando el documento la utiliza. |
| **Cuenta de servicio sugerido / propina** | Cuenta de ingreso existente, de la misma empresa y que no sea de grupo, utilizada para el servicio sugerido o propina. |
| **Impuestos y cargos** | Plantilla de impuestos y cargos aplicable a la facturación. |
| **Categoría de impuestos** | Categoría fiscal que corresponde a la configuración aprobada de la caja. |
| **Aplicar descuento en** | Determina la base de descuento según las opciones nativas del documento. |
| **Centro de costos** | Dimensión contable que identifica el centro al que corresponden las operaciones de esa caja. |

> **Importante:** antes de utilizar un perfil nuevo para cobrar, verifica el prefijo fiscal, los impuestos, las cuentas de ingresos, costos y ajuste, el almacén y el centro de costos con la configuración aprobada de esa empresa.

#### Operación del restaurante

En esta sección encontrarás los controles que definen la atención y comportamiento de la caja.

| Opción | Qué hace |
| :--- | :--- |
| **Modalidad de servicio predeterminada** | Define con qué modalidad se abre una cuenta nueva. Si queda vacía, utiliza el ajuste de pedido marcado como predeterminado. |
| **Validar la factura al cobrar** | Emite la factura al completar el pago. Si se desmarca, la factura queda en borrador para el flujo que corresponda. |
| **Compartir órdenes abiertas** | Permite que personal autorizado continúe las cuentas iniciadas por otro usuario. |
| **Ocultar monto esperado al cerrar caja** | Impide mostrar los importes esperados al personal sujeto al conteo ciego, según su rol. |
| **Habilitar propinas** | Disponible para los flujos de servicio sugerido y propina en el punto de venta. |
| **Habilitar autopedido** | Configuración prevista para canales de pedido por celular o kiosco. En la versión actual, la pantalla del comensal permanece pendiente de implementación. |

#### Pantalla del punto de venta, precios y descuentos

![Opciones de la pantalla POS, descuentos, adicionales y envío de facturas](../restaurant/public/images/manual/supervisor/41-pos-pantalla-descuentos.png)

| Campo | Qué significa |
| :--- | :--- |
| **Mostrar imágenes de categorías** | Muestra fotos o iconos de los grupos del menú. |
| **Agrupar productos por categoría** | Organiza visualmente los artículos según su grupo. |
| **Permitir búsqueda de categorías** | Habilita la búsqueda de grupos en la interfaz. |
| **Barras de desplazamiento grandes** | Facilita el desplazamiento en las pantallas táctiles. |
| **Precio que se muestra en el menú** | Selecciona la presentación visual del precio, con impuesto incluido o según la opción configurada. El cálculo de cobro utiliza Los precios ya incluyen el impuesto de Contabilidad. |
| **Permitir descuentos por línea** | Habilita descuentos sobre artículos individuales sujetos a las reglas de la caja. |
| **Permitir descuentos globales** | Habilita descuentos sobre el total de la cuenta. |
| **Descuento máximo sin autorización (%)** | Configura el porcentaje permitido sin aprobación de supervisor. |
| **Habilitar promociones y cupones** | Permite utilizar promociones y cupones cuando los registros y el flujo correspondiente están configurados. |
| **Habilitar tarjetas de regalo** | Habilita el uso de tarjetas de regalo cuando estén disponibles mediante la configuración requerida. |
| **Habilitar programa de lealtad** | Habilita el uso de los datos del programa de lealtad cuando está configurado para la operación. |

#### Precuenta, envío de facturas y protector de pantalla

![Formato de precuenta, canales de envío, protector de pantalla y pantalla del cliente](../restaurant/public/images/manual/supervisor/42-pos-protector-pantalla-cliente.png)

| Campo | Qué significa |
| :--- | :--- |
| **Formato de precuenta** | Elige el formato disponible, por ejemplo Precuenta corta o Precuenta Detallada con datos y opciones adicionales. |
| **Permitir envío por WhatsApp** | Habilita el acceso para compartir la factura por WhatsApp después de cobrar. |
| **Permitir envío por correo electrónico** | Habilita la opción de envío de factura por correo cuando existe una cuenta de correo configurada. Esa cuenta la configura el administrador. |
| **Habilitar autofacturación** | Habilita la opción correspondiente del flujo de autofacturación cuando esté disponible y configurada. |
| **Activar protector por inactividad** | Muestra el protector de pantalla cuando la caja permanece inactiva. |
| **Tiempo de inactividad (minutos)** | Define cuánto tiempo debe transcurrir antes de activar el protector. |
| **Mostrar hora y fecha** | Muestra el reloj y calendario durante el protector de pantalla. |
| **Imagen de fondo** | Usa Adjuntar para seleccionar la imagen que utilizará el protector. |
| **Logotipo** | Usa Adjuntar para cargar el logotipo que se mostrará en el protector. |

#### Pantalla del cliente

| Campo | Qué significa |
| :--- | :--- |
| **Mostrar fotos del menú** | Cuando no hay imágenes publicitarias configuradas, utiliza las imágenes de los productos del menú. |
| **Segundos por imagen** | Tiempo que permanece una imagen antes de mostrar la siguiente. |
| **Imagen de publicidad 1, 2 y 3** | Permite adjuntar hasta tres imágenes publicitarias para mostrar al cliente. |

#### Guardar y comprobar la caja

1. Revisa los campos obligatorios, la empresa, sucursal, almacén, prefijo fiscal, lista de precios y usuarios autorizados.
2. Pulsa **Guardar**. Si el sistema indica que falta información, corrígela y vuelve a guardar.
3. Entra con un usuario asignado y comprueba en una cuenta de demostración los productos, los métodos de pago y la impresión.

#### Dejar de usar una caja

1. Abre la caja y marca **Deshabilitado**.
2. Pulsa **Guardar**. La caja ya no se puede usar para vender y conserva sus ventas, turnos y cierres.

Si intentas borrarla, el sistema muestra **No se puede borrar una caja** y te recuerda este paso.

**Resultado:** cada caja trabaja con su propia configuración y su historial se conserva.

---

### 6.21 Alertas de Telegram: configurar notificaciones de caja

**Para qué sirve:** habilitar las alertas que se envían cuando se registra un descuadre de caja, mediante el bot configurado para el sitio.

1. Entra en **Restaurante → Configuración → Alertas de Telegram**, desde la tarjeta del escritorio.

![Pantalla de Alertas de Telegram con los campos y botones de configuración, datos de chat anonimizados](../restaurant/public/images/manual/supervisor/43-alertas-telegram.png)

#### Conocer los campos y botones

| Campo o botón | Qué hace |
| :--- | :--- |
| **Activar alertas de caja** | Habilita las notificaciones cuando se cierra un arqueo de caja con descuadre. Desmarca esta opción y guarda si necesitas suspender las alertas. |
| **Token del bot** | Credencial entregada por @BotFather para identificar y conectar el bot del restaurante. En el formulario se muestra oculto y se almacena cifrado. |
| **Número del chat** | Identificador del chat de Telegram que recibirá las alertas. Se completa al detectar y seleccionar el chat. |
| **Nombre del chat** | Nombre informativo del chat seleccionado para reconocer al destinatario. |
| **Detectar mi chat** | Consulta los chats que han escrito recientemente al bot para que elijas el destinatario autorizado. |
| **Enviar prueba** | Envía un mensaje de comprobación al chat registrado. |
| **Guardar** | Registra la configuración o sus cambios. |
| **Añadir un comentario** | Permite dejar una nota sobre los cambios de configuración. El historial del registro muestra las modificaciones realizadas. |

#### Configurar el bot, detectar el chat y realizar una prueba

1. Si estás configurando las alertas por primera vez, deja desmarcada **Activar alertas de caja** mientras registras el bot. En **Token del bot**, introduce la credencial que entregó @BotFather para el bot autorizado del restaurante.
2. Pulsa **Guardar**. Desde el teléfono o la aplicación de Telegram que recibirá las notificaciones, abre el chat del bot, pulsa **Iniciar** y envía un mensaje, por ejemplo «hola».
3. Regresa a LEAF Restaurante y pulsa **Detectar mi chat**. Se mostrarán los chats disponibles que han interactuado con ese bot. Si no aparece el tuyo, verifica que hayas escrito al bot correcto y vuelve a detectarlo.
4. Selecciona el chat autorizado y pulsa **Usar este chat**. Verifica que se completen **Número del chat** y **Nombre del chat**. El sistema guarda la selección y activa las alertas.
5. Confirma que la opción **Activar alertas de caja** quede marcada y guarda cualquier cambio pendiente.
6. Pulsa **Enviar prueba**. Comprueba que el mensaje de confirmación llega al chat elegido. Si aparece un error, revisa el token, el chat guardado y la conexión antes de volver a intentarlo.

**Resultado:** las alertas están configuradas. Cuando se cierre un arqueo de caja con un descuadre que cumpla las condiciones de notificación, el sistema enviará el aviso al chat registrado.

> **Importante:** conserva la confidencialidad del token y confirma que el chat elegido sea el autorizado para recibir las alertas del restaurante. El cambio de esta configuración afecta a las notificaciones del sitio.

---

### 6.22 Autorizar una cancelación

Cuando alguien cancela una cuenta o un platillo, el sistema muestra **Autorización de supervisor requerida** con la operación, la cuenta y quién la pide. Escribe tu **PIN o código de supervisor** y el **Motivo de cancelación**, y pulsa **Autorizar**. Queda registrado quién autorizó.

Antes de autorizar, comprueba con quien atiende la mesa qué se va a cancelar y por qué. No compartas tu PIN: si alguien más lo usa, la cancelación queda a tu nombre.

**Resultado:** la línea o la cuenta queda anulada y se conserva como evidencia.

### 6.23 Dashboard

**Para qué sirve:** supervisar el restaurante en tiempo real desde un solo panel. Toda la información se alimenta directamente de lo que ocurre en el punto de venta, el mapa de mesas y el monitor de cocina (KDS), y se actualiza automáticamente cuando hay movimientos.

**Paso a paso:**

1. Desde el escritorio **Restaurante**, abre la tarjeta **Dashboard** (ruta: **Restaurante → Dashboard**).
2. Revisa los indicadores superiores del día y usa el botón **Actualizar** cuando quieras refrescar la vista al instante, o **Volver al restaurante** para regresar al escritorio.

![Dashboard en tiempo real: indicadores principales, métrica clave y ocupación del salón](../restaurant/public/images/manual/supervisor/45-dashboard-indicadores.jpg)

#### Qué muestra la vista superior

- **Banner en vivo:** saludo al supervisor, fecha, empresa y total de **Ventas de hoy** comparado contra el día anterior.
- **Indicadores rápidos (KPIs):** **Mesas ocupadas** (con porcentaje de ocupación), **Cuentas abiertas** (con importe acumulado), **Pedidos en cocina** (avisando cuántos están demorados) y **Ticket promedio** del día.
- **Métrica clave: cuentas cobradas y facturadas:** embudo que muestra cuántas cuentas abiertas pasaron a cocina (KDS), completaron preparación y quedaron cobradas y facturadas SAR.
- **Filtro por fechas y exportación:** elige el rango con **Desde** y **Hasta** y pulsa **Exportar CSV** para llevar los datos del período a una hoja de cálculo.
- **Ventas por hora:** comparación de las facturas emitidas hoy frente a ayer.
- **Ocupación del salón:** gráfico circular con el desglose de mesas **Ocupadas**, **Reservadas** y **Disponibles** en este momento.

3. Desplázate hacia abajo para consultar el detalle operativo, los accesos directos y las cuentas o comandas pendientes.

![Dashboard en tiempo real: productos más vendidos, actividad reciente, accesos rápidos y tablas pendientes](../restaurant/public/images/manual/supervisor/46-dashboard-operacion.png)

#### Qué muestra la vista operativa inferior

- **Más vendidos hoy:** productos facturados durante el día, ordenados por importe sin ISV.
- **Actividad reciente:** últimos movimientos de cuentas (abiertas y cerradas) registrados desde el punto de venta, con tiempo transcurrido y monto.
- **Accesos rápidos:** atajos directos a **Punto de venta**, **Cocina KDS**, **Mapa de mesas** y **Registro de ventas**.
- **Pedidos pendientes en cocina:** listado de órdenes activas en el KDS con origen, mesa o cliente, cantidad de platillos, tiempo transcurrido y estado (por ejemplo, **Demorado**), con enlace **Ir a Cocina KDS**.
- **Mesas pendientes:** mesas con cuenta abierta, comensales, tiempo y monto acumulado, con botón **Ver cuenta** para abrir el pedido y enlace **Ver mapa de mesas**.

**Resultado:** tienes visibilidad completa y en tiempo real de la operación comercial, el salón y la cocina para tomar decisiones al momento sin interrumpir el trabajo del mesero ni del cajero.

> **Nota:** los datos del **Dashboard** provienen directamente del movimiento real del **Punto de venta**, **Cocina KDS** y las facturas emitidas. Si todavía no hay ventas facturadas hoy, los bloques **Ventas por hora** y **Más vendidos hoy** permanecerán en espera hasta registrar el primer cobro.

---

## 7. Perfil rol dueño o administrador

### Crear un usuario

1. Entra en **Usuarios → Nuevo**.
2. Escribe el nombre y el correo de la persona.
3. En **Perfil de rol**, elige uno de los perfiles listos:
   - **Mesero (Salón)**
   - **Cajero (Completo)**
   - **Cajero (Facturación Directa)**
   - **Supervisor de Restaurante**
4. Guarda. La persona recibe un correo para crear su contraseña.
5. Para limitarla a una empresa o sucursal, agrega un **Permiso de usuario** para **Empresa** y **Sucursal** en entornos multi-empresa.

No compartas contraseñas: cada persona usa su propia cuenta, así el sistema registra quién hizo cada cosa.

### Configurar una caja (Perfil de POS)

El supervisor también puede crear y configurar cajas. Los pasos y la explicación de cada campo están en [6.20 Configuración: crear y administrar las cajas](#620-configuración-crear-y-administrar-las-cajas).

Solo el administrador puede borrar una caja. Si ya tiene ventas, márcala como **Deshabilitado** para conservar su historial.

### Denominaciones y bancos

- **Restaurante → Denominaciones de efectivo:** los billetes y monedas que se cuentan en el arqueo.
- **Restaurante → Bancos:** los bancos que se eligen en el arqueo para tarjetas, cheques y transferencias. Un banco que no está registrado no se acepta en el arqueo.

### Productos, precios y recetas

- **Productos y platillos:** el menú. Cada platillo tiene su categoría, foto, precio y, si corresponde, su receta.
- **Precios de productos** y **Listas de precios:** los precios de venta.
- Las recetas indican qué ingredientes y en qué cantidad (onzas, libras, unidades) usa cada platillo. Al facturar, el sistema descuenta esos ingredientes del inventario.

### Facturación fiscal SAR (Honduras)

Antes de facturar en Honduras, el administrador debe verificar la configuración de la empresa en **Configuración Fiscal (`Fiscal Configuration`)** y registrar los rangos CAI o CAEE vigentes en **Autorización Fiscal (`Fiscal Authorization`)**. Cada pantalla de configuración clave incluye al final del formulario una **Guía rápida de configuración** con sus reglas multi-empresa y enlaces relacionados.

### Avisos por Telegram

El sistema avisa por Telegram cuando una caja o un arqueo se cierra **con descuadre** (sobrante o faltante). Así te enteras aunque no estés en el local.

Los pasos para conectar el bot, detectar el chat y enviar la prueba están en [6.21 Alertas de Telegram](#621-alertas-de-telegram-configurar-notificaciones-de-caja).

### Correo electrónico: administrar las cuentas de comunicación

**Para qué sirve:** configurar las cuentas que utiliza el sistema para enviar facturas, notificaciones y otras comunicaciones, o recibir mensajes cuando esa función esté habilitada.

> **Importante:** solo el administrador configura el correo. Por estas cuentas salen los enlaces para recuperar contraseñas, así que el supervisor no las ve ni las puede cambiar.

1. Entra en **Restaurante → Configuración → Correo electrónico**. Se abre la lista **Cuentas de correo electrónico** de LEAF ERP.

![Listado actualizado de cuentas de correo y botón de creación, con la cuenta de envío anonimizada](../restaurant/public/images/manual/supervisor/37-listado-correo.png)

| Elemento | Qué hace |
| :--- | :--- |
| **Agregar Cuenta de correo electrónico** | Abre el formulario de configuración. |
| **Identificador, Dominio y Anexar a** | Filtros para localizar las cuentas configuradas. |
| **Identificador y Dirección de correo electrónico** | Identifican cada cuenta registrada. |
| **Estado** | Indica su función, por ejemplo Envío por defecto o Bandeja de entrada. |
| **Dominio** | Configuración de dominio asociada a la cuenta, cuando se utiliza. |
| **List View, Actualizar, Filtrar y ⋯** | Permiten consultar, recargar, filtrar y acceder a las acciones autorizadas. |

#### Crear una cuenta de correo electrónico

2. Para modificar una cuenta, pulsa su identificador. Para crear una nueva, pulsa **Agregar Cuentas de correo electrónico**. Se abre el formulario de una nueva cuenta.

![Formulario de nueva cuenta de correo, autenticación y secciones de entrada y salida](../restaurant/public/images/manual/supervisor/44-nueva-cuenta-correo.png)

3. En la sección **Cuenta**, registra los datos proporcionados para el correo del restaurante.

| Campo | Qué significa |
| :--- | :--- |
| **Dirección de correo electrónico** | Dirección completa autorizada para enviar o recibir mensajes. Es obligatoria. |
| **Cuenta de correo electrónico** | Nombre para identificarla dentro del sistema, por ejemplo Facturación Restaurante, Ventas o Soporte. |
| **Dominio** | Configuración de dominio de correo existente, cuando se utiliza para completar los datos del servicio. |
| **Servicios** | Proveedor de correo disponible en la lista, por ejemplo Gmail u Outlook, cuando corresponda. |

#### Autenticación y acceso al correo

| Campo u opción | Qué hace |
| :--- | :--- |
| **Método** | Base (Basic) utiliza credenciales de la cuenta. OAuth utiliza un servicio o aplicación conectada autorizada. Elige el método que exige el proveedor. |
| **Contraseña** | Introduce la contraseña o credencial de aplicación que corresponda al método de autenticación. Se almacena protegida. |
| **Esperando Contraseña** | Permite identificar una cuenta cuya credencial todavía está pendiente de configurar. Completa la autenticación antes de utilizarla. |
| **Use different Email ID** | Permite indicar un identificador de inicio de sesión distinto de la dirección de correo electrónico, si el proveedor lo exige. |
| **Use la codificación ASCII para la contraseña** | Opción de compatibilidad para proveedores que requieren ese tratamiento de la credencial. Habilítala únicamente cuando corresponda. |

#### Configurar el correo entrante (POP/IMAP)

| Campo u opción | Qué hace |
| :--- | :--- |
| **Habilitar correos entrantes** | Permite recibir mensajes desde esa cuenta. Al activarlo aparecen los parámetros del correo entrante. |
| **Servidor entrante, puerto y tipo de conexión** | Identifican el servidor POP o IMAP y la configuración de seguridad que proporciona el servicio de correo. |
| **Usar IMAP y carpetas** | Permite sincronizar mensajes/carpetas según la configuración del proveedor. |
| **Bandeja de entrada por defecto** | Define la cuenta que se utilizará por defecto para la recepción, si corresponde al proceso. |

Si la cuenta se utilizará exclusivamente para enviar facturas o notificaciones, configura el correo saliente y activa la recepción únicamente si también la necesitas.

#### Vinculación de documentos (Document Linking)

| Campo u opción | Qué hace |
| :--- | :--- |
| **Crear contactos a partir de correos electrónicos entrantes** | Permite generar contactos a partir de los mensajes recibidos según las reglas del sistema. |
| **Habilitar la vinculación automática en documentos** | Permite asociar mensajes con los documentos correspondientes cuando el sistema encuentra una referencia válida. |
| **Notificarme si no tiene respuesta** | Configura avisos de correos pendientes de respuesta. Al habilitarla, completa el tiempo de espera y los destinatarios que solicita el formulario. |

#### Configurar el correo saliente (SMTP)

| Campo u opción | Qué hace |
| :--- | :--- |
| **Habilitar correos salientes** | Permite que el sistema envíe mensajes a través de la cuenta. |
| **Servidor saliente, puerto y opciones de seguridad** | Datos SMTP y de conexión segura que proporciona el servicio de correo. Aparecen al habilitar el envío. |
| **Envío por defecto** | Define, cuando corresponde, la cuenta utilizada para los envíos generales del sitio. |
| **Enviar mensaje de correo electrónico para darse de baja** | Incluye el mecanismo de baja en los mensajes a los que se aplica esta opción. |
| **Seguir el Estado del Correo Electrónico** | Permite consultar el seguimiento de los correos enviados cuando esa función está habilitada y disponible. |

4. Habilita el envío cuando la cuenta se utilizará para remitir facturas y avisos. Completa los servidores, puertos y opciones de seguridad que correspondan al proveedor. Selecciona **Envío por defecto** solamente si esa cuenta está autorizada para esa función.
5. Pulsa **Guardar** y revisa que la cuenta aparezca en el listado con el estado esperado. Corrige cualquier mensaje de autenticación o conexión con los datos del proveedor de correo.
6. Para enviar facturas desde Restaurante, abre **Configuración → Perfil de POS** y marca **Permitir envío por correo electrónico** en la caja correspondiente. Las notificaciones de otros eventos se entregan mediante las reglas de notificación configuradas en el sistema, cuando corresponda.

**Resultado:** la cuenta queda disponible según los servicios de entrada y salida que habilitaste. Puedes utilizarla para las comunicaciones configuradas en el sistema y comprobar su funcionamiento con un correo de demostración dirigido a una cuenta autorizada.

> **Importante:** las cuentas de correo pueden utilizarse para comunicaciones de todo el sitio, incluidos los mensajes de recuperación de acceso. Comprueba la dirección y el destino antes de realizar cambios o pruebas. No incluyas contraseñas ni credenciales en las capturas del manual.

---

## 8. Preguntas frecuentes

**No veo el botón Pago.**
Tu usuario es de mesero: los meseros no cobran. Pide al cajero que cobre la cuenta.

**El punto de venta me pide abrir caja.**
No tienes un turno abierto. Escribe el fondo de caja y confirma (ver [Abrir el turno](#43-abrir-la-caja)).

**Un platillo no aparece en el menú.**
Puede estar desactivado, no tener precio en la lista de la caja o pertenecer a una categoría que esa caja no muestra. Avisa al gerente.

**El pedido no llegó a cocina.**
Revisa que hayas pulsado **Comandar** o el botón verde **Enviar**: los platillos agregados sin enviar no llegan a cocina.

**El arqueo me da faltante.**
Vuelve a contar los billetes y revisa los pagos con tarjeta y transferencia y las entradas o salidas de efectivo. Si persiste, anótalo en la observación y avisa al supervisor.

**Se fue el internet.**
Espera a que vuelva y pulsa **Reintentar conexión**. Lo que ya estaba guardado no se pierde.

**Olvidé mi contraseña.**
En la pantalla de inicio pulsa **¿Olvidaste tu contraseña?** Si no te llega el correo, pide al administrador que te la restablezca.

**¿Cómo consulto dudas rápidas dentro del sistema?**
Si tu sitio tiene habilitado el **Asistente IA de LEAF**, puedes consultarle dudas operativas o procesos paso a paso directamente desde el escritorio. Además, las pantallas principales de configuración muestran una guía rápida integrada al final del formulario.

**No veo mi empresa, sucursal o caja.**
LEAF ERP aísla la información por **Empresa** y **Sucursal** mediante **Permiso de usuario**. Pide al administrador que revise los permisos asignados a tu cuenta.
