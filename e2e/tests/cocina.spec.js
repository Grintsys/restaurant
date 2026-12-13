// Part C: the kitchen works an order on its preparation screen (KDS), as in a real service:
// a cashier sends an order, the kitchen marks each product as it is ready and the order moves to the next stage.
// Every step reads the real ticket from the server. The screen uses the "E2E" prefix; at the end a supervisor
// cancels the test order and turns the screen off (its tickets keep it from being deleted).
// Never run it against production.
const { test, expect } = require("@playwright/test");
const { addProduct, itemName, listDocs, login, openPos, postMethod, updateDoc } = require("./helpers");

const RUN = `E2E ${Date.now().toString(36).toUpperCase()}`;
const STAGES = ["Preparación", "Entrega", "Completado"];

const state = { display: null, order: null };

// The screen itself is created in the browser in part A (A8); here it is only setup data,
// limited to the order's branch so it does not pick up other open orders.
async function createDisplay(page, branch) {
    const stages = [];
    for (const stageName of STAGES) {
        const [stage] = await listDocs(page, "Restaurant Preparation Stage", [["stage_name", "=", stageName]]);
        expect(stage, `La etapa ${stageName} existe`).toBeTruthy();
        stages.push({ stage: stage.name });
    }
    const response = await postMethod(page, "frappe.client.insert", {
        doc: JSON.stringify({ doctype: "Restaurant Preparation Display", display_name: `${RUN} Cocina`, branch, enabled: 1, stages }),
    });
    expect(response.ok(), "La pantalla de prueba se crea").toBeTruthy();
    return (await response.json()).message.name;
}

async function ticket(page) {
    const [row] = await listDocs(page, "Restaurant Preparation Ticket",
        [["restaurant_order", "=", state.order], ["preparation_display", "=", state.display]], ["name", "stage_index"]);
    return row;
}

test.describe.serial("Parte C: la cocina prepara un pedido", () => {
    let kitchen;

    test.beforeAll(async ({ browser }, testInfo) => {
        kitchen = await browser.newContext({ ...testInfo.project.use }).then(context => context.newPage());
        await login(kitchen, "ADMIN");
    });

    test.afterAll(async () => {
        if (state.order) {
            const response = await postMethod(kitchen, "restaurant.pos.cancel_pos_order", {
                order_name: state.order, reason: "Limpieza de la prueba automática E2E",
            });
            if (!response.ok()) console.warn(`No se pudo cancelar ${state.order} (${response.status()}). Cancélala a mano.`);
        }
        await updateDoc(kitchen, "Restaurant Preparation Display", state.display, { enabled: 0 });
        await kitchen.context().close();
    });

    test("C1 · Dado un cajero, cuando envía un pedido a cocina, entonces la pantalla de preparación lo muestra en la primera etapa", async ({ browser }, testInfo) => {
        const cashier = await browser.newContext({ ...testInfo.project.use }).then(context => context.newPage());
        await login(cashier, "CASHIER");
        await openPos(cashier);
        const cashierUser = process.env.E2E_CASHIER_USER;
        const sentOrders = [["cashier", "=", cashierUser], ["status", "=", "En curso"], ["kds_status", "!=", "Sin enviar"]];
        const before = new Set((await listDocs(cashier, "Restaurant Order", sentOrders)).map(row => row.name));
        await addProduct(cashier, itemName());
        await cashier.locator('[data-action="send-kds"]').click();
        await expect(cashier.locator("[data-line-idx]")).toHaveCount(0);
        const order = (await listDocs(cashier, "Restaurant Order", sentOrders, ["name", "branch"])).find(row => !before.has(row.name));
        expect(order, "La orden enviada existe en el servidor").toBeTruthy();
        state.order = order.name;
        await cashier.context().close();
        state.display = await createDisplay(kitchen, order.branch);

        await kitchen.goto("/app/restaurant-kds");
        await kitchen.locator(`[data-kds-action="open-preparation"][data-display="${state.display}"]`).click();
        await expect(kitchen.locator(`[data-kds-action="toggle-item"][data-order="${state.order}"]`).first()).toBeVisible();
        expect((await ticket(kitchen))?.stage_index ?? 0).toBe(0);
    });

    test("C2 · Cuando la cocina marca todos los productos, entonces el pedido pasa a la etapa de entrega", async () => {
        const items = kitchen.locator(`[data-kds-action="toggle-item"][data-order="${state.order}"]`);
        const count = await items.count();
        for (let index = 0; index < count; index++) await items.nth(index).click();
        await expect.poll(async () => (await ticket(kitchen))?.stage_index, { message: "El ticket avanza en el servidor" }).toBe(1);
    });
});
