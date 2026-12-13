// Unit checks for Module 9 Class 1: the 5 basic WCAG accessibility rules across main screens.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const posSource = require("./pos_source.cjs")();
const posStyles = fs.readFileSync(path.resolve(__dirname, "../../public/css/restaurant_pos.bundle.scss"), "utf8");
const pagesRoot = path.resolve(__dirname, "../../restaurant/page");
const kdsCss = fs.readFileSync(path.join(pagesRoot, "restaurant_kds/restaurant_kds.css"), "utf8");
const tableMapCss = fs.readFileSync(path.join(pagesRoot, "restaurant_table_map/restaurant_table_map.css"), "utf8");
const dashboardCss = fs.readFileSync(path.join(pagesRoot, "restaurant_dashboard/restaurant_dashboard.css"), "utf8");
const reportsCss = fs.readFileSync(path.join(pagesRoot, "restaurant_reports/restaurant_reports.css"), "utf8");
const reportsJs = fs.readFileSync(path.join(pagesRoot, "restaurant_reports/restaurant_reports.js"), "utf8");
const locationCss = fs.readFileSync(path.join(pagesRoot, "restaurant_location/restaurant_location.css"), "utf8");

test("Dadas las pantallas principales, cuando un usuario navega con teclado, entonces existe un indicador :focus-visible claro", () => {
    assert.match(posStyles, /:focus-visible\s*\{[^}]*outline:\s*3px solid #1d4ed8/);
    assert.match(tableMapCss, /:focus-visible\s*\{[^}]*outline:\s*3px solid #1d4ed8/);
    assert.match(dashboardCss, /\.rd-shortcut:focus-visible\s*\{[^}]*outline:\s*3px solid #1d4ed8/);
    assert.match(reportsCss, /:focus-visible\s*\{[^}]*outline:\s*3px solid #1d4ed8/);
    assert.match(kdsCss, /\.rkds-item-row\[role="button"\]:focus-visible/);
});

test("Dadas las tarjetas y filas clicables del POS, cuando se navega con teclado, entonces responden a Enter y Espacio", () => {
    assert.match(posSource, /class="rpos-prod-card[\s\S]{0,60}role="button"\s+tabindex="0"/);
    assert.match(posSource, /class="rpos-line[\s\S]{0,120}role="button"\s+tabindex="0"/);
    assert.match(posSource, /class="rpos-totals-row is-tip"\s+role="button"\s+tabindex="0"/);
    assert.match(posSource, /e\.key === "Enter" \|\| e\.key === " "/);
});

test("Dados los campos de formulario y buscadores del POS, cuando se muestran, entonces tienen label for o aria-label", () => {
    for (const id of ["rpos-cm-type", "rpos-cm-amount", "rpos-cm-note", "rpos-sup-pin", "rpos-waiter-pin", "rpos-shift-company", "rpos-pay-customer", "rpos-pay-rtn"]) {
        assert.match(posSource, new RegExp(`for="${id}"`), `Falta <label for="${id}">`);
    }
    assert.match(posSource, /class="rpos-prod-search"[^>]*aria-label="Buscar producto"/);
    assert.match(posSource, /class="form-control rpos-order-search"[^>]*aria-label="Buscar órdenes"/);
});

test("Dados los logos de impresión en comanda y reportes, cuando se dibujan, entonces incluyen texto alternativo descriptivo", () => {
    assert.match(posSource, /alt="Logo de \$\{this\.escape\(station\)\}"/);
    assert.match(reportsJs, /class="rp-logo"[^>]*alt="Logo de la empresa"/);
});

test("Dados los colores de estado y texto secundario corregidos, entonces no regresan pares de bajo contraste", () => {
    assert.equal(locationCss.includes("#8190a7"), false);
    assert.equal(locationCss.includes("#a86e08"), false);
    assert.equal(dashboardCss.includes("#b25e00"), false);
    assert.equal(reportsCss.includes("#22a6d9"), false);
    assert.equal(reportsCss.includes("#14b8a6"), false);
    assert.match(reportsCss, /@media \(max-width: 600px\)/);
    assert.match(kdsCss, /@media \(max-width: 600px\)/);
});
