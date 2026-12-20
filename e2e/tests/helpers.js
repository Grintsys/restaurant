// Shared steps that follow what a user does in the Restaurant POS.
const { expect } = require("@playwright/test");

function credentials(role) {
    const user = process.env[`E2E_${role}_USER`];
    const password = process.env[`E2E_${role}_PASSWORD`];
    if (!user || !password) {
        throw new Error(`Define E2E_${role}_USER y E2E_${role}_PASSWORD para ejecutar esta prueba.`);
    }
    return { user, password };
}

async function login(page, role) {
    const { user, password } = credentials(role);
    const response = await page.request.post("/api/method/login", { form: { usr: user, pwd: password } });
    expect(response.ok(), `Inicio de sesión de ${user}`).toBeTruthy();
}

async function openPos(page) {
    await page.goto("/app/restaurant-pos");
    await expect(page.locator(".rpos-nav-tab", { hasText: "Caja" })).toBeVisible();
    await expect(page.locator(".rpos-prod-card").first()).toBeVisible();
    await openShiftIfAsked(page);
    // Any other dialog at start means the seed data is incomplete.
    const dialog = page.locator(".rpos-modal-backdrop");
    if (await dialog.isVisible()) {
        const text = (await dialog.innerText()).replace(/\s+/g, " ").slice(0, 80);
        throw new Error(`El POS abrió una ventana antes de empezar ("${text}").`);
    }
}

// Like a cashier starting the day: without an open shift the POS asks for one, so open it with the
// starting cash (E2E_OPENING_CASH, 0 by default) in the first payment method.
async function openShiftIfAsked(page) {
    const submit = page.locator("[data-shift-open]");
    try {
        await submit.waitFor({ state: "visible", timeout: 3000 });
    } catch {
        return; // The user already has an open shift.
    }
    await page.locator("[data-open-mop]").first().fill(process.env.E2E_OPENING_CASH || "0");
    await submit.click();
    await expect(submit, "Apertura del turno de caja").toBeHidden();
}

async function addProduct(page, itemName) {
    await page.locator(".rpos-prod-card", { hasText: itemName }).first().click();
    await expect(page.locator("[data-line-idx]", { hasText: itemName }).first()).toBeVisible();
}

// Frappe controls (forms, dialogs and the module screens) render their input with data-fieldname.
function field(scope, fieldname) {
    return scope.locator(`[data-fieldname="${fieldname}"]`).locator("input, select, textarea").first();
}

async function fillField(scope, fieldname, value) {
    const input = field(scope, fieldname);
    const tag = await input.evaluate(node => node.tagName);
    if (tag === "SELECT") {
        await input.selectOption({ label: String(value) });
    } else {
        await input.fill(String(value));
        // Leave the field without Tab: Tab into a Frappe Select inside a dialog can clear that Select.
        await input.blur();
    }
}

// Link fields validate the typed name against the database before keeping it.
async function fillLink(page, scope, fieldname, value) {
    const input = field(scope, fieldname);
    // Frappe loads the suggestions after typing and may redraw them; retry until one is picked.
    await expect(async () => {
        await input.fill("");
        await input.fill(value);
        await page.locator(".awesomplete ul li:visible", { hasText: value }).first().click({ timeout: 3000 });
    }).toPass({ timeout: 20000 });
    await expect(input).toHaveValue(value);
}

async function openDialog(page) {
    const dialog = page.locator(".modal.show").last();
    await expect(dialog).toBeVisible();
    // Frappe refreshes the fields when the opening animation ends; anything typed before that is lost.
    await page.waitForFunction(() => window.cur_dialog?.display);
    return dialog;
}

async function saveForm(page, doctypeRoute) {
    await page.keyboard.press("Control+s");
    await page.waitForURL(url => url.pathname.startsWith(`/app/${doctypeRoute}/`) && !url.pathname.endsWith("/new")
        && !/new-/.test(url.pathname));
}

// Reads the real record from the server, so each step checks the data and not only the screen.
async function getDoc(page, doctype, name) {
    const response = await page.request.get(`/api/resource/${encodeURIComponent(doctype)}/${encodeURIComponent(name)}`);
    expect(response.ok(), `${doctype} ${name} existe`).toBeTruthy();
    return (await response.json()).data;
}

async function listDocs(page, doctype, filters, fields = ["name"]) {
    const params = new URLSearchParams({ filters: JSON.stringify(filters), fields: JSON.stringify(fields), limit_page_length: "100" });
    const response = await page.request.get(`/api/resource/${encodeURIComponent(doctype)}?${params}`);
    expect(response.ok(), `Lista de ${doctype}`).toBeTruthy();
    return (await response.json()).data;
}

// Desk pages carry the session CSRF token; Frappe requires it on every call that changes data.
async function csrfHeaders(page) {
    if (!page.url().includes("/app")) await page.goto("/app");
    const token = await page.evaluate(() => window.frappe?.csrf_token);
    return { "X-Frappe-CSRF-Token": token };
}

async function postMethod(page, method, form) {
    return page.request.post(`/api/method/${method}`, { form, headers: await csrfHeaders(page) });
}

async function deleteDoc(page, doctype, name) {
    if (!name) return;
    const response = await page.request.delete(`/api/resource/${encodeURIComponent(doctype)}/${encodeURIComponent(name)}`, {
        headers: await csrfHeaders(page),
    });
    if (!response.ok()) console.warn(`No se pudo borrar ${doctype} ${name}: ${response.status()}`);
}

// Frappe forms are split into tabs; this opens the tab that holds the field, as a click on that tab would.
async function showField(page, fieldname) {
    await page.evaluate(name => window.cur_frm.scroll_to_field(name), fieldname);
}

// Saves a form that already exists and waits until Frappe no longer marks it as unsaved.
async function saveExistingForm(page) {
    await page.keyboard.press("Control+s");
    await expect(page.locator(".indicator-pill:visible", { hasText: /No guardado|Not Saved/ })).toHaveCount(0);
}

// Child tables: add a row and type into one of its cells, as a user does in the grid.
async function addGridRow(grid) {
    await grid.locator(".grid-add-row").first().click();
    return grid.locator(".grid-body .grid-row").last();
}

async function fillGridCell(page, row, fieldname, value, { link = false } = {}) {
    await row.locator(`.grid-static-col[data-fieldname="${fieldname}"]`).click();
    const input = row.locator(`.grid-static-col[data-fieldname="${fieldname}"]`).locator("input, select").first();
    if (link) {
        await expect(async () => {
            await input.fill("");
            await input.fill(value);
            await page.locator(".awesomplete ul li:visible", { hasText: value }).first().click({ timeout: 3000 });
        }).toPass({ timeout: 20000 });
    } else if (await input.evaluate(node => node.tagName) === "SELECT") {
        await input.selectOption({ label: String(value) });
    } else {
        await input.fill(String(value));
        await input.blur();
    }
}

// Changes fields of an existing record through the API; used only to tidy up after a run.
async function updateDoc(page, doctype, name, values) {
    if (!name) return;
    const response = await page.request.put(`/api/resource/${encodeURIComponent(doctype)}/${encodeURIComponent(name)}`, {
        data: values, headers: await csrfHeaders(page),
    });
    if (!response.ok()) console.warn(`No se pudo actualizar ${doctype} ${name}: ${response.status()}`);
}

module.exports = {
    updateDoc,
    addGridRow,
    fillGridCell,
    saveExistingForm,
    showField,
    addProduct,
    deleteDoc,
    field,
    fillField,
    fillLink,
    getDoc,
    listDocs,
    openDialog,
    postMethod,
    saveForm,
    itemName: () => process.env.E2E_ITEM || "BALEADA",
    login,
    openPos,
};
