// The POS source as the browser runs it: the page file, then each POS part in restaurant_pos.bundle.js order.
// restaurant_pwa.js is left out: it is shared with the public pages and needs a real browser.
// Its styles too: each SCSS partial in restaurant_pos.bundle.scss order.
const fs = require("node:fs");
const path = require("node:path");

const app = path.join(__dirname, "../..");

function posSource() {
    const bundle = fs.readFileSync(path.join(app, "public/js/restaurant_pos.bundle.js"), "utf8");
    const parts = [...bundle.matchAll(/^import "(.+\/restaurant_pos\/.+)";$/gm)].map(match => path.join(app, "public/js", match[1]));
    const files = [path.join(app, "restaurant/page/restaurant_pos/restaurant_pos.js"), ...parts];
    return files.map(file => fs.readFileSync(file, "utf8")).join("\n");
}

function posStyles() {
    const bundle = fs.readFileSync(path.join(app, "public/css/restaurant_pos.bundle.scss"), "utf8");
    const partials = [...bundle.matchAll(/^@import "\.\/(.+)\/(.+)";$/gm)]
        .map(match => path.join(app, "public/css", match[1], `_${match[2]}.scss`));
    return partials.map(file => fs.readFileSync(file, "utf8")).join("\n");
}

module.exports = posSource;
module.exports.posStyles = posStyles;

// `node pos_source.cjs script|styles` prints either one, for the Python tests.
if (require.main === module) {
    process.stdout.write(process.argv[2] === "styles" ? posStyles() : posSource());
}
