// Part A-2: the catalogue administrator creates products, their ISV, prices, a recipe and dish options
// in the browser, using ERPNext's own Item, Item Tax Template, Item Price and Product Bundle.
// Every step also reads the real record from the server. All records use the "E2E" prefix; products,
// prices and option groups are deleted at the end. A product with a recipe cannot be deleted by design,
// so it is left disabled. Never run it against production.
const { test, expect } = require("@playwright/test");
const {
    addGridRow, deleteDoc, field, fillField, fillGridCell, fillLink, getDoc, listDocs, login, openDialog,
    postMethod, saveExistingForm, saveForm, showField, updateDoc,
} = require("./helpers");

const RUN = `E2E ${Date.now().toString(36).toUpperCase()}`;
const ITEM_GROUP = process.env.E2E_ITEM_GROUP || "BISTRO";
const PRICE_LIST = process.env.E2E_PRICE_LIST || "Venta estándar";
const COMPANY_SUFFIX = process.env.E2E_COMPANY_SUFFIX || "ED";
// Grintsys standard sales templates: the Item form only offers templates marked for Selling.
const TAX = {
    isv15: `ISV15% - ${COMPANY_SUFFIX}`,
    isv18: `ISV18% - ${COMPANY_SUFFIX}`,
    exento: `EXENTO - ${COMPANY_SUFFIX}`,
};
const INGREDIENTS = (process.env.E2E_INGREDIENTS || "TAJA-001,CJ-001").split(",");

const created = { items: [], recipeItem: null, optionGroups: [] };

// What a catalogue administrator fills in for a new dish or drink, including its ISV row.
async function createProduct(page, { code, name, rate, tax }) {
    await page.goto("/app/item/new");
    await fillField(page, "item_code", code);
    await fillField(page, "item_name", name);
    await fillLink(page, page, "item_group", ITEM_GROUP);
    await expect(field(page, "stock_uom")).not.toHaveValue("");
    await field(page, "is_stock_item").uncheck();
    await fillField(page, "standard_rate", rate);
    await showField(page, "taxes");
    const row = await addGridRow(page.locator('.frappe-control[data-fieldname="taxes"]'));
    await fillGridCell(page, row, "item_tax_template", tax, { link: true });
    await saveForm(page, "item");
    created.items.push(code);
}

async function sellingPrice(page, code) {
    const prices = await listDocs(page, "Item Price", [["item_code", "=", code], ["price_list", "=", PRICE_LIST]], ["name", "price_list_rate"]);
    expect(prices, `${code} tiene un solo precio en ${PRICE_LIST}`).toHaveLength(1);
    return prices[0];
}

test.describe.serial("Parte A-2: catálogo de productos, impuestos y precios (administrador del catálogo)", () => {
    let page;

    test.beforeAll(async ({ browser }, testInfo) => {
        page = await browser.newContext({ ...testInfo.project.use }).then(context => context.newPage());
        await login(page, "CATALOG");
    });

    test.afterAll(async () => {
        for (const group of created.optionGroups) await deleteDoc(page, "Restaurant Option Group", group);
        if (created.recipeItem) {
            await updateDoc(page, "Item", created.recipeItem, { restaurant_recipe_enabled: 0, restaurant_options_enabled: 0, disabled: 1 });
        }
        for (const code of created.items) {
            const prices = await listDocs(page, "Item Price", [["item_code", "=", code]], ["name"]);
            for (const price of prices) await deleteDoc(page, "Item Price", price.name);
            if (code !== created.recipeItem) await deleteDoc(page, "Item", code);
        }
        await page.context().close();
    });

    for (const [key, product] of Object.entries({
        isv15: { suffix: "PLAT", name: "Pollo asado", rate: "150" },
        isv18: { suffix: "CERV", name: "Cerveza nacional", rate: "60" },
        exento: { suffix: "AGUA", name: "Agua purificada", rate: "20" },
    })) {
        test(`B${Object.keys(TAX).indexOf(key) + 1} · Cuando crea «${product.name}» con ${TAX[key]}, entonces el producto queda con ese impuesto y su precio de venta`, async () => {
            const code = `${RUN}-${product.suffix}`;
            await createProduct(page, { code, name: `${RUN} ${product.name}`, rate: product.rate, tax: TAX[key] });

            const item = await getDoc(page, "Item", code);
            expect(item.item_group).toBe(ITEM_GROUP);
            expect(item.is_stock_item, "Un platillo o bebida de venta no mantiene inventario propio").toBe(0);
            expect(item.taxes.map(row => row.item_tax_template)).toEqual([TAX[key]]);
            // ERPNext itself turns the standard selling rate into an Item Price of the default list.
            expect(Number((await sellingPrice(page, code)).price_list_rate)).toBe(Number(product.rate));
        });
    }

    test("B4 · Cuando cambia el precio de venta en Precio de producto, entonces queda el precio nuevo", async () => {
        const code = `${RUN}-PLAT`;
        const price = await sellingPrice(page, code);
        await page.goto(`/app/item-price/${encodeURIComponent(price.name)}`);
        await fillField(page, "price_list_rate", "165");
        await saveExistingForm(page);
        expect(Number((await sellingPrice(page, code)).price_list_rate)).toBe(165);
    });

    test("B5 · Cuando arma un platillo con receta, entonces ERPNext guarda sus componentes en un paquete de productos", async () => {
        const code = `${RUN}-RECETA`;
        await createProduct(page, { code, name: `${RUN} Plato del día`, rate: "180", tax: TAX.isv15 });
        created.recipeItem = code;
        await showField(page, "restaurant_recipe_enabled");
        await field(page, "restaurant_recipe_enabled").check();
        await field(page, "restaurant_options_enabled").check();
        await saveExistingForm(page);

        await page.getByRole("button", { name: "Agregar componentes" }).click();
        const dialog = await openDialog(page);
        const grid = dialog.locator('.frappe-control[data-fieldname="components"]');
        for (const [index, ingredient] of INGREDIENTS.entries()) {
            const row = await addGridRow(grid);
            await fillGridCell(page, row, "item_code", ingredient, { link: true });
            await fillGridCell(page, row, "qty", String(index + 1));
        }
        await dialog.locator(".btn-primary", { hasText: "Guardar receta" }).click();
        await expect(page.getByText("Receta guardada")).toBeVisible();

        const [bundle] = await listDocs(page, "Product Bundle", [["new_item_code", "=", code]], ["name", "disabled"]);
        expect(bundle, "La receta existe como paquete de productos").toBeTruthy();
        expect(bundle.disabled).toBe(0);
        const doc = await getDoc(page, "Product Bundle", bundle.name);
        expect(doc.items.map(row => [row.item_code, Number(row.qty)])).toEqual(INGREDIENTS.map((code, index) => [code, index + 1]));
    });

    test("B6 · Cuando agrega un grupo de opciones al platillo, entonces el grupo queda con sus opciones y reglas", async () => {
        const code = `${RUN}-RECETA`;
        await page.getByRole("button", { name: "Agregar grupo de opciones" }).click();
        const dialog = await openDialog(page);
        // Frappe applies the dialog defaults right after showing it; type only once they are in place.
        await expect(field(dialog, "min_selections")).toHaveValue("1");
        await fillField(dialog, "group_name", "Término");
        await fillField(dialog, "min_selections", "1");
        await fillField(dialog, "max_selections", "1");
        if (!(await field(dialog, "currency").inputValue())) await fillLink(page, dialog, "currency", "HNL");
        const grid = dialog.locator('.frappe-control[data-fieldname="options"]');
        for (const label of ["Bien cocido", "Término medio"]) {
            const row = await addGridRow(grid);
            await fillGridCell(page, row, "effect", "Solo indicación");
            await fillGridCell(page, row, "option_label", label);
        }
        await expect(field(dialog, "group_name")).toHaveValue("Término");
        await dialog.locator(".btn-primary", { hasText: "Guardar grupo" }).click();
        await expect(page.getByText("Grupo de opciones guardado")).toBeVisible();

        const [group] = await listDocs(page, "Restaurant Option Group", [["main_item", "=", code]], ["name"]);
        expect(group, "El grupo de opciones existe").toBeTruthy();
        created.optionGroups.push(group.name);
        const doc = await getDoc(page, "Restaurant Option Group", group.name);
        expect(doc.group_name).toBe("Término");
        expect([doc.min_selections, doc.max_selections]).toEqual([1, 1]);
        expect(doc.options.map(row => row.option_label)).toEqual(["Bien cocido", "Término medio"]);
    });

    test("B7 · Dado un supervisor, cuando mantiene el catálogo, entonces crea y modifica productos pero no los borra; el mesero no puede hacer nada de eso", async ({ browser }, testInfo) => {
        const code = `${RUN}-SUPERVISOR`;
        const newPage = () => browser.newContext({ ...testInfo.project.use }).then(context => context.newPage());
        const insert = (user, itemCode) => postMethod(user, "frappe.client.insert", {
            doc: JSON.stringify({ doctype: "Item", item_code: itemCode, item_group: ITEM_GROUP, stock_uom: "Nos.", is_stock_item: 0 }),
        });
        const rename = (user, value) => postMethod(user, "frappe.client.set_value", {
            doctype: "Item", name: code, fieldname: "item_name", value,
        });
        const supervisor = await newPage();
        const waiter = await newPage();
        try {
            await login(supervisor, "ADMIN");
            expect((await insert(supervisor, code)).status(), "El supervisor crea un producto").toBe(200);
            created.items.push(code);
            expect((await rename(supervisor, "Creado por supervisor")).status(), "El supervisor modifica un producto").toBe(200);
            const removal = await postMethod(supervisor, "frappe.client.delete", { doctype: "Item", name: code });
            expect(removal.status(), "El supervisor no borra productos").toBe(403);

            await login(waiter, "WAITER");
            expect((await insert(waiter, `${RUN}-PROHIBIDO`)).status(), "El mesero no crea productos").toBe(403);
            expect((await rename(waiter, "Cambio no autorizado")).status(), "El mesero no modifica productos").toBe(403);
        } finally {
            await supervisor.context().close();
            await waiter.context().close();
        }
        expect(await listDocs(page, "Item", [["item_code", "=", `${RUN}-PROHIBIDO`]])).toHaveLength(0);
        expect((await getDoc(page, "Item", code)).item_name).toBe("Creado por supervisor");
    });
});
