// Frappe draws alert, msgprint, prompt and confirm text as HTML, so every value placed in them must be escaped.
const assert = require("node:assert/strict");
const { test } = require("node:test");

const source = require("./pos_source.cjs")();

// Values that are always numbers, so they cannot carry markup.
const NUMERIC = new Set(["grp.min_selections", "lp.loyalty_points", "st.loyaltyPoints"]);
const SAFE_CALL = /^(this\.escape|this\.formatMoney|Number)\(/;

function closingIndex(text, open, openChar, closeChar) {
    let depth = 0;
    for (let i = open; i < text.length; i++) {
        if (text[i] === openChar) depth++;
        else if (text[i] === closeChar && --depth === 0) return i;
    }
    return text.length;
}

function unescapedValues() {
    const found = [];
    for (const call of source.matchAll(/frappe\.(show_alert|msgprint|prompt|confirm)\(/g)) {
        const open = call.index + call[0].length - 1;
        const args = source.slice(open, closingIndex(source, open, "(", ")") + 1);
        const line = source.slice(0, call.index).split("\n").length;
        for (const value of args.matchAll(/\$\{/g)) {
            const end = closingIndex(args, value.index + 1, "{", "}");
            const expr = args.slice(value.index + 2, end).trim();
            if (!SAFE_CALL.test(expr) && !NUMERIC.has(expr)) found.push(`${call[1]} (línea ${line}): ${expr}`);
        }
    }
    return found;
}

test("Dado un aviso del POS con un nombre de cuenta, producto, cupón o correo, entonces el nombre va escapado", () => {
    assert.deepEqual(unescapedValues(), []);
});
