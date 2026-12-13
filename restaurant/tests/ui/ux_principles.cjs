// Unit checks for Module 9 Class 1: the 5 UX principles ("No me hagas pensar") across main screens.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const posSource = require("./pos_source.cjs")();
const pagesRoot = path.resolve(__dirname, "../../restaurant/page");
const kdsSource = fs.readFileSync(path.join(pagesRoot, "restaurant_kds/restaurant_kds.js"), "utf8");
const tableMapSource = fs.readFileSync(path.join(pagesRoot, "restaurant_table_map/restaurant_table_map.js"), "utf8");
const dashboardSource = fs.readFileSync(path.join(pagesRoot, "restaurant_dashboard/restaurant_dashboard.js"), "utf8");

test("Dado un texto visible al usuario en POS o KDS, cuando se dibuja la pantalla, entonces habla el idioma del restaurante sin jerga interna", () => {
    const forbiddenVisibleTerms = [
        "en POS Awesome",
        "generando POS Closing Shift",
        "cerrado con POS Closing Shift",
        "Ver en ERPNext",
        "ERPNext asigna el CAI",
        "<span>Backend</span>",
        "Seleccionar el ajuste preestablecido",
    ];
    for (const term of forbiddenVisibleTerms) {
        assert.equal(posSource.includes(term), false, `El POS aún muestra jerga interna: ${term}`);
    }
    assert.equal(kdsSource.includes("← Kitchen Display"), false);
    assert.equal(kdsSource.includes("Volver a Kitchen Display"), false);
    assert.equal(kdsSource.includes("← Pantallas de preparación"), true);
});

test("Dado un botón que guarda en el servidor, cuando el usuario pulsa guardar, entonces se deshabilita para evitar doble envío", () => {
    assert.match(posSource, /saveCustBtn\.disabled\s*=\s*true/);
    assert.match(posSource, /validateBtn\.disabled\s*=\s*true/);
    assert.match(posSource, /cmSubmitBtn\.disabled\s*=\s*true/);
    assert.match(posSource, /closeConfirmBtn\.disabled\s*=\s*true/);
    assert.match(posSource, /shiftOpenBtn\.disabled\s*=\s*true/);
    assert.match(posSource, /accSubmitBtn\.disabled\s*=\s*true/);
    assert.match(tableMapSource, /this\.savingMap\s*=\s*true/);
    assert.match(dashboardSource, /btn_primary\.prop\("disabled",\s*true\)/);
});

test("Dada una cuenta vacía o una acción destructiva, cuando se muestra la pantalla, entonces previene errores deshabilitando o pidiendo confirmación", () => {
    assert.match(posSource, /data-action="open-note-modal"\s*\$\{hasActiveLines\s*\?\s*""\s*:\s*"disabled"\}/);
    assert.match(posSource, /data-action="open-command-modal"\s*\$\{hasActiveLines\s*\?\s*""\s*:\s*"disabled"\}/);
    assert.match(posSource, /data-action="open-payment-modal"\s*\$\{hasActiveLines\s*\?\s*""/);
    assert.match(posSource, /¿Deseas quitar todos los productos de la cuenta actual\?/);
    assert.match(posSource, /¿Deseas reiniciar a cero todas las cantidades contadas de billetes y monedas\?/);
    assert.match(tableMapSource, /¿Deseas quitar este elemento del mapa de mesas\?/);
});

test("Dado el buscador rápido de mesa, cuando el usuario lo abre, entonces muestra las mesas activas para reconocerlas sin memorizar códigos", () => {
    assert.match(posSource, /datalist id="rpos-quick-tbl-list"/);
    assert.match(posSource, /data-quick-tbl-pick="/);
});
