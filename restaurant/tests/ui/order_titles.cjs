// The POS shows each account with the same number the server gave it (ORD-00210 -> 00210), like the KDS and the ticket,
// and its dates in Frappe's own format.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const vm = require("node:vm");

const source = require("./pos_source.cjs")();
// Frappe's date helpers, as the site would answer with the date format dd-mm-yyyy.
const datetime = {
    get_today: () => "2026-12-11",
    now_time: () => "18:45:30",
    str_to_user: value => value.replace(/^(\d{4})-(\d{2})-(\d{2})/, "$3-$2-$1"),
};
const POS = vm.runInNewContext(source + "\nLeafRestaurantPOS;", { frappe: { pages: { "restaurant-pos": {} }, datetime }, format_currency: String });
const pos = Object.create(POS.prototype);

test("Dada una cuenta de mesa sin nombre propio, entonces muestra la mesa y el número que dio el servidor", () => {
    const titles = pos.formatOrderRowTitles({ name: "ORD-00210", order_name: "Mesa 5", table_label: "5" });
    assert.equal(titles.title, "T 5 - 00210");
});

test("Dada una cuenta sin mesa y sin nombre, entonces muestra el número que guardó el servidor", () => {
    assert.equal(pos.formatOrderRowTitles({ name: "ORD-00210", order_name: "00210" }).title, "00210");
});

test("Dada una cuenta vieja llamada «Orden 1234», entonces muestra el número de su ID y no uno calculado", () => {
    assert.equal(pos.formatOrderRowTitles({ name: "ORD-00007", order_name: "Orden 1234" }).title, "00007");
    assert.equal(pos.formatOrderRowTitles({ name: "ORD-00007", order_name: "Orden 1234", table_label: "2" }).title, "T 2 - 00007");
});

test("Dada una cuenta con nombre propio, entonces muestra ese nombre", () => {
    assert.equal(pos.formatOrderRowTitles({ name: "ORD-00210", order_name: "Cumpleaños Ana", table_label: "5" }).title, "Cumpleaños Ana");
});

test("Dada una cuenta de hoy, entonces dice «Hoy» y su hora; si es de otro día, usa el formato de fecha del sistema", () => {
    assert.deepEqual({ ...pos.formatOrderDateTime("2026-12-11 09:05:12") }, { dateLabel: "Hoy", timeLabel: "09:05" });
    assert.deepEqual({ ...pos.formatOrderDateTime("2026-12-09 21:40:00") }, { dateLabel: "09-12-2026", timeLabel: "21:40" });
    assert.deepEqual({ ...pos.formatOrderDateTime("") }, { dateLabel: "Hoy", timeLabel: "18:45" });
});

test("Dados los detalles de la orden, entonces la hora usa el formato del sistema o dice «Sin guardar»", () => {
    assert.equal(pos.formatOrderTimestamp("2026-12-09 21:40:00"), "09-12-2026 21:40:00");
    assert.equal(pos.formatOrderTimestamp(""), "Sin guardar");
});

test("Dada la sesión de un cajero, entonces la barra muestra su sucursal y su caja", () => {
    const workplace = (bootstrap, canInvoice = true) => {
        const session = Object.create(POS.prototype);
        session.bootstrap = bootstrap;
        session.canInvoice = () => canInvoice;
        return session.formatWorkplace();
    };
    const shift = { pos_profile: "POS 01 HNL" };
    assert.equal(workplace({ active_branch: "Sucursal Centro", opening_shift: shift }), "Sucursal Centro · POS 01 HNL");
    assert.equal(workplace({ active_branch: "Sucursal Centro" }), "Sucursal Centro · Sin turno abierto");
    assert.equal(workplace({ active_branch: "Sucursal Centro" }, false), "Sucursal Centro", "El mesero no abre turno");
    assert.equal(workplace({ active_branch: "" }), "Todas las sucursales · Sin turno abierto", "Supervisor sin sucursal asignada");
});
