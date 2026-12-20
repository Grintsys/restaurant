// Part B: a waiter serves a table from start to kitchen in the browser, as in a real service:
// opens a free table, takes the order, corrects it, adds a kitchen note, checks product and order
// information, sends it to the kitchen, moves the guests to another table and cannot cancel what the
// kitchen already has without a supervisor. Every step reads the real order from the server.
// At the end a supervisor cancels the test order (it is logged), so the tables are free again.
// Never run it against production.
const { test, expect } = require("@playwright/test");
const { addProduct, getDoc, itemName, listDocs, login, openPos, postMethod } = require("./helpers");

const RUN = `E2E ${Date.now().toString(36).toUpperCase()}`;
const SECOND_ITEM = process.env.E2E_ITEM_2 || "Cerveza Imperial 355 ml";

const state = { order: null, firstTable: null };

async function serverOrder(page) {
    const [row] = await listDocs(page, "Restaurant Order", [["reference_note", "=", RUN]], ["name"]);
    expect(row, "La orden existe en el servidor").toBeTruthy();
    state.order = row.name;
    return getDoc(page, "Restaurant Order", row.name);
}

function activeItems(order) {
    return order.items.filter(row => !row.is_cancelled);
}

test.describe.serial("Parte B: el mesero atiende una mesa", () => {
    let page;

    test.beforeAll(async ({ browser }, testInfo) => {
        page = await browser.newContext({ ...testInfo.project.use }).then(context => context.newPage());
        await page.setViewportSize({ width: 1600, height: 950 });
        await login(page, "WAITER");
    });

    test.afterAll(async ({ browser }, testInfo) => {
        if (state.order) {
            const supervisor = await browser.newContext({ ...testInfo.project.use }).then(context => context.newPage());
            await login(supervisor, "ADMIN");
            const response = await postMethod(supervisor, "restaurant.pos.cancel_pos_order", {
                order_name: state.order, reason: "Limpieza de la prueba automática E2E",
            });
            if (!response.ok()) {
                console.warn(`No se pudo cancelar ${state.order} (${response.status()}). Cancélala a mano: el supervisor de prueba necesita permiso sobre las cuentas del mesero.`);
            }
            await supervisor.context().close();
        }
        await page.context().close();
    });

    test("B1 · Dado un mesero, cuando abre una mesa libre con 3 comensales, entonces la cuenta queda a su nombre en esa mesa", async () => {
        await openPos(page);
        await page.locator(".rpos-nav-tab", { hasText: "Mesas" }).click();
        const table = page.locator('[data-action="click-map-table"][data-status="Disponible"]').first();
        state.firstTable = await table.getAttribute("data-table");
        await table.click();
        const modal = page.locator(".rpos-modal-backdrop");
        await modal.locator("[data-acc-ref]").fill(RUN);
        await modal.locator("[data-acc-guests]").fill("3");
        await modal.locator("[data-acc-submit]").click();
        await expect(modal).toBeHidden();

        const order = await serverOrder(page);
        expect(order.restaurant_table).toBe(state.firstTable);
        expect(order.guests).toBe(3);
        expect(order.status).toBe("En curso");
        expect(order.waiter_name, "La cuenta queda a nombre del mesero").toBeTruthy();
    });

    test("B2 · Cuando agrega dos productos, sube la cantidad de uno y quita el otro, entonces la cuenta guarda solo lo correcto", async () => {
        await addProduct(page, itemName());
        await addProduct(page, SECOND_ITEM);
        await page.locator("[data-line-idx]", { hasText: itemName() }).first().click();
        await page.locator('.rpos-key[data-key="2"]').click();
        await expect(page.locator("[data-line-idx]", { hasText: itemName() }).first()).toContainText("2");
        await page.locator("[data-line-idx]", { hasText: SECOND_ITEM }).first().click();
        await page.locator('.rpos-key[data-key="BACK"]').click();
        await expect(page.locator("[data-line-idx]", { hasText: SECOND_ITEM })).toHaveCount(0);

        await expect(async () => {
            const items = activeItems(await serverOrder(page));
            expect(items.map(row => [row.item_name, Number(row.qty)])).toEqual([[itemName(), 2]]);
        }).toPass({ timeout: 15000 });
    });

    test("B3 · Cuando escribe una nota para cocina, entonces la línea la guarda", async () => {
        await page.locator("[data-line-idx]", { hasText: itemName() }).first().click();
        await page.locator('[data-action="open-note-modal"]').click();
        await page.locator("[data-note-text]").fill("Sin cebolla");
        await page.locator("[data-note-apply]").click();
        await expect(async () => {
            const [line] = activeItems(await serverOrder(page));
            expect(line.note).toBe("Sin cebolla");
        }).toPass({ timeout: 15000 });
    });

    test("B4 · Cuando abre Acciones › Información del producto, entonces ve su precio con y sin ISV y los totales de la cuenta", async () => {
        await page.locator("[data-line-idx]", { hasText: itemName() }).first().click();
        await page.locator('[data-action="open-actions-modal"]').click();
        await page.locator('[data-act-tile="product-info"]').click();
        const modal = page.locator(".rpos-modal-backdrop");
        await expect(modal.locator(".rpos-modal-header h3")).toContainText(itemName());
        await expect(modal).toContainText("Precio sin impuestos");
        await expect(modal).toContainText("Precio con impuestos");
        await expect(modal.locator("[data-product-stock]")).not.toContainText("Consultando");

        const order = await serverOrder(page);
        const [line] = activeItems(order);
        const money = value => Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        await expect(modal, "Total de impuestos de la cuenta").toContainText(money(order.tax_amount));
        expect(Number(line.rate)).toBeGreaterThan(0);
        await modal.locator("[data-modal-close]").first().click();
    });

    test("B5 · Cuando envía la cuenta a cocina, entonces cada producto queda enviado y la caja queda lista para otra orden", async () => {
        await page.locator('[data-action="send-kds"]').click();
        await expect(page.locator("[data-line-idx]")).toHaveCount(0);
        const order = await serverOrder(page);
        for (const row of activeItems(order)) expect(row.kds_status, `${row.item_name} enviado`).not.toBe("Pendiente");
        expect(order.kds_status).not.toBe("Sin enviar");
    });

    test("B6 · Cuando abre los detalles de su orden en Órdenes, entonces ve la sesión, quién la atiende y los comensales", async () => {
        const order = await serverOrder(page);
        await page.locator(".rpos-nav-tab", { hasText: "Órdenes" }).click();
        await page.locator(".rpos-order-search").fill(RUN);
        const row = page.locator(`[data-order-row="${order.name}"]`);
        await row.locator('[data-action="order-info"]').click();
        const modal = page.locator(".rpos-modal-backdrop");
        await expect(modal).toContainText("Detalles de la orden");
        await expect(modal).toContainText(order.name);
        await expect(modal).toContainText(order.waiter_name);
        await expect(modal.locator(".rpos-info-field", { hasText: "Comensales" })).toContainText("3");
        if (order.pos_opening_shift) await expect(modal).toContainText(order.pos_opening_shift);
        await modal.locator("[data-modal-close]").first().click();
    });

    test("B7 · Cuando traslada la cuenta a otra mesa libre, entonces la cuenta queda en la mesa nueva", async () => {
        const order = await serverOrder(page);
        await page.locator(`[data-order-row="${order.name}"]`).click();
        await page.locator('[data-action="load-selected-order"]').click();
        await expect(page.locator("[data-line-idx]").first()).toBeVisible();
        await page.locator('[data-action="open-actions-modal"]').click();
        await page.locator('[data-act-tile="transfer"]').click();
        const modal = page.locator(".rpos-modal-backdrop");
        await modal.locator('[data-transfer-tab="tables"]').click();
        // A free table moves the account; an occupied one would merge both accounts.
        await modal.locator("[data-destination-index]:not([disabled])", { hasText: "Disponible" })
            .filter({ hasNotText: "Ocupada" }).first().click();
        await modal.locator("[data-transfer-confirm]").click();
        await expect(modal).toBeHidden();

        await expect(async () => {
            const moved = await serverOrder(page);
            expect(moved.restaurant_table).toBeTruthy();
            expect(moved.restaurant_table).not.toBe(state.firstTable);
        }).toPass({ timeout: 15000 });
    });

    test("B8 · Dado un producto ya en cocina, cuando el mesero intenta quitarlo, entonces se le pide la autorización de un supervisor y nada cambia", async () => {
        await page.locator("[data-line-idx]", { hasText: itemName() }).first().click();
        await page.locator('.rpos-key[data-key="BACK"]').click();
        const modal = page.locator(".rpos-modal-backdrop");
        await expect(modal).toContainText(/supervisor/i);
        await modal.locator("[data-modal-close]").first().click();
        const [line] = activeItems(await serverOrder(page));
        expect(Number(line.qty)).toBe(2);
    });

    test("B9 · Cuando el mesero pide la precuenta, entonces sale numerada, con su mesa y su total, y avisa que no es fiscal", async () => {
        await page.keyboard.press("Escape");
        await page.locator('[data-action="open-actions-modal"]').click();
        await page.locator('[data-act-tile="precuenta"]').click();
        const ticket = page.frameLocator("[data-ticket-frame]").locator(".st-pre");
        await expect(ticket).toContainText("ESTA NO ES SU FACTURA FISCAL");
        const order = await serverOrder(page);
        expect(order.precuenta_number).toMatch(/^PRE-\d{5}$/);
        await expect(ticket).toContainText(order.precuenta_number);
        await expect(ticket).toContainText(order.name);
        await expect(ticket).toContainText(`Mesa: ${order.table_label}`);
        await expect(ticket).toContainText(order.waiter_name);
        const total = Number(order.grand_total - order.tip_amount);
        await expect(ticket).toContainText(total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    });
});
