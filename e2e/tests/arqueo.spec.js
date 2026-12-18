// Part E: a cashier counts the register (arqueo) as on the paper form: fund, bills, movements,
// and only after saving sees what the system expected. A partial count leaves the shift open.
const { test, expect } = require("@playwright/test");
const { addProduct, itemName, login, openPos } = require("./helpers");

test("E1 · Dado un cajero con una venta, cuando cuenta su caja y graba un arqueo parcial, entonces ve según sistema contra según cajero y puede imprimirlo", async ({ page }) => {
    await login(page, "CASHIER");
    await openPos(page);
    await addProduct(page, itemName());
    await page.locator(".rpos-bottom-btn.is-pay", { hasText: "Pago" }).click();
    await page.locator('[data-action="pay-screen-mop"][data-mop="Efectivo"]').click();
    await page.locator('[data-action="pay-screen-validate"]').click();
    await expect(page.getByText("Importe pagado")).toBeVisible();

    await page.goto("/app/restaurant-pos");
    await page.locator('[data-action="pos-menu"]').click();
    await page.locator('[data-menu-tile="cash-count"]').click();
    const arqueo = page.locator("[data-arq-root]");
    await expect(arqueo.getByText("Se asigna al grabar")).toBeVisible();
    await arqueo.locator('[data-arq-type="Arqueo Parcial"]').click();

    // What must not happen: showing the system amounts before the cashier counts.
    await expect(arqueo.getByText("Según sistema")).toHaveCount(0);

    await arqueo.locator("[data-arq-fund]").fill("100");
    await arqueo.locator('[data-arq-qty="0"]').fill("1");
    await expect(arqueo.locator('[data-arq-counted="Efectivo"]')).toHaveText(/\d/);
    const cashCounted = Number((await arqueo.locator('[data-arq-counted="Efectivo"]').textContent()).replace(/,/g, ""));
    expect(cashCounted).toBeGreaterThan(0);
    await expect(arqueo.locator("[data-arq-income]")).toHaveText((cashCounted + 100).toLocaleString("en-US", { minimumFractionDigits: 2 }));

    // A withdrawal made from the count is a native cash movement and shows in the table.
    await arqueo.locator("[data-arq-new-mv]").click();
    await arqueo.locator("[data-arq-mv-amount]").fill("10");
    await arqueo.locator("[data-arq-mv-note]").fill("Hielo de prueba");
    await arqueo.locator("[data-arq-mv-save]").click();
    await expect(arqueo.getByText("Hielo de prueba")).toBeVisible();
    if (process.env.E2E_SHOTS) {
        await arqueo.locator(".rpos-arq-head").scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${process.env.E2E_SHOTS}/arqueo-conteo.png` });
    }

    await page.locator("[data-arq-save]").click();
    const result = arqueo.locator(".rpos-arq-result");
    await expect(result).toBeVisible();
    await expect(result).toContainText(/Cuadrado|Sobrante|Faltante/i);
    await expect(arqueo.getByText("Según sistema")).toBeVisible();
    await expect(page.locator('[data-arq-print="ticket"]')).toBeEnabled();
    await expect(page.locator('[data-arq-print="letter"]')).toBeEnabled();
    if (process.env.E2E_SHOTS) {
        await arqueo.locator(".rpos-arq-head").scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${process.env.E2E_SHOTS}/arqueo-grabado.png` });
    }

    // The server keeps the fund the cashier declared, apart from the bills.
    const number = (await arqueo.locator(".rpos-arq-field strong").first().textContent()).trim();
    const saved = await page.request.get(`/api/resource/Restaurant Cash Count/${encodeURIComponent(number)}`);
    const doc = (await saved.json()).data;
    expect(doc.docstatus).toBe(1);
    expect(doc.counted_opening_amount).toBe(100);
    expect(doc.count_type).toBe("Arqueo Parcial");
});
