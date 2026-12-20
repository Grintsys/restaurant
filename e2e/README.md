# Pruebas de extremo a extremo (Playwright)

Pruebas con un navegador real, como las define `docs/pruebas.md`:

| Prueba | Criterio |
| :--- | :--- |
| `tests/flujo-central.spec.js` | Dado un cajero, cuando abre su turno si hace falta y cobra una cuenta en efectivo, entonces ve la factura SAR emitida |
| `tests/permiso-mesero.spec.js` | Dado un mesero, cuando agrega un producto a una cuenta, entonces no ve la opción de cobrar |
| `tests/configuracion.spec.js` | Parte A-1: el administrador crea un área, dos mesas, coloca una en el mapa, un tipo de orden, una comanda, una pantalla de cocina con tres etapas y una denominación; el mesero no puede configurar. Cada paso revisa el dato real en el servidor y al final borra lo que creó (prefijo «E2E») |
| `tests/catalogo.spec.js` | Parte A-2: el administrador del catálogo crea tres productos con ISV 15 %, ISV 18 % y exento, cambia un precio, arma un platillo con receta (paquete de productos nativo) y un grupo de opciones; el supervisor crea y modifica productos, pero no los borra, y el mesero no puede hacer ninguna de las tres cosas. Borra lo que creó; el platillo con receta queda desactivado, porque su receta no se puede borrar |
| `tests/mesero.spec.js` | Parte B: el mesero abre una mesa libre con 3 comensales, agrega dos productos seguidos, cambia la cantidad, quita uno, escribe una nota para cocina, consulta la información del producto, envía la cuenta a cocina, revisa los detalles de su orden, la traslada a otra mesa libre y no puede quitar lo que ya está en cocina sin un supervisor. Al final el supervisor cancela la cuenta de prueba (referencia «E2E …»). Si el supervisor de prueba está limitado a su propio empleado, no puede cancelarla: la prueba lo avisa y hay que cancelarla a mano |
| `tests/cocina.spec.js` | Parte C: el cajero envía un pedido a cocina; la pantalla de preparación lo muestra en la primera etapa y, cuando la cocina marca todos sus productos, el pedido pasa a la etapa de entrega. La pantalla de prueba («E2E …») toma la sucursal de la orden; al final el supervisor cancela la orden y apaga la pantalla |
| `tests/cierre-caja.spec.js` | Parte D: el cajero cobra una venta en efectivo y cierra la caja desde el menú del POS; si cuenta de más, el POS le avisa la diferencia antes de cerrar. Al contar lo esperado, el turno queda cerrado y el cierre nativo (POS Closing Shift) queda enviado |
| `tests/arqueo.spec.js` | Parte E: el cajero cobra una venta y hace un arqueo parcial desde el menú del POS: escribe el fondo de caja, cuenta un billete y registra un egreso. Antes de grabar no ve lo que dice el sistema; al grabar ve según sistema contra según cajero, el resultado y los botones para imprimir. El arqueo queda enviado con el fondo declarado y el turno sigue abierto |
| `tests/reportes.spec.js` | Parte R: el supervisor consulta las ventas por producto del mes y ve el mismo producto más vendido que el reporte nativo, y descarga el Excel; el mesero no tiene acceso a los reportes. Solo lee datos |

Corren contra el sitio de **desarrollo o de prueba** con datos semilla, **nunca contra producción**. La prueba del cajero emite una factura real en ese sitio.

## Requisitos (una sola vez, dentro del contenedor)

```bash
cd /workspace/development/frappe-bench/apps/restaurant/e2e
npm ci
npx playwright install chromium
```

En Debian 13 el navegador necesita además `libatk-bridge2.0-0t64` y `libcups2t64` (`sudo apt-get install`).

## Ejecutar

Las contraseñas se pasan al ejecutar; nunca se guardan en el código.

```bash
E2E_CASHIER_USER=cajero.prueba@leaf.local E2E_CASHIER_PASSWORD='...' \
E2E_WAITER_USER=mesero.prueba@leaf.local E2E_WAITER_PASSWORD='...' \
E2E_ADMIN_USER=supervisor.prueba@leaf.local E2E_ADMIN_PASSWORD='...' \
E2E_CATALOG_USER=admin.catalogo@leaf.local E2E_CATALOG_PASSWORD='...' \
npx playwright test
```

Para correr un solo archivo: `npx playwright test configuracion`, `npx playwright test catalogo` o `npx playwright test tests/mesero.spec.js` (con la ruta completa: «mesero» a secas también corre `permiso-mesero`).

Variables opcionales: `E2E_BRANCH` (sucursal de la configuración; por defecto `DEMO-REST Sucursal Centro`), `E2E_ITEM_GROUP` (categoría de la comanda y de los productos; por defecto `BISTRO`), `E2E_PRICE_LIST` (por defecto `Venta estándar`), `E2E_COMPANY_SUFFIX` (sufijo de las plantillas de ISV; por defecto `ED`), `E2E_INGREDIENTS` (componentes de la receta; por defecto `TAJA-001,CJ-001`), `E2E_BASE_URL` (por defecto `http://localhost:8000`) `E2E_ITEM` (producto sin opciones; por defecto `BALEADA`) y `E2E_ITEM_2` (segundo producto de la Parte B; por defecto `Cerveza Imperial 355 ml`). Si el cajero no tiene turno abierto, la prueba lo abre como lo haría él, con el efectivo inicial de `E2E_OPENING_CASH` (0 por defecto). El informe queda en `playwright-report/`.

## Ejecución automática en GitHub Actions (CI)

En cada pull request y en cada push a `feature/modulo-restaurante`, el trabajo **«Pruebas de navegador»** de `.github/workflows/ci.yml` ejecuta las 30 pruebas contra un sitio temporal `test_restaurant`:

1. Instala Bench, ERPNext v14 (Grintsys), POS Awesome y el módulo Restaurante mediante la acción local `.github/actions/instalar-bench`, y compila los paquetes del POS (`bench build --app restaurant`).
2. **Sin secretos de contraseña en GitHub:** genera una contraseña aleatoria efímera en cada corrida (`openssl rand -hex 16`), la protege en el registro con `::add-mask::` y ejecuta `bench --site test_restaurant execute restaurant.tests.e2e_seed.seed` pasándola en `E2E_PASSWORD`. El guion semilla verifica `allow_tests` y rechaza explícitamente el sitio `development` o cualquier entorno de producción.
3. En el sitio temporal de CI, el permiso de usuario `Employee` de `supervisor.prueba@leaf.local` se acota al DocType `Employee` (`applicable_for = "Employee"`), manteniendo el aislamiento por `Company` y permitiendo que la limpieza final (`afterAll`) de `tests/mesero.spec.js` cancele la orden de prueba del mesero sin error `403`.
4. Levanta el servidor Frappe y un worker en segundo plano sobre `http://localhost:8000`, instala Chromium y ejecuta `npx playwright test`.
5. Sube siempre (`if: always()`) `playwright-report/` y `test-results/` en el artefacto `reporte-pruebas-navegador` con retención de 14 días.
