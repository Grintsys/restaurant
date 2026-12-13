// Part A-1: what a restaurant manager configures before the first service, step by step in the browser.
// Every step also reads the real record from the server. All records use the "E2E" prefix and are
// deleted at the end, so the run can repeat on a development site. Never run it against production.
const { test, expect } = require("@playwright/test");
const { addGridRow, deleteDoc, field, fillField, fillGridCell, fillLink, getDoc, listDocs, login, openDialog, postMethod, saveForm } = require("./helpers");

const RUN = `E2E ${Date.now().toString(36).toUpperCase()}`;
const BRANCH = process.env.E2E_BRANCH || "DEMO-REST Sucursal Centro";
const ITEM_GROUP = process.env.E2E_ITEM_GROUP || "BISTRO";
const STAGES = ["Preparación", "Entrega", "Completado"];

const created = { area: null, tables: [], command: null, display: null, preset: null, denomination: null };

test.describe.serial("Parte A-1: configuración del restaurante (administrador)", () => {
    let page;

    test.beforeAll(async ({ browser }, testInfo) => {
        page = await browser.newContext({ ...testInfo.project.use }).then(context => context.newPage());
        await login(page, "ADMIN");
    });

    test.afterAll(async () => {
        await deleteDoc(page, "Restaurant Preparation Display", created.display);
        await deleteDoc(page, "Restaurant Command", created.command);
        await deleteDoc(page, "Restaurant Order Preset", created.preset);
        await deleteDoc(page, "Restaurant Cash Denomination", created.denomination);
        if (created.area) {
            // Ask the server for the area's tables: a step that failed midway may have created some.
            const tables = await listDocs(page, "Restaurant Table", [["restaurant_area", "=", created.area]], ["name"]);
            for (const table of tables) await deleteDoc(page, "Restaurant Table", table.name);
        }
        await deleteDoc(page, "Restaurant Area", created.area);
        await page.context().close();
    });

    test("A2 · Dado el administrador, cuando crea un área en Áreas, entonces queda guardada en su sucursal", async () => {
        await page.goto("/app/restaurant-location/new");
        const editor = page.locator(".ra-field-grid");
        await fillField(editor, "area_name", `${RUN} Terraza`);
        await fillLink(page, editor, "branch", BRANCH);
        await fillField(editor, "capacity", "20");
        await fillField(editor, "status", "Activa");
        await fillField(editor, "icon", "Terraza");
        await page.locator('[data-action="save"]').click();
        await page.waitForURL(url => /\/app\/restaurant-location\/(?!new)/.test(url.pathname));

        const [area] = await listDocs(page, "Restaurant Area", [["area_name", "=", `${RUN} Terraza`]], ["name", "branch", "capacity"]);
        expect(area, "El área existe en el servidor").toBeTruthy();
        created.area = area.name;
        expect(area.branch).toBe(BRANCH);
        expect(Number(area.capacity)).toBe(20);
    });

    test("A3 · Dada el área, cuando agrega dos mesas, entonces el área tiene esas dos mesas", async () => {
        for (const number of ["1", "2"]) {
            await page.locator('[data-action="add-table"]').click();
            const dialog = await openDialog(page);
            await fillField(dialog, "table_number", number);
            await expect(field(dialog, "shape"), "La forma viene elegida al abrir").toHaveValue("Cuadrada");
            await fillField(dialog, "seats", "4");
            await expect(field(dialog, "shape"), "La forma sigue elegida tras escribir los asientos").toHaveValue("Cuadrada");
            await dialog.locator(".btn-primary", { hasText: "Crear mesa" }).click();
            await expect(dialog).toBeHidden();
        }
        const tables = await listDocs(page, "Restaurant Table", [["restaurant_area", "=", created.area]], ["name", "table_number", "seats"]);
        created.tables = tables.map(row => row.name);
        expect(tables.map(row => row.table_number).sort()).toEqual(["1", "2"]);
    });

    test("A3 · Dadas las mesas, cuando coloca la mesa 1 en el mapa y guarda, entonces el plano la guarda en su lugar", async () => {
        await page.goto(`/app/restaurant-table-map/${encodeURIComponent(created.area)}`);
        await page.locator('[data-action="set-mode"][data-mode="design"]').click();
        await page.locator('[data-action="open-catalog"]').click();
        await page.locator('[data-action="modal-tab"][data-tab="tables"]').click();
        await page.locator('[data-action="add-catalog-item"][data-category="tables"]').first().click();

        await page.locator('[data-action="assign-table"]').last().click();
        const dialog = await openDialog(page);
        await expect(field(dialog, "assignment_mode")).not.toHaveValue("__new__");
        await dialog.locator(".btn-primary", { hasText: "Asignar a esta ubicación" }).click();
        await expect(dialog).toBeHidden();
        // Bootstrap fades the dialog and its dark backdrop out; until both are gone they still cover the map.
        await expect(page.locator(".modal:visible")).toHaveCount(0);
        await expect(page.locator(".modal-backdrop")).toHaveCount(0);

        // Drag the table like a user: grab its lower edge, because its centre holds the "Mesa 1" button.
        const element = page.locator('[data-role="canvas"] [data-element-id]').last();
        const box = await element.boundingBox();
        const grabX = box.x + box.width / 2;
        const grabY = box.y + box.height * 0.85;
        await page.mouse.move(grabX, grabY);
        await page.mouse.down();
        await page.mouse.move(grabX + 120, grabY + 80, { steps: 8 });
        await page.mouse.up();

        await page.locator('[data-action="save-map"]').click();
        await expect(page.getByText("Mapa de mesas guardado")).toBeVisible();

        const area = await getDoc(page, "Restaurant Area", created.area);
        const layout = JSON.parse(area.layout_json || "[]");
        const placed = layout.find(item => item.table_name);
        expect(placed, "La mesa quedó en el plano").toBeTruthy();
        expect(created.tables).toContain(placed.table_name);
        expect(placed.x).toBeGreaterThan(60);
    });

    test("A6 · Cuando crea un tipo de orden, entonces queda habilitado y no cambia el tipo por defecto", async () => {
        const before = await listDocs(page, "Restaurant Order Preset", [["is_default", "=", 1]]);
        await page.goto("/app/restaurant-order-preset/new");
        await fillField(page, "preset_name", `${RUN} Pedido`);
        await fillField(page, "color_bg", "#e0f2fe");
        await fillField(page, "color_border", "#0284c7");
        await saveForm(page, "restaurant-order-preset");
        created.preset = `${RUN} Pedido`;

        const preset = await getDoc(page, "Restaurant Order Preset", created.preset);
        expect(preset.is_default).toBe(0);
        const after = await listDocs(page, "Restaurant Order Preset", [["is_default", "=", 1]]);
        expect(after).toEqual(before);
    });

    test("A7 · Cuando crea una comanda con una categoría, entonces la estación recibe esa categoría", async () => {
        await page.goto("/app/restaurant-commands");
        await page.locator(".page-actions .primary-action", { hasText: "Agregar Comanda" }).click();
        const dialog = await openDialog(page);
        await fillField(dialog, "command_name", `${RUN} Barra`);
        await fillLink(page, dialog, "branch", BRANCH);
        await fillField(dialog, "print_mode", "Solo pantalla de cocina (sin imprimir)");
        await dialog.getByPlaceholder("Buscar grupo").fill(ITEM_GROUP);
        await dialog.locator(`.rc-group-list input[type="checkbox"][value="${ITEM_GROUP}"]`).check();
        await expect(dialog.locator("[data-selected-count]")).toHaveText("1 seleccionados");
        await dialog.locator(".btn-primary", { hasText: "Guardar" }).click();
        await expect(page.getByText("Comanda guardada")).toBeVisible();

        const [command] = await listDocs(page, "Restaurant Command", [["command_name", "=", `${RUN} Barra`]]);
        expect(command, "La comanda existe en el servidor").toBeTruthy();
        created.command = command.name;
        const doc = await getDoc(page, "Restaurant Command", command.name);
        expect(doc.groups.map(row => row.item_group)).toEqual([ITEM_GROUP]);
        expect(doc.branch).toBe(BRANCH);
    });

    test("A8 · Cuando crea una pantalla de cocina con tres etapas, entonces queda con esas etapas en orden", async () => {
        // "Nuevo" in the kitchen monitor opens the native form of the screen.
        await page.goto("/app/restaurant-kds");
        await page.locator('[data-kds-action="new-display"]').click();
        await expect(page).toHaveURL(/\/app\/restaurant-preparation-display\/new/);
        await fillField(page, "display_name", `${RUN} Cocina`);
        // The new form already brings one empty row, as for any required table: fill it first.
        const grid = page.locator('.frappe-control[data-fieldname="stages"]');
        const rows = grid.locator(".grid-body .grid-row");
        for (const [index, stage] of STAGES.entries()) {
            const row = index < await rows.count() ? rows.nth(index) : await addGridRow(grid);
            await fillGridCell(page, row, "stage", stage, { link: true });
        }
        await saveForm(page, "restaurant-preparation-display");
        await page.goto("/app/restaurant-kds");
        await expect(page.locator(".rkds-hub-card", { hasText: `${RUN} Cocina` })).toBeVisible();

        const [display] = await listDocs(page, "Restaurant Preparation Display", [["display_name", "=", `${RUN} Cocina`]]);
        expect(display, "La pantalla existe en el servidor").toBeTruthy();
        created.display = display.name;
        const doc = await getDoc(page, "Restaurant Preparation Display", display.name);
        const names = await Promise.all(doc.stages.map(async row => (await getDoc(page, "Restaurant Preparation Stage", row.stage)).stage_name));
        expect(names).toEqual(STAGES);
    });

    test("A9 · Cuando crea una denominación de efectivo, entonces queda con su valor y moneda", async () => {
        await page.goto("/app/restaurant-cash-denomination/new");
        await fillField(page, "denomination_label", `${RUN} Moneda L 0.37`);
        await fillLink(page, page, "currency", "HNL");
        await fillField(page, "denomination_type", "Moneda");
        await fillField(page, "unit_value", "0.37");
        await saveForm(page, "restaurant-cash-denomination");
        created.denomination = `${RUN} Moneda L 0.37`;

        const doc = await getDoc(page, "Restaurant Cash Denomination", created.denomination);
        expect(Number(doc.unit_value)).toBe(0.37);
        expect(doc.currency).toBe("HNL");
    });

    test("A10 · Dado un mesero, cuando intenta configurar, entonces la pantalla no se lo ofrece y el servidor lo rechaza", async ({ browser }, testInfo) => {
        const waiter = await browser.newContext({ ...testInfo.project.use }).then(context => context.newPage());
        await login(waiter, "WAITER");

        await waiter.goto("/app/restaurant-kds");
        await expect(waiter.locator(".rkds-hub-page-title")).toBeVisible();
        await expect(waiter.locator('[data-kds-action="new-display"]')).toHaveCount(0);

        // What must not happen: a direct call still cannot create an area or a station.
        const area = await postMethod(waiter, "restaurant.tables.location.save_location", {
            document: JSON.stringify({ doctype: "Restaurant Area", area_name: `${RUN} Prohibida`, branch: BRANCH, capacity: 5 }),
        });
        expect(area.status(), "El servidor rechaza al mesero por permisos").toBe(403);
        const station = await postMethod(waiter, "restaurant.pos_settings.commands.save_command", {
            document: JSON.stringify({ doctype: "Restaurant Command", command_name: `${RUN} Prohibida`, branch: BRANCH, groups: [{ item_group: ITEM_GROUP }] }),
        });
        expect(station.status(), "El servidor rechaza al mesero por permisos").toBe(403);
        expect(await listDocs(page, "Restaurant Area", [["area_name", "=", `${RUN} Prohibida`]])).toEqual([]);
        await waiter.context().close();
    });
});
