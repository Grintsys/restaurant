# 006 · La pantalla del POS se divide en partes por área, unidas por un bundle de esbuild (10/12/2026)

**Estado:** Aceptada · **Issue:** #116 · **PR:** #125

## Contexto

La pantalla del POS (`/app/restaurant-pos`) vivía en dos archivos:

- `restaurant/restaurant/page/restaurant_pos/restaurant_pos.js`, con **6 903 líneas** y una sola clase.
- `restaurant/restaurant/page/restaurant_pos/restaurant_pos.css`, con **4 088 líneas**.

Frappe carga esos dos archivos tal cual al abrir la página, sin compilarlos. Con ese tamaño:

1. Cada cambio pequeño (un botón de caja, un aviso del cobro) obligaba a buscar dentro de miles de líneas que no tenían que ver con él.
2. Las revisiones de los PR mostraban un solo archivo enorme, y dos cambios de áreas distintas chocaban en el mismo archivo.
3. La regla del curso (semana 6) y la del proyecto piden archivos pequeños por funcionalidad, como ya se hizo con `pos.py` en la semana 7 (issue #27).

Frappe no permite que una página cargue varios archivos sueltos: carga solo el `.js` y el `.css` que llevan el nombre de la página.

## Decisión

1. **El JavaScript se divide en 10 partes por área**, en la misma carpeta de la página: `pos_core.js` (estado, permisos, totales y arranque), `pos_views.js`, `pos_events.js`, `pos_order_modals.js`, `pos_payment.js`, `pos_kitchen.js`, `pos_order_operations.js`, `pos_menu.js`, `pos_cash.js` y `pos_class.js`. Cada parte agrega sus métodos a la lista `LeafPosParts`; `pos_class.js`, siempre al final, arma la clase `LeafRestaurantPOS` con la clase base y todas las partes.
2. **Las partes se unen en `restaurant/public/js/restaurant_pos.bundle.js`**, que solo tiene los `import` en orden.
3. **Los estilos se dividen en 9 parciales SCSS** en `restaurant/public/css/pos/`, cortados por las secciones que ya tenía el archivo y unidos por `restaurant/public/css/restaurant_pos.bundle.scss` en el mismo orden de cascada.
4. **`restaurant_pos.js` queda en 14 líneas**: registra la página y pide los dos bundles con `frappe.require(["restaurant_pos.bundle.js", "restaurant_pos.bundle.css"])`. Es el mismo camino que usa el POS de ERPNext (`erpnext/selling/page/point_of_sale/point_of_sale.js` con `point-of-sale.bundle.js`).
5. **`bench build --app restaurant` compila los bundles con esbuild** (el compilador que Frappe v14 ya trae) a `restaurant/public/dist`, que va en `.gitignore` porque se genera.
6. **Los métodos se movieron sin cambiar ni una línea.** El guion que hizo el corte comprobó que las partes juntas son idénticas al original, y el CSS compilado es idéntico byte por byte al del archivo anterior.

## Alternativas consideradas

- **Dejar un solo archivo.** Descartada: es justo el problema que se quería resolver.
- **Cargar las partes con varias etiquetas `<script>` o `frappe.require` sueltos.** Descartada: cada parte sería una petición más al servidor, el orden de carga dependería de la red y la caché del navegador no sabría cuándo cambió una parte.
- **Reescribir el POS con un framework (Vue).** Descartada: es un cambio de comportamiento, no de orden, y exigiría volver a probar todas las pantallas. Esta decisión solo mueve código.
- **Un bundler propio (webpack, Vite).** Descartada: Frappe ya compila con esbuild todos los `*.bundle.js` y `*.bundle.scss` de `public/`; agregar otro duplicaría lo nativo.

## Consecuencias

- Cada área del POS se revisa y se cambia en su propio archivo; el más grande tiene 1 243 líneas (`pos_cash.js`).
- **Costo: hay que ejecutar `bench build --app restaurant` después de cada cambio del POS y en cada despliegue.** Sin ese paso el navegador sigue con la versión anterior o no encuentra el bundle. Por eso:
  - El CI lo ejecuta al final del trabajo «Pruebas del módulo (Frappe + ERPNext)», para comprobar que compila, y en «Pruebas de navegador» antes de abrir el POS.
  - La guía de instalación del README lo pide en cada despliegue.
- El paso de sintaxis del CI ya no pasa `node --check` sobre `*.bundle.js`, porque ese archivo solo tiene `import` y Node 18 no los acepta sueltos; lo valida la compilación.
- Las pruebas que ejecutan el código del POS (`precuenta_state.cjs`, `order_presets.cjs`, `pos_messages.cjs` y `test_order_invoice_totals.py`) leen las partes con un solo ayudante, `restaurant/tests/ui/pos_source.cjs`, que sigue el orden del bundle.
- Una parte nueva se agrega en dos lugares: el archivo en la carpeta de la página y su `import` en el bundle, antes de `pos_class.js`.
- Lección: también hay que correr la suite completa de Python tras un cambio solo de JavaScript, porque `test_pos_startup` lee la página del POS.

**Evidencia:** `restaurant/public/js/restaurant_pos.bundle.js`, `restaurant/public/css/restaurant_pos.bundle.scss`, `restaurant/restaurant/page/restaurant_pos/`; pruebas de interfaz del POS 6 de 6, prueba de totales que ejecuta el POS real 4 de 4 y pruebas de navegador 25 de 25, con el JavaScript dividido y otra vez con el CSS dividido (PR #125).
