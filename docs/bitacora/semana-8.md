# Bitácora de actividades — Semana 8

**Proyecto:** Desarrollo del módulo Restaurante para Leaf ERP

**Empresa receptora:** Grintsys

**Institución:** CEUTEC

**Asignatura:** Proyecto de Graduación Fase 1

**Etapa:** Semana 8 (30 de noviembre al 6 de diciembre de 2026) — Seguridad y confianza: revisión de las 5 amenazas, carga de archivos segura, privacidad, dependencias y reportes del módulo

**Tecnologías:** Frappe Framework v14, ERPNext v14 (Grintsys), POS Awesome, Python 3.11, JavaScript, Pillow, MariaDB, Redis, Playwright, Dependabot y GitHub Actions

## 1. Introducción

La semana 8 se dedicó a que el módulo sea **confiable**: se revisó el código contra las cinco amenazas más comunes de las aplicaciones web, se corrigió la carga de archivos, se publicaron el token de propiedad y la política de privacidad, se activó Dependabot y se corrigió la alerta que apareció. En paralelo se cerró el trabajo de reportes con exportación y se dejó el pipeline de pruebas en verde con el secreto que entregó Grintsys.

## 2. Objetivo de la semana

Revisar la seguridad del módulo y documentar lo encontrado y lo corregido en `docs/seguridad.md`; validar en el servidor las entradas, incluida la carga de archivos; publicar la política de privacidad y el token en la app en línea; mantener las dependencias sin vulnerabilidades críticas; y declarar los cinco flujos completos con sus pruebas en el pipeline.

## 3. Actividades realizadas

### 3.1. Por fecha

| Fecha | Actividad | Evidencia |
| :--- | :--- | :--- |
| 2 al 3/12 | Reportes con exportación a PDF y Excel: ventas por producto, por hora, por día, por modalidad, descuentos y anulaciones, cuadre de caja, tiempos de cocina y consumo de insumos; pruebas de descuentos, anulación de factura y extras del cobro | PR #66, #68, #72 a #79 |
| 3/12 | Las pruebas del pipeline corren sin secreto de base y solo lo detienen las fallas nuevas | PR #80 |
| 4/12 | Token de propiedad publicado en `/verificacion.txt`; política de privacidad en `/privacidad`; enlace de producción actualizado a `demo.grintsys.com`; correcciones menores de Grintsys (impuestos nativos) incorporadas | PR #82, #83, #84, #86 |
| 4 al 5/12 | Pipeline de pruebas en verde: instalación de POS Awesome sin aislamiento de compilación y sitio de pruebas con empresa base | PR #85, #87 |
| 5/12 | Carga de archivos segura: se valida el contenido real de las imágenes | PR #90 |
| 5/12 | Dependabot activado y configurado; alerta alta de Playwright corregida | PR #92, #93; PR #91 cerrado |
| 5/12 | `docs/seguridad.md`, `docs/db-export.json` y esta bitácora | PR de documentación de la semana 8 |

### 3.2. Revisión de las cinco amenazas

El resultado completo está en [`docs/seguridad.md`](../seguridad.md). Resumen:

| Amenaza | Hallazgo | Estado |
| :--- | :--- | :--- |
| Control de acceso roto | 64 métodos expuestos, ninguno acepta invitados | Verificado |
| Inyección y salida sin escapar | 18 consultas SQL, todas parametrizadas; unas 110 asignaciones a `innerHTML` por revisar a mano | SQL verificado; JavaScript pendiente |
| Datos expuestos | Sin secretos versionados; carga de imágenes corregida; política de privacidad publicada | Corregido |
| Configuración insegura | La app en línea envía 4 cabeceras de seguridad; falta CSP | Cabeceras verificadas; CSP pendiente |
| Componentes vulnerables | Una alerta alta en Playwright 1.49.1 | Corregida |

### 3.3. Carga de archivos segura

El sistema solo comprobaba la extensión de las imágenes, así que un programa renombrado a `.png` se aceptaba. Frappe revisa por su cuenta solo los `.jpg`. Se creó la función compartida `validate_image_upload` (`restaurant/utils.py`), que abre el archivo con Pillow y exige que sea una imagen real cuyo formato coincida con la extensión. Se usa en las áreas del restaurante y, desde ahora, también en las imágenes de Restaurant Settings (solo cuando cambian, para no bloquear datos viejos). El límite de tamaño no se programó: se reutiliza el que Frappe ya aplica al guardar el archivo. Se quitó AVIF de los formatos permitidos porque Pillow 10.3 no lo puede verificar.

Se escribieron 11 pruebas (`test_file_upload_security.py`): un `.exe`, un texto y una página con código disfrazados de imagen, un PNG con extensión GIF, rutas externas y rutas con `..`. Se comprobó que 3 de ellas fallan si se quita la revisión.

### 3.4. Token y política de privacidad

El token de propiedad quedó en `restaurant/www/verificacion.txt` y la política de privacidad en `restaurant/www/privacidad.html`, con una tabla de qué dato se guarda, para qué se usa y quién lo ve. Ambas se comprobaron en `https://demo.grintsys.com`: el token coincide con el del README y la página responde por HTTPS.

### 3.5. Dependabot

Se activaron las alertas y las actualizaciones de seguridad en GitHub y se agregó `.github/dependabot.yml` para `e2e/` (semanal) y las acciones del pipeline (mensual). Python no se declaró porque `pyproject.toml` no tiene dependencias: las instala bench con Frappe. Al activarlo apareció una alerta alta: Playwright 1.49.1 descargaba los navegadores sin verificar el certificado SSL (CVE-2025-59288). Dependabot propuso la versión 1.65.2, pero exige Node 20 y el pipeline usa Node 18, así que ese PR (#91) falló y se cerró. Se subió Playwright a la 1.55.1, la versión mínima que corrige la falla y mantiene Node 18; el pipeline lo confirmó y la alerta quedó corregida.

### 3.6. Cinco flujos completos

Cada flujo tiene su propia pantalla y su propio archivo de código.

| # | Flujo | Pantalla | Código de la pantalla | Pruebas |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Cobrar una cuenta y emitir la factura SAR | `/app/restaurant-pos` | `restaurant_pos.js` | `test_checkout_acceptance.py`, `test_mixed_payment.py` |
| 2 | Preparar los pedidos en la cocina | `/app/restaurant-kds` | `restaurant_kds.js` | `test_kds.py` (30 pruebas) |
| 3 | Administrar las áreas del restaurante | `/app/restaurant-location` | `restaurant_location.js` | `test_qa_comprehensive_audit.py`, `test_file_upload_security.py` |
| 4 | Consultar y exportar los reportes de ventas | `/app/restaurant-reports` | `restaurant_reports.js` | 11 archivos de pruebas de reportes |
| 5 | Diseñar el mapa de mesas de un área | `/app/restaurant-table-map` | `restaurant_table_map.js` | `test_qa_comprehensive_audit.py` |

### 3.7. Modelo de datos

Se generó `docs/db-export.json` desde la base de datos real del sitio `development`, con un script de solo lectura y en el formato que pide la plataforma (`generado_at`, `motor`, tablas con filas, columnas con llave primaria, índices y relaciones): **25 tablas** con datos físicos (Restaurant Settings es de tipo Single y no tiene tabla propia), 20 de ellas con registros, y **57 relaciones**. Frappe no usa llaves foráneas de MariaDB ni políticas por fila: las relaciones son campos Link que Frappe valida y los permisos se verifican en el servidor (`restaurant/pos_context.py`).

## 4. Issues y pull requests de la semana

| Tema | Pull request | Estado |
| :--- | :--- | :--- |
| Reportes con exportación (ventas por producto, hora, día, modalidad, descuentos, cuadre de caja, cocina, insumos) | #66, #68, #72 a #78 | Mezclados |
| Pruebas de descuentos, anulación y extras del cobro | #79 | Mezclado |
| Pipeline que solo se detiene por fallas nuevas | #80 | Mezclado |
| Token de verificación en `/verificacion.txt` | #82 | Mezclado |
| Política de privacidad en `/privacidad` | #83 | Mezclado |
| Correcciones menores de Grintsys (impuestos nativos y `.agents`) | #84 | Mezclado |
| Instalar POS Awesome en el pipeline | #85 | Mezclado |
| Enlace de producción a `demo.grintsys.com` | #86 | Mezclado |
| Sitio de pruebas con empresa base | #87 | Mezclado |
| Carga de archivos segura | #90 | Mezclado |
| Configuración de Dependabot | #92 | Mezclado |
| Playwright 1.55.1 (alerta CVE-2025-59288) | #93 | Mezclado |
| Actualización a Playwright 1.65.2 propuesta por Dependabot | #91 | Cerrado: exige Node 20 |
| Paridad fiscal con impuesto incluido y descuento de inventario por receta | #88, #89 | Abiertos, pendientes de validación de Grintsys; no se mezclan hasta entonces |

## 5. Pruebas ejecutadas y verificación

| Comprobación | Resultado |
| :--- | :--- |
| Suite completa del módulo antes de abrir el PR #90 | 361 pruebas: 11 fallas, todas ya conocidas (núcleo de ERPNext), **0 nuevas** |
| Pruebas nuevas de carga de archivos | 11 de 11 aprobadas; 3 fallan si se quita la revisión |
| Pipeline de la rama principal tras mezclar #90, #92 y #93 | Estilo, secretos y pruebas del módulo en verde |
| Alertas de Dependabot | 0 abiertas; la de Playwright figura como corregida |
| Cabeceras de la app en línea | HSTS, X-Frame-Options, X-Content-Type-Options y Referrer-Policy |
| `/verificacion.txt` y `/privacidad` en `demo.grintsys.com` | Responden; el token coincide con el del README |

**No se desactivó ninguna prueba.**

## 6. Uso de inteligencia artificial

Se usó Claude Code como asistente. Audita el proyecto contra el contenido de la semana, escribió el código y las pruebas de la carga de archivos, preparó el token, la política de privacidad y la configuración de Dependabot, comprobó la app en línea y redactó los borradores de documentación. Un asistente de IA (Antigravity) preparó el primer borrador de `docs/seguridad.md`, que después se revisó y se actualizó con lo corregido. Manuel decidió qué se hacía en cada paso, activó Dependabot en la configuración de GitHub, revisó los cambios y pidió la mezcla de los pull requests #90, #92 y #93, que ejecutó el asistente con su autorización. Las cifras de `docs/seguridad.md` se volvieron a contar con comandos antes de incluirlas; el detalle del análisis de permisos de los métodos expuestos (sección 1) es del borrador de Antigravity y no se repitió método por método.

## 7. Dificultades identificadas

- El pipeline de pruebas dejó de omitirse cuando Grintsys configuró el secreto, y destapó dos fallas de preparación: POS Awesome no se instalaba y el sitio de pruebas no tenía empresa base. Se resolvieron en los PR #85 y #87.
- El arreglo automático de Dependabot para Playwright exigía Node 20 y rompía el pipeline; hubo que elegir la versión mínima compatible.
- Un comando mal encadenado subió por error una rama vacía al repositorio de Grintsys (`Grintsys/frappe_docker14`); se detectó de inmediato, se borró y se comprobó que `main` quedó intacto. Desde entonces se confirma el repositorio remoto antes de subir.
- El enlace a la política de privacidad en el pie de página y el menú Ayuda es configuración del sitio y no viaja con el código; en la demo debe agregarse a mano.
- Grintsys trabaja en impuestos y recetas (PR #88 y #89); el módulo no los toca mientras tanto.

## 8. Aprendizajes de la semana

1. La extensión de un archivo es solo su etiqueta; la validación real se hace sobre su contenido, en el servidor.
2. Antes de programar una regla se mira lo que Frappe ya hace: el tamaño máximo ya existía, el tipo real no.
3. Un arreglo automático no se mezcla a ciegas: el pipeline demostró que subir de versión sin mirar la compatibilidad rompe el proceso.
4. Una prueba solo sirve si falla cuando debe: se quitó la revisión a propósito para comprobarlo.
5. Las cifras de un documento de seguridad se vuelven a contar antes de afirmarlas.

## 9. Próximas actividades

- Agregar el enlace a `/privacidad` en el pie de página y el menú Ayuda de la demo.
- Revisar a mano el escape de texto de usuario en `restaurant_pos.js` y los reportes.
- Revisar la validación de parámetros en los endpoints de dinero.
- Pedir a Grintsys una `Content-Security-Policy` y la comprobación de `developer_mode` y CORS.
- Comprobar en la demo que los cinco flujos funcionan.
- Adaptar los impuestos y las recetas del módulo cuando Grintsys entregue sus cambios.
