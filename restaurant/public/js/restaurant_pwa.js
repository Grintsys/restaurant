/*
 * Inject PWA manifest/icons metadata and register the static-shell Service Worker
 * on the restaurant POS and public pages without modifying core.
 */
(function () {
    "use strict";

    let installPrompt;
    let installed = window.matchMedia("(display-mode: standalone)").matches
        || navigator.standalone === true;

    window.addEventListener("beforeinstallprompt", function (event) {
        installPrompt = event;
    });
    window.addEventListener("appinstalled", function () {
        installed = true;
        installPrompt = undefined;
    });

    window.LeafRestaurantPwa = {
        // Opens a page beside the current one, so unsent dishes stay on screen: a normal tab in the
        // browser, a window of the app when installed. window.open with a features string can open a
        // bare pop-up window instead, which looks like the app even in the browser.
        openPage(url) {
            Object.assign(document.createElement("a"), { href: url, target: "_blank", rel: "noopener" }).click();
        },
        async requestInstall() {
            if (installed) return "installed";
            if (!installPrompt) return "unavailable";

            const promptEvent = installPrompt;
            installPrompt = undefined;
            try {
                const choice = await promptEvent.prompt();
                return choice?.outcome || (await promptEvent.userChoice)?.outcome;
            } catch {
                return "unavailable";
            }
        },
    };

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
