/*
 * Inject PWA manifest/icons metadata and register the static-shell Service Worker
 * on Frappe-rendered public web pages (such as /login and /privacidad) without modifying core.
 */
(function () {
    "use strict";

    function ensureLink(rel, href, extraAttrs) {
        var selector = 'link[rel="' + rel + '"]';
        if (document.querySelector(selector)) {
            return;
        }
        var link = document.createElement("link");
        link.rel = rel;
        link.href = href;
        if (extraAttrs) {
            Object.keys(extraAttrs).forEach(function (key) {
                link.setAttribute(key, extraAttrs[key]);
            });
        }
        document.head.appendChild(link);
    }

    function ensureMeta(name, content) {
        if (document.querySelector('meta[name="' + name + '"]')) {
            return;
        }
        var meta = document.createElement("meta");
        meta.name = name;
        meta.content = content;
        document.head.appendChild(meta);
    }

    // Frappe writes lang="en" in its base template; the texts of this site are in Spanish.
    document.documentElement.lang = "es";
    ensureLink("manifest", "/assets/restaurant/manifest.json?v=2");
    ensureLink("apple-touch-icon", "/assets/restaurant/images/apple-touch-icon-180.png?v=2", { sizes: "180x180" });
    ensureMeta("theme-color", "#04254a");

    if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js").catch(function () {});
    }
})();
