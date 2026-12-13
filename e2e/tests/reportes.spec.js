// Part R: a supervisor checks the month's sales on the Restaurant reports screen and downloads them.
// The other parts already charged sales this month (D1 charges one), so the report has rows.
// It only reads data; nothing is created or changed.
const { test, expect } = require("@playwright/test");
const { login, postMethod } = require("./helpers");

const REPORT = "Ventas por producto";

test("R1 · Dado un supervisor, cuando consulta las ventas por producto del mes, entonces ve lo mismo que el reporte nativo y puede descargarlo en Excel", async ({ page }) => {
    await login(page, "ADMIN");
    await page.goto("/app/restaurant-reports");
    const view = page.locator('[data-report-view="products"]');
    // The screen consults the month on its own, from the first day to today, best sellers first.
    const firstRow = view.locator(".rr-table tbody tr").first();
    await expect(firstRow).toBeVisible();

    // The same best seller as the native query report with the screen's filters.
    const filters = await page.evaluate(() => ({
        company: frappe.defaults.get_user_default("Company"),
        from_date: frappe.datetime.month_start(),
        to_date: frappe.datetime.get_today(),
        order_by: "quantity",
    }));
    const response = await postMethod(page, "frappe.desk.query_report.run", {
        report_name: REPORT, filters: JSON.stringify(filters), are_default_filters: "false",
    });
    expect(response.ok(), "El reporte nativo responde").toBeTruthy();
    const [best] = (await response.json()).message.result;
    await expect(firstRow.locator("summary")).toHaveText(best.item_name);
    expect(Number((await firstRow.locator("td").first().innerText()).replace(/[^\d.-]/g, ""))).toBe(Number(best.quantity));

    const excel = view.locator('[data-download="xlsx"]');
    await expect(excel).toBeEnabled();
    const [download] = await Promise.all([page.waitForEvent("download"), excel.click()]);
    expect(download.suggestedFilename()).toMatch(/^ventas-por-producto_.+\.xlsx$/);
});

test("R2 · Dado un mesero, cuando abre los reportes, entonces Frappe le dice que no tiene permiso y no ve ningún reporte", async ({ page }) => {
    await login(page, "WAITER");
    await page.goto("/app/restaurant-reports");
    // Frappe refuses the page by its roles; if a role opened it, the screen itself would hide every report.
    const refused = page.getByText(/no tiene permisos suficientes|Tu rol no tiene acceso a los reportes/);
    await expect(refused.first()).toBeVisible();
    await expect(page.locator('[data-report-view]:visible')).toHaveCount(0);
});
