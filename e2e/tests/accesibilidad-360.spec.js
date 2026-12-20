// Accessibility & 360px mobile layout verification (Module 9, Class 1).
const { test, expect } = require("@playwright/test");
const { itemName, login, openPos } = require("./helpers");

const MOBILE_VIEWPORT = { width: 360, height: 640 };

async function assertNoHorizontalOverflow(page, label) {
    const metrics = await page.evaluate(() => {
        const clientWidth = document.documentElement.clientWidth;
        const culprits = [...document.querySelectorAll("*")]
            .map(el => {
                const rect = el.getBoundingClientRect();
                return {
                    tag: el.tagName.toLowerCase(),
                    cls: String(el.className || "").slice(0, 60),
                    right: Math.round(rect.right),
                    width: Math.round(rect.width),
                };
            })
            .filter(item => item.right > clientWidth + 2)
            .sort((a, b) => b.right - a.right)
            .slice(0, 5);
        return {
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth,
            culprits,
        };
    });
    expect(
        metrics.scrollWidth,
        `${label}: desbordamiento horizontal a 360 px (${metrics.scrollWidth} > ${metrics.clientWidth}). Elementos: ${JSON.stringify(metrics.culprits)}`,
    ).toBeLessThanOrEqual(metrics.clientWidth + 2);
}

async function assertImagesHaveAlt(page, label, scopeSelector) {
    // Check only images rendered by our app container; Frappe's core Desk navbar logo is outside our repo.
    const missingAlt = await page.evaluate(selector => {
        const scope = document.querySelector(selector);
        if (!scope) return [];
        return [...scope.querySelectorAll("img")]
            .filter(img => !img.hasAttribute("alt"))
            .map(img => img.getAttribute("src") || "(sin src)");
    }, scopeSelector);
    expect(missingAlt, `${label}: imágenes sin atributo alt`).toEqual([]);
}

test.describe("Accesibilidad básica y diseño móvil a 360 px", () => {
    test.use({ viewport: MOBILE_VIEWPORT });

    test("A1 · Dado el tablero, KDS, reportes y POS a 360 px, cuando un supervisor los abre, entonces no hay desbordamiento horizontal ni imágenes sin alt", async ({ page }) => {
        await login(page, "ADMIN");

        const routes = [
            ["/app/restaurant-dashboard", "Tablero", ".rd-page"],
            ["/app/restaurant-kds", "Cocina KDS", ".rkds-shell"],
            ["/app/restaurant-reports", "Reportes", ".restaurant-reports"],
            ["/app/restaurant-pos", "POS", ".rpos-shell"],
        ];

        for (const [url, label, readySelector] of routes) {
            await page.goto(url);
            await page.locator(readySelector).first().waitFor({ state: "visible" });
            await assertNoHorizontalOverflow(page, label);
            await assertImagesHaveAlt(page, label, readySelector);
        }
    });

    test("A2 · Dado el formulario de acceso /login a 360 px, cuando se carga sin sesión, entonces no desborda horizontalmente", async ({ browser }) => {
        const context = await browser.newContext({ viewport: MOBILE_VIEWPORT });
        const page = await context.newPage();
        try {
            await page.goto("/login");
            await page.locator('input[type="password"]').waitFor({ state: "visible" });
            await assertNoHorizontalOverflow(page, "/login");
        } finally {
            await context.close();
        }
    });

    test("A3 · Dado el POS a 360 px, cuando el cajero agrega un platillo y toca «Ver cuenta», entonces ve la cuenta con el total y puede volver a los productos", async ({ page }) => {
        await login(page, "CASHIER");
        await openPos(page);
        const products = page.locator(".rpos-products-grid");
        const payment = page.locator(".rpos-bottom-btn.is-pay");
        const toggle = page.locator(".rpos-ticket-toggle");

        await expect(products).toBeVisible();
        await expect(payment).toBeHidden();
        await page.locator(".rpos-prod-card", { hasText: itemName() }).first().click();
        await expect(toggle).toContainText("Ver cuenta (1)");

        await toggle.click();
        await expect(page.locator("[data-line-idx]", { hasText: itemName() })).toBeVisible();
        await expect(payment).toBeVisible();
        await expect(products).toBeHidden();
        await assertNoHorizontalOverflow(page, "Cuenta");

        await toggle.click();
        await expect(products).toBeVisible();
    });
});
