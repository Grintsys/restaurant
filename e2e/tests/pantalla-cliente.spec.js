// Customer display: live order on a second screen that fits a monitor, a tablet and a phone.
const { test, expect } = require("@playwright/test");
const { addProduct, itemName, login, openPos } = require("./helpers");

const PIXEL = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
const SCREENS = [
    { name: "monitor", width: 1920, height: 1080, stacked: false },
    { name: "tableta horizontal", width: 1024, height: 768, stacked: false },
    { name: "tableta vertical", width: 768, height: 1024, stacked: true },
    { name: "teléfono vertical", width: 360, height: 740, stacked: true },
    { name: "teléfono horizontal", width: 740, height: 360, stacked: false },
];

/* The image must be painted, not only present in the page. */
async function expectLoaded(image) {
    await expect.poll(() => image.evaluate(node => node.naturalWidth)).toBeGreaterThan(0);
}

async function openDisplay(page, settings, logo) {
    await page.evaluate(([display, companyLogo]) => {
        const { bootstrap } = document.querySelector(".rpos-nav-tab").closest(".page-container").restaurant_pos;
        bootstrap.customer_display = display;
        bootstrap.company.company_logo = companyLogo;
    }, [settings, logo]);
    await page.locator('[data-action="pos-menu"]').first().click();
    await page.locator('[data-menu-tile="customer-display"]').click();
    const popup = page.waitForEvent("popup");
    await page.locator("[data-cust-disp-popup]").click();
    return popup;
}

test("Dado un cajero con la pantalla del cliente abierta, cuando cambia el tamaño de la pantalla, entonces el anuncio, la cuenta y el total siguen visibles", async ({ page }) => {
    await login(page, "CASHIER");
    await openPos(page);
    const display = await openDisplay(page, { images: [PIXEL], seconds: 8, show_menu: 0 }, "");
    await addProduct(page, itemName());
    await expect(display.locator(".cust-item", { hasText: itemName() })).toBeVisible();

    await expect(display.locator("[data-cust-ad] img")).toHaveCount(2);
    await expectLoaded(display.locator("[data-cust-ad] img").last());

    for (const screen of SCREENS) {
        await test.step(screen.name, async () => {
            await display.setViewportSize({ width: screen.width, height: screen.height });
            const ad = await display.locator("[data-cust-ad]").boundingBox();
            const order = await display.locator("[data-cust-order]").boundingBox();
            expect(order.y >= ad.y + ad.height - 1, "La cuenta va debajo del anuncio").toBe(screen.stacked);
            await expect(display.locator(".cust-item").last()).toBeInViewport({ ratio: 0.9 });
            await expect(display.locator(".cust-total")).toBeInViewport({ ratio: 1 });
            const overflow = await display.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            expect(overflow).toBeLessThanOrEqual(0);
        });
    }
});

test("Dada una caja sin publicidad ni fotos del menú, cuando abre la pantalla del cliente, entonces solo ve el logo de la empresa centrado", async ({ page }) => {
    await login(page, "CASHIER");
    await openPos(page);
    const display = await openDisplay(page, { images: [], seconds: 8, show_menu: 0 }, PIXEL);
    const panel = display.locator("[data-cust-ad]");
    await expect(panel.locator("img")).toHaveCount(1);
    await expect(panel.locator("img")).toHaveAttribute("src", PIXEL);
    await expectLoaded(panel.locator("img"));
    await expect(panel).toHaveText("");

    const area = await panel.boundingBox();
    const logo = await panel.locator("img").boundingBox();
    expect(Math.abs(logo.x + logo.width / 2 - (area.x + area.width / 2))).toBeLessThan(2);
    expect(Math.abs(logo.y + logo.height / 2 - (area.y + area.height / 2))).toBeLessThan(2);
});
