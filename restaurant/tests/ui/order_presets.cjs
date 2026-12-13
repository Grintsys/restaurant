const assert = require("node:assert/strict");
const { test } = require("node:test");
const vm = require("node:vm");

const source = require("./pos_source.cjs")();
const POS = vm.runInNewContext(source + "\nLeafRestaurantPOS;", { frappe: { pages: { "restaurant-pos": {} } }, format_currency: String });

function pos(presets) {
    return Object.assign(Object.create(POS.prototype), {
        bootstrap: presets ? { presets } : null,
        getActivePosProfileObj: () => ({ name: "POS" }),
        syncTaxInclusive() {},
    });
}

test("Dado un tipo de orden marcado Por defecto, cuando se abre una cuenta nueva, entonces usa ese tipo", () => {
    const p = pos([
        { preset_name: "Comer en el local", is_default: 0 },
        { preset_name: "Para llevar", is_default: 1 },
    ]);
    assert.equal(p.defaultServiceType(), "Para llevar");
    assert.equal(p.createBlankOrder().service_type, "Para llevar");
});

test("Dado que ningún tipo está marcado o el servidor no respondió, entonces no inventa uno: usa Comer en el local", () => {
    assert.equal(pos([{ preset_name: "Entrega", is_default: 0 }]).defaultServiceType(), "Comer en el local");
    assert.equal(pos(null).defaultServiceType(), "Comer en el local");
});
