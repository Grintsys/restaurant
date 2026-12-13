// Part D: a cashier closes the register at the end of the shift, as in the POS menu.
// It charges one sale first, so the shift has money to count. The next test that needs a shift opens it again.
const { test, expect } = require("@playwright/test");
const { addProduct, itemName, login, openPos } = require("./helpers");

test("D1 · Dado un cajero con una venta en efectivo, cuando cuenta de más, entonces el POS avisa la diferencia; al contar lo esperado, cierra el turno", async ({ page }) => {
    await login(page, "CASHIER");
    await openPos(page);
    await addProduct(page, itemName());
    await page.locator(".rpos-bottom-btn.is-pay", { hasText: "Pago" }).click();
    await page.locator('[data-action="pay-screen-mop"][data-mop="Efectivo"]').click();
    await page.locator('[data-action="pay-screen-validate"]').click();
    await expect(page.getByText("Importe pagado")).toBeVisible();

    const shift = await page.evaluate(() => frappe.pages["restaurant-pos"].restaurant_pos.bootstrap.opening_shift.name);
    await page.goto("/app/restaurant-pos");
    await page.locator('[data-action="pos-menu"]').click();
    await page.locator('[data-menu-tile="close-register"]').click();
    const cash = page.locator('[data-close-mop="Efectivo"]');
    await expect(cash).toBeVisible();
    const expected = Number(await cash.getAttribute("data-expected"));

    // What must not happen: closing with a difference without seeing it first.
    await cash.fill(String(expected + 10));
    await page.locator("[data-close-confirm]").click();
    const warning = page.locator("[data-close-warn]");
    await expect(warning).toBeVisible();
    await expect(warning.locator("[data-close-warn-summary]")).toContainText("Efectivo");
    await warning.locator("[data-diff-cancel]").first().click();
    await expect(warning).toBeHidden();

    await cash.fill(expected.toFixed(2));
    await page.locator("[data-close-confirm]").click();
    // Without an open shift the POS asks to open a new one.
    await expect(page.locator("[data-shift-open]")).toBeVisible();

    // The native documents of POS Awesome really record the closing.
    const opening = await page.request.get(`/api/resource/POS Opening Shift/${encodeURIComponent(shift)}`);
    expect((await opening.json()).data.status).toBe("Closed");
    const closings = await page.request.get("/api/resource/POS Closing Shift", {
        params: { filters: JSON.stringify([["pos_opening_shift", "=", shift]]), fields: JSON.stringify(["name", "docstatus"]) },
    });
    const [closing] = (await closings.json()).data;
    expect(closing, "El cierre existe en el servidor").toBeTruthy();
    expect(closing.docstatus).toBe(1);
});
