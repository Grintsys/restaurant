## Restaurant

Módulo de gestión de restaurantes (**Custom App** independiente) para **LEAF ERP v14** sobre **Frappe / ERPNext v14**.

#### License

MIT

---

## Entregas académicas (Semanas 1 a 10)

- Participante: **Manuel Padilla**, Ingeniería en Informática, CEUTEC.
- Token de identificación de la entrega: **`LEARN-CAP-57D6DFA7`**.
- Repositorio principal (Upstream académico): `https://github.com/SOLFAHSA/restaurant.git`
- App en línea (HTTPS): [bienvenida](https://demo.grintsys.com/restaurant-welcome) · [inicio de sesión](https://demo.grintsys.com/login)
- Rama activa de desarrollo: `feature/modulo-restaurante`

| Módulo | Documento | Bitácora |
| :--- | :--- | :--- |
| 1 · De la idea al primer despliegue | [Visión, Lean Canvas e hipótesis](docs/vision.md) | [Semana 1](docs/bitacora/semana-1.md) |
| 2 · Del cliente al backlog | [Mapa de historias](docs/mapa-historias.md) · [Plan](docs/plan.md) | [Semana 2](docs/bitacora/semana-2.md) |
| 3 · Datos que sostienen el negocio | [Modelo de datos](docs/modelo-datos.md) · [Export de la base](docs/db-export.json) | [Semana 3](docs/bitacora/semana-3.md) |
| 4 · Usuarios, cuentas y roles | [Matriz de permisos](docs/permisos.md) | [Semana 4](docs/bitacora/semana-4.md) |
| 5 · El MVP en manos de usuarios | [Pruebas con usuarios](docs/pruebas-usuarios.md) | [Semana 5](docs/bitacora/semana-5.md) |
| 6 · Arquitectura y oficio diario | [Arquitectura](docs/arquitectura.md) · [Decisiones](docs/decisiones/) | [Semana 6](docs/bitacora/semana-6.md) |
| 7 · Calidad comprobable | [Estrategia de pruebas](docs/pruebas.md) | [Semana 7](docs/bitacora/semana-7.md) |
| 8 · Seguridad y confianza | [Revisión de seguridad](docs/seguridad.md) | [Semana 8](docs/bitacora/semana-8.md) |
| 9 · Listo para el mercado | [Operación y rendimiento](docs/operacion.md) | [Semana 9](docs/bitacora/semana-9.md) |
| 10 · Lanzamiento | [Manual de usuario por rol](docs/manual.md) · [Presentación del producto](https://demo.grintsys.com/presentacion) ([archivo](restaurant/www/presentacion.html)) | [Semana 10](docs/bitacora/semana-10.md) |

Este token identifica la entrega académica del participante; no modifica la
licencia ni la atribución del proyecto Grintsys.

**Estado:** repositorio de la Custom App estructurado bajo control del autor en
`SOLFAHSA/restaurant` para evaluación docente y preparado para integración vía
**Fork / Merge** hacia la organización **Grintsys**, con entorno en línea publicado bajo HTTPS en `https://demo.grintsys.com/login`.

---

## Qué hace hoy

El módulo cubre el servicio completo de un restaurante y deja la parte contable en ERPNext:

- **Salón:** áreas, mapa de mesas, cuentas, traslado, unión y división de cuentas.
- **Cocina:** comandas por estación y pantalla de cocina (KDS) con etapas y tiempos.
- **Caja:** turno, cobro, factura SAR con CAI e ISV, entradas y salidas de efectivo, arqueo y cierre con su ticket impreso.
- **Pantalla del cliente:** la cuenta en vivo en un segundo monitor, con la publicidad de cada caja o las fotos del menú.
- **Gerencia:** tablero, reportes con exportación y bitácora de auditoría.
- **Configuración:** cada caja se configura en su Perfil de POS ([decisión 007](docs/decisiones/007-configuracion-en-el-perfil-de-pos.md)).

**Pendiente a propósito:** el autopedido del comensal por celular o kiosco. Las casillas existen en el Perfil de POS, pero todavía no hay una pantalla para el comensal.

---

## Tecnologías y por qué las elegí

Grintsys desarrolla LEAF ERP sobre Frappe y ERPNext v14, así que el módulo debía vivir ahí. Dentro de ese marco, cada pieza tiene una razón:

| Pieza | Para qué la uso | Por qué |
| :--- | :--- | :--- |
| **Frappe Framework v14** | Servidor, API, permisos y pantallas | Es la base de LEAF ERP: usuarios, roles, sesiones y formularios ya vienen resueltos. |
| **ERPNext v14 (Grintsys)** | Factura, impuestos, contabilidad e inventario | Ya cumple las reglas fiscales de Honduras; duplicarlas sería un riesgo contable. |
| **POS Awesome v14** | Apertura, cierre y movimientos de caja | Grintsys ya lo usa; aprovecho sus documentos de turno. |
| **Python 3.11** | Reglas del negocio | Es la versión que usa el entorno de LEAF con Frappe v14. |
| **JavaScript y SCSS con `bench build`** | Pantallas de caja, cocina y mesas | Frappe los compila sin agregar otro framework ([decisión 006](docs/decisiones/006-pos-en-partes-con-bundle-de-esbuild.md)). |
| **MariaDB** | Base de datos | Es la base que usa LEAF ERP. |
| **Redis y Socket.IO** | Caché, colas y avisos en vivo a cocina | Vienen con Frappe. |
| **Docker** | Entorno de desarrollo | Es el entorno oficial de Grintsys y evita diferencias entre computadoras. |
| **GitHub Actions y Playwright** | Pruebas automáticas en cada cambio | Corren el flujo real en un navegador antes de mezclar. |
| **Telegram y correo** | Avisos de descuadre, errores y contraseñas | Servicios externos sencillos, con reintento si Telegram falla. |

**Lo que no usé y por qué**

- **Una app separada con su propia base de datos:** obligaría a duplicar productos, clientes, impuestos y facturas.
- **Vue o React para la pantalla de caja:** el bundle de Frappe alcanza y mantiene un solo estilo de código.
- **Modificar el núcleo de ERPNext o de Frappe:** cada actualización de Grintsys chocaría con mis cambios.
- **Un motor propio de impuestos o numeración fiscal:** es responsabilidad de ERPNext.

---

## Definición de Hecho

Doy una historia por terminada cuando:

- [ ] cumple sus criterios de aceptación con datos guardados en la base;
- [ ] el servidor valida sus permisos y reglas, no solo la pantalla;
- [ ] tiene pruebas automáticas y el pipeline está en verde;
- [ ] entró por un pull request con descripción y autorrevisión;
- [ ] está documentada, y la decisión importante tiene su registro;
- [ ] la comprobé en la app publicada.

---

## Configuración y claves

Frappe no usa un archivo `.env`. La configuración privada de cada sitio está en `sites/<sitio>/site_config.json`, que **nunca se sube a Git**. Estos son los nombres, sin valores:

| Clave o pantalla | Para qué sirve |
| :--- | :--- |
| `db_name`, `db_password`, `db_host` | Conexión con MariaDB. Las crea `bench new-site`. |
| `encryption_key` | Cifra los secretos guardados. Sin ella no se recuperan al restaurar un respaldo. |
| `host_name` | Dirección pública del sitio, usada en los enlaces de los correos. |
| `developer_mode` | Solo `1` en desarrollo. En producción, apagado. |
| Pantalla **Alertas de Telegram** | Token del bot y chat. El token se guarda cifrado ([decisión 008](docs/decisiones/008-alertas-de-telegram-en-una-pantalla-propia.md)). |
| Pantalla **Cuenta de correo** | Servidor de salida para facturas, contraseñas y errores. |

Las pruebas de navegador leen sus usuarios y contraseñas de variables de entorno, descritas en [`e2e/README.md`](e2e/README.md).

---

## Arquitectura del repositorio y modelo de integración (SOLFAHSA ➔ Grintsys)

Siguiendo la regla arquitectónica de **LEAF ERP v14** (*ERPNext como motor transaccional y principio Zero-Fork sobre el Core*), todo el desarrollo del módulo Restaurante reside en esta **Custom App independiente (`restaurant`, Nivel 3 / Categoría C)**, al mismo nivel modular que `frappe`, `erpnext`, `posawesome` y `hrms`.

```text
SOLFAHSA/restaurant (Upstream / Práctica Profesional CEUTEC)
   │
   ├──► Evaluación Docente (Control de versiones, bitácora, visión y releases)
   │
   └──► Fork & Pull Request / Sync Fork ──► Grintsys/restaurant (Repositorio Empresarial)
                                                │
                                                └──► bench get-app / install-app en entornos de prueba LEAF ERP v14
```

Este esquema garantiza:

1. **Autonomía académica:** el autor conserva control total del repositorio origen (`https://github.com/SOLFAHSA/restaurant.git`) para auditoría de commits, documentación y etiquetas de evaluación.
2. **Soberanía empresarial para Grintsys:** Grintsys puede realizar un **Fork** hacia `https://github.com/Grintsys/restaurant.git` (exactamente igual que el modelo utilizado en `Grintsys/POS-Awesome-14.git`), revisar cada avance y sincronizarlo en sus servidores de prueba sin afectar ni modificar los repositorios base (`frappe14` y `erpnext14`).

---

## Guía de instalación en Frappe Bench v14

### 1. Requisitos previos del entorno

- **Frappe Bench v14** ejecutándose con **Python 3.11.x** (obligatorio para compatibilidad con dependencias de Frappe v14).
- Aplicaciones base instaladas en el sitio:
  - `frappe` (`version-14`)
  - `erpnext` (`version-14`)
  - `posawesome` (`version-14`)

### 2. Instalación directa en un entorno de desarrollo

Desde el directorio del Bench (`/workspace/development/frappe-bench`):

```bash
# 1. Descargar la Custom App desde el repositorio principal
bench get-app --branch feature/modulo-restaurante https://github.com/SOLFAHSA/restaurant.git

# 2. Instalar la aplicación en el sitio (ejemplo: development)
bench --site development install-app restaurant

# 3. Ejecutar migraciones para sincronizar Workspace, Custom HTML Block y Fixtures
bench --site development migrate

# 4. Compilar recursos (obligatorio: el POS se carga desde un bundle) y limpiar caché
bench build --app restaurant
bench --site development clear-cache
```

### 3. Flujo de Fork, sincronización y despliegue para Grintsys

Para integrar y actualizar esta aplicación dentro de los entornos de prueba de **Grintsys**:

#### Paso A: Crear el Fork en la organización Grintsys
1. Iniciar sesión en GitHub con una cuenta con permisos en la organización `Grintsys`.
2. Abrir `https://github.com/SOLFAHSA/restaurant` y pulsar el botón **Fork**.
3. Seleccionar como propietario (**Owner**) a `Grintsys` y conservar el nombre `restaurant` (`https://github.com/Grintsys/restaurant.git`).
4. Desmarcar la opción *"Copy the default branch only"* si se desea copiar también la rama `feature/modulo-restaurante`.

#### Paso B: Instalar desde el Fork de Grintsys en servidores de prueba
```bash
cd /workspace/development/frappe-bench
bench get-app --branch feature/modulo-restaurante https://github.com/Grintsys/restaurant.git
bench --site development install-app restaurant
bench --site development migrate
bench build --app restaurant
bench --site development clear-cache
```

Después de instalar en un sitio nuevo, activa el perfil de Restaurante en Stock Settings (ver «Ajustes obligatorios en un sitio nuevo», más abajo).

#### Paso C: Actualizar el Fork de Grintsys cuando existan nuevos commits en `SOLFAHSA/restaurant`
Puede realizarse desde la interfaz web de GitHub pulsando **Sync fork ➔ Update branch**, o desde la terminal del repositorio clonado:

```bash
cd /workspace/development/frappe-bench/apps/restaurant

# Registrar el repositorio del practicante como upstream (solo la primera vez)
git remote add upstream https://github.com/SOLFAHSA/restaurant.git

# Descargar y fusionar los nuevos avances verificados
git fetch upstream
git checkout feature/modulo-restaurante
git merge upstream/feature/modulo-restaurante

# Subir los cambios revisados al Fork oficial de Grintsys
git push origin feature/modulo-restaurante

# Aplicar cambios en el sitio de pruebas de Frappe
cd /workspace/development/frappe-bench
bench --site development migrate
bench build --app restaurant
bench --site development clear-cache
```

### 4. Ajustes obligatorios en un sitio nuevo

**Perfil de Restaurante en Stock Settings.** El ERPNext de Grintsys oculta la pestaña **Restaurante** del Producto (`Item`) hasta que se activa su perfil. Sin este paso no se pueden configurar recetas, opciones ni el color del platillo.

1. Abre **Configuración de inventario** (`/app/stock-settings`).
2. En la pestaña **Item Profile Settings**, sección **Active Item Profiles**, marca **Enable Restaurant Profile (Restaurante)** (campo `enable_restaurant_profile`).
3. Pulsa **Guardar**.

Hazlo desde el formulario: al guardar, ERPNext crea los ajustes de propiedad (`Property Setter`) que muestran los campos `restaurant_tab`, `restaurant_recipe_enabled`, `restaurant_options_enabled`, `restaurant_color` y `restaurant_configuration` del Producto. Cambiar el valor directo en la base de datos no los crea. El sitio temporal del CI lo activa en `restaurant/tests/e2e_seed.py`.

**`bench build` en cada despliegue.** La pantalla del POS se carga desde los bundles `restaurant_pos.bundle.js` y `restaurant_pos.bundle.css`, que se compilan en `restaurant/public/dist` (carpeta generada, fuera de Git). Después de cada `git pull`, `bench update` o cambio del POS, ejecuta:

```bash
bench build --app restaurant
bench --site development clear-cache
```

Si se omite, el POS sigue mostrando la versión anterior o no abre porque no encuentra el bundle. Consulta la [decisión 006](docs/decisiones/006-pos-en-partes-con-bundle-de-esbuild.md).

---

## Página de bienvenida

La página utiliza una plantilla Jinja de Frappe y no requiere compilar un bundle.

- Plantilla: `restaurant/www/restaurant-welcome.html`.
- Ruta web: `/restaurant-welcome`.
- URL de desarrollo: `http://localhost:8000/restaurant-welcome`.

Los archivos de `www` se sirven mediante el enrutador web nativo de Frappe. Esta página no es una ruta de Desk bajo `/app`; registrar un módulo en `config/desktop.py` no crea una página de Desk.

### Después de instalar la app

Desde el directorio del Bench, verifica la instalación y el entorno Python:

```bash
bench --site development list-apps
env/bin/python -c "import restaurant; print(restaurant.__file__)"
bench --site development clear-cache
```

Si el servidor ya estaba iniciado al instalar la app y muestra `ModuleNotFoundError: No module named 'restaurant'`, detén y vuelve a iniciar el servidor web o la sesión **Bench Web** de VS Code. El proceso existente no incorpora automáticamente la nueva instalación editable de Python, especialmente con `--noreload`.

Usa el entorno virtual del Bench con Python 3.11.x. Ejecuta un solo servidor por puerto: detén el proceso web existente antes de iniciar otra sesión de depuración o `bench start`.

## Cambio de identificador de una instalación existente

El identificador de app, paquete Python y módulo es `restaurant` / `Restaurant`. La migración desde el nombre anterior (`leaf_restaurant`) ya se aplicó en todos los sitios del proyecto, así que el script de una sola vez se retiró del código. Si aparece un sitio con el nombre anterior, respalda su base de datos, **no desinstales la app** y recupera el procedimiento desde el historial: `git show ff27ff4:README.md` y `git show ff27ff4:restaurant/migrate_app_name.py`.

## Meseros y sucursales

El acceso **Meseros** del Workspace Restaurante utiliza el DocType nativo `Employee`
y filtra por el cargo (`Designation`) **Mesero**. No crea otro registro de personal
ni modifica los campos o permisos globales de Empleado.

1. En **Restaurante → Configuración → Sucursales**, registra las sucursales reales
   con el DocType nativo `Branch`. No es necesario crear otra empresa por sucursal.
2. En **Restaurante → Personal → Meseros**, pulsa **Nuevo**. Mientras el filtro del
   cargo siga aplicado, Frappe completa el cargo **Mesero** en la nueva ficha.
3. Completa los campos obligatorios nativos: nombre, empresa, género, fecha de
   nacimiento y fecha de ingreso. Selecciona la sucursal y el estado laboral.
   El nombre completo se construye a partir del nombre y los apellidos.
4. El teléfono (`cell_number`) es opcional. Una cuenta de usuario también es
   opcional; este cambio no crea cuentas ni asigna permisos de acceso.

La lista incluye los estados nativos Activo, Inactivo, Suspendido y Retirado.
El nombre traducido de cada estado depende del idioma de la sesión. El campo
Sucursal sigue siendo opcional en el esquema nativo: debe seleccionarse al
registrar un mesero para indicar dónde trabaja. Asociar una sucursal no impone
por sí solo restricciones de acceso por sucursal.

Los accesos respetan los permisos nativos: Administrator puede administrarlos;
los responsables de personal requieren los roles correspondientes, como
`HR User` o `HR Manager`. El filtro de Meseros organiza la vista y puede quitarse;
no reemplaza los permisos de seguridad.

La app versiona únicamente el cargo **Mesero** en `restaurant/fixtures/designation.json`.
Los empleados, teléfonos y sucursales de cada sitio no se exportan como fixtures.
Frappe importa esta configuración al instalar o migrar la app por el flujo nativo.

## Áreas del restaurante

El acceso **Restaurante → Configuración → Áreas** abre una pantalla Desk
propia en `/app/restaurant-location`, respaldada por el nuevo DocType independiente
`Restaurant Area`, módulo `Restaurant`. La pantalla reproduce la estructura y
los colores del mockup, con información general, vista previa, configuración
operativa y las mesas vinculadas.

Esta decisión responde a la solicitud explícita de mantener las áreas operativas
exclusivas del restaurante. `Location` y sus campos previos se conservan para
compatibilidad; no se copian ni eliminan sus registros. La fuente de verdad de
las nuevas áreas es `Restaurant Area`. Esta funcionalidad corresponde a una etapa
posterior a la inducción documentada en la semana 1.

Para registrar un área:

1. Registra primero la sucursal real desde **Sucursales**, si aún no existe.
2. Abre **Áreas** y pulsa **Nueva área**.
3. Completa nombre del área, sucursal y capacidad; el nombre es único en el
   sitio. Usa nombres como **Centro - Terraza** y **Norte - Terraza** si corresponde.
4. Selecciona estado, visibilidad, orden, color e icono o imagen. El mesero
   es opcional; debe estar activo, tener cargo **Mesero** y
   pertenecer a la sucursal elegida.
5. Pulsa **Guardar área**. El registro se puede reabrir desde el listado.

El formulario nativo sigue disponible en `/app/restaurant-area`; su botón
**Abrir diseño de áreas** permite regresar al editor visual. Los controles
se adaptan a móvil. Los roles autorizados son `System Manager` y
`Restaurant Manager`, respetando las restricciones por sucursal.

Las mesas de cada área se crean y se acomodan en el **Mapa de mesas**, y sus
comandas llegan a la **Cocina KDS**. La impresión se define en cada comanda, no en el área.

Para instalar esta versión en un sitio autorizado, ejecuta desde el Bench:

```bash
bench --site development migrate
bench --site development clear-cache
```

Reinicia el servidor si se ejecutaba sin recarga automática. No se necesita
compilar un bundle para los archivos de esta Page. Consulta la
[decisión de arquitectura y evidencia de pruebas](docs/ubicaciones.md).

## Pantalla de inicio de Restaurante

El Workspace `/app/restaurante` utiliza el bloque nativo `Custom HTML Block`
**Restaurant Dashboard**, versionado en `restaurant/fixtures/custom_html_block.json`.
El HTML, CSS y JavaScript del bloque reproducen las cuatro secciones del mockup:
Operación diaria, Catálogo, Clientes y reportes, y Configuración. Los estilos están
aislados en el Shadow DOM del bloque; la barra lateral y los demás Workspaces
conservan su presentación nativa. Los iconos provienen del sprite SVG de Frappe,
del conjunto Font Awesome incluido en LEAF y del icono de restaurante existente.

Los accesos de productos, grupos, precios, meseros y clientes abren los
documentos nativos. **Punto de venta** abre la caja del restaurante
(`/app/restaurant-pos`), con las vistas Mesas, Caja y Órdenes. **Mapa de mesas**,
**Comandas**, **Cocina KDS**, **Áreas**, **Tablero** y **Reportes** abren las pantallas
de este módulo. **Configuración** conserva los accesos a sucursales, listas de
precios y unidades de medida. Cada acceso respeta los permisos del usuario.

Para editar esta portada desde Desk, utiliza el registro **Custom HTML Block →
Restaurant Dashboard**, modifica sus campos HTML/CSS/JavaScript y exporta los
fixtures de `restaurant`. Conserva el nombre del bloque porque el Workspace
lo referencia. En la tabla **Custom Blocks** del Workspace, conserva también
`label = Restaurant Dashboard`: el renderizador de Frappe v14 busca el bloque
por esa etiqueta. Cambiarla por «Restaurante» deja la portada sin contenido; los
títulos visibles en español se definen dentro del HTML, no en esa referencia.
Después de actualizar la configuración local, recarga el navegador
con `Ctrl + Shift + R`.

## Datos semilla para desarrollo

El script de demostración crea cuatro sucursales, 24 áreas y un catálogo de
12 productos con precios de ejemplo en HNL. Solo se permite en el sitio
`development`, con modo desarrollador y permisos de administrador. No se ejecuta
al instalar o migrar la app y no genera ventas ni movimientos de inventario.

```bash
bench --site development execute restaurant.demo_data.seed
```

Es idempotente: una segunda ejecución no duplica registros. Los nombres usan
el prefijo `DEMO-REST`; ante un conflicto no sobrescribe registros existentes.
Consulta el [contenido, las pruebas y los límites del conjunto](docs/datos-semilla.md).

## Paginación y búsqueda de áreas

El listado de `/app/restaurant-location` consulta páginas en el servidor mediante
la API de la app y `frappe.get_list`, conservando los permisos de rol y por sucursal.
Muestra 12 áreas por defecto y permite seleccionar 24 o 48. Los controles
**Anterior** y **Siguiente** muestran el rango de registros de la página actual.

La búsqueda por nombre o sucursal se ejecuta después de una breve pausa al
escribir o al pulsar Enter, y vuelve a la primera página. Se conserva la semántica
LIKE de Frappe: `%` y `_` actúan como comodines sobre los registros autorizados.
Consulta el [contrato, las pruebas y los límites de paginación](docs/paginacion-ubicaciones.md).

## Modelo de datos del producto

El [modelo de datos](docs/modelo-datos.md) reúne diagramas entidad–relación en
Mermaid, el diccionario de campos, restricciones y políticas de eliminación.
Conserva la entrega de la semana 3 y agrega en la sección 11 las 23 entidades
propias que existen hoy. El [export de la base](docs/db-export.json) sale de la base real.

## Configuración de platillos en Producto

El formulario completo de Item incorpora la pestaña Restaurante con Activar receta
y Activar opciones del platillo. Desde el acceso Productos y platillos del
Workspace, Agregar producto abre el formulario completo sin deshabilitar la
entrada rápida global de Item.

Después de guardar el producto se pueden configurar componentes con cantidades y
unidades, y grupos de selección con adicionales cero o positivos. La receta se
conserva en un Product Bundle nativo deshabilitado; los grupos pertenecen a la app.
Al facturar, los insumos salen del inventario con la factura nativa
([decisión 003](docs/decisiones/003-componentes-de-combo-en-la-factura.md)).

Consulta la [guía de configuración e ingreso manual](docs/configuracion-platillos.md).
