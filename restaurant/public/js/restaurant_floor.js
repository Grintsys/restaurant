// Floor backgrounds and element artwork shared by the area form, the floor map designer and the restaurant POS.
// The server keeps the allowed values (table_management.ALLOWED_BACKGROUNDS); this is only how they look.
(() => {
    if (frappe.restaurant_floor) return;
    const CUSTOM_IMAGE = "Imagen propia";
    const DEFAULT = "Madera cálida";
    const backgrounds = [
        { value: "Madera cálida", css: "bg-warm-wood", fill: "#d9b98e", stroke: "#c49e6c" },
        { value: "Cerámica clara", css: "bg-light-tile", fill: "#efe9de", stroke: "#dcd3c2" },
        { value: "Madera gris", css: "bg-grey-wood", fill: "#d4d8dd", stroke: "#b8c0cc" },
        { value: "Césped", css: "bg-grass", fill: "#2f7d20", stroke: "#256619" },
        { value: "Concreto pulido", css: "bg-polished-concrete", fill: "#c9ccce", stroke: "#a9aeb2" },
        { value: "Adoquín", css: "bg-cobblestone", fill: "#b6a48d", stroke: "#94826c" },
        { value: "Piso oscuro", css: "bg-dark-floor", fill: "#3a3f47", stroke: "#272b31" },
        { value: "Liso neutro", css: "bg-plain-neutral", fill: "#f1f5f9", stroke: "#cbd5e1" },
        { value: CUSTOM_IMAGE, css: "bg-custom-image", fill: "#e2e8f0", stroke: "#94a3b8" },
    ];
    const byValue = new Map(backgrounds.map((background) => [background.value, background]));

    frappe.restaurant_floor = {
        CUSTOM_IMAGE,
        DEFAULT,
        backgrounds,
        get(value) {
            return byValue.get(value) || byValue.get(DEFAULT);
        },
        cssClass(value) {
            return this.get(value).css;
        },
        selectOptions() {
            return backgrounds.map((background) => background.value).join("\n");
        },
        // SVG artwork for a table or decor element of the floor map (POS and designer).
        artwork(subtype, customLabel = "Zona") {
            switch (subtype) {
                case "table_square_wood":
                    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
                        <rect x="4" y="4" width="92" height="92" rx="5" fill="#c88a4b" stroke="#8c5828" stroke-width="3"/>
                        <line x1="6" y1="26" x2="94" y2="26" stroke="#b07339" stroke-width="1.5"/>
                        <line x1="6" y1="50" x2="94" y2="50" stroke="#b07339" stroke-width="1.5"/>
                        <line x1="6" y1="74" x2="94" y2="74" stroke="#b07339" stroke-width="1.5"/>
                    </svg>`;
                case "table_round_wood":
                    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="50" cy="50" r="45" fill="#cf8f3f" stroke="#8c5828" stroke-width="3"/>
                        <circle cx="50" cy="50" r="38" fill="none" stroke="#b5772d" stroke-width="1.4" opacity=".65"/>
                    </svg>`;
                case "table_rect_wood":
                    return `<svg viewBox="0 0 140 90" xmlns="http://www.w3.org/2000/svg">
                        <rect x="4" y="5" width="132" height="80" rx="6" fill="#c88a4b" stroke="#8c5828" stroke-width="3"/>
                        <line x1="6" y1="28" x2="134" y2="28" stroke="#b07339" stroke-width="1.5"/>
                        <line x1="6" y1="50" x2="134" y2="50" stroke="#b07339" stroke-width="1.5"/>
                        <line x1="6" y1="68" x2="134" y2="68" stroke="#b07339" stroke-width="1.5"/>
                    </svg>`;
                case "table_oval_wood":
                    return `<svg viewBox="0 0 140 90" xmlns="http://www.w3.org/2000/svg">
                        <rect x="4" y="6" width="132" height="78" rx="39" fill="#cf8f3f" stroke="#8c5828" stroke-width="3"/>
                        <rect x="14" y="14" width="112" height="62" rx="31" fill="none" stroke="#b5772d" stroke-width="1.5"/>
                    </svg>`;
                case "table_court_blue":
                    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
                        <rect x="3" y="3" width="94" height="94" rx="4" fill="#5da6db" stroke="#296fa3" stroke-width="3"/>
                        <rect x="10" y="14" width="80" height="72" fill="none" stroke="#fff" stroke-width="1.8"/>
                        <line x1="50" y1="14" x2="50" y2="86" stroke="#fff" stroke-width="1.6"/>
                        <line x1="3" y1="50" x2="97" y2="50" stroke="#1e3a5f" stroke-width="2"/>
                    </svg>`;
                case "table_court_soccer":
                    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
                        <rect x="3" y="3" width="94" height="94" rx="4" fill="#1aa31a" stroke="#0f690f" stroke-width="3"/>
                        <rect x="8" y="8" width="84" height="84" fill="none" stroke="#fff" stroke-width="1.8"/>
                        <line x1="8" y1="50" x2="92" y2="50" stroke="#fff" stroke-width="1.8"/>
                        <circle cx="50" cy="50" r="14" fill="none" stroke="#fff" stroke-width="1.8"/>
                        <rect x="28" y="8" width="44" height="16" fill="none" stroke="#fff" stroke-width="1.6"/>
                        <rect x="28" y="76" width="44" height="16" fill="none" stroke="#fff" stroke-width="1.6"/>
                    </svg>`;
                case "table_court_basket":
                    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
                        <rect x="3" y="3" width="94" height="94" rx="4" fill="#f3a847" stroke="#b96d16" stroke-width="3"/>
                        <rect x="8" y="8" width="84" height="84" fill="none" stroke="#fff" stroke-width="1.8"/>
                        <line x1="8" y1="50" x2="92" y2="50" stroke="#fff" stroke-width="1.8"/>
                        <circle cx="50" cy="50" r="12" fill="#d97724" stroke="#fff" stroke-width="1.8"/>
                        <path d="M22 8 A28 28 0 0 0 78 8" fill="none" stroke="#fff" stroke-width="1.6"/>
                        <path d="M22 92 A28 28 0 0 1 78 92" fill="none" stroke="#fff" stroke-width="1.6"/>
                    </svg>`;
                case "chair_wood":
                    return `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg">
                        <path d="M10 12 Q30 4 50 12 L48 20 Q30 14 12 20 Z" fill="#8b6239" stroke="#5b3e21" stroke-width="2"/>
                        <rect x="13" y="20" width="34" height="30" rx="5" fill="#7c7d82" stroke="#52525b" stroke-width="2"/>
                    </svg>`;
                case "chair_armchair_red":
                    return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
                        <path d="M10 46 C6 20 20 8 32 8 C44 8 58 20 54 46 Z" fill="#dc2626" stroke="#991b1b" stroke-width="2.5"/>
                        <ellipse cx="32" cy="36" rx="15" ry="13" fill="#f87171" stroke="#b91c1c" stroke-width="1.5"/>
                    </svg>`;
                case "chair_stool_orange":
                    return `<svg viewBox="0 0 56 56" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="28" cy="28" r="20" fill="#fb923c" stroke="#c2410c" stroke-width="2.5"/>
                        <circle cx="28" cy="28" r="13" fill="#fdba74"/>
                    </svg>`;
                case "decor_palm":
                    return `<svg viewBox="0 0 90 90" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="45" cy="45" r="14" fill="#1f2937" stroke="#78350f" stroke-width="3"/>
                        <g stroke="#2d5a18" stroke-width="2" fill="#4d7c0f">
                            <path d="M45 45 C25 20 10 22 6 12 C22 10 35 20 45 45 Z"/>
                            <path d="M45 45 C65 18 80 20 84 10 C68 8 55 18 45 45 Z"/>
                            <path d="M45 45 C20 55 8 70 10 82 C24 76 36 62 45 45 Z"/>
                            <path d="M45 45 C70 55 82 70 80 82 C66 76 54 62 45 45 Z"/>
                            <path d="M45 45 C42 15 48 6 45 3 C52 15 50 28 45 45 Z"/>
                        </g>
                    </svg>`;
                case "decor_fern":
                    return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
                        <g fill="#15803d" stroke="#14532d" stroke-width="1.4">
                            <ellipse cx="40" cy="40" rx="8" ry="30" transform="rotate(0 40 40)"/>
                            <ellipse cx="40" cy="40" rx="8" ry="30" transform="rotate(45 40 40)"/>
                            <ellipse cx="40" cy="40" rx="8" ry="30" transform="rotate(90 40 40)"/>
                            <ellipse cx="40" cy="40" rx="8" ry="30" transform="rotate(135 40 40)"/>
                        </g>
                        <circle cx="40" cy="40" r="7" fill="#22c55e"/>
                    </svg>`;
                case "decor_wall_h":
                    return `<svg viewBox="0 0 160 24" xmlns="http://www.w3.org/2000/svg">
                        <rect x="2" y="6" width="156" height="12" rx="3" fill="#1e293b" stroke="#fff" stroke-width="1.5"/>
                    </svg>`;
                case "decor_wall_v":
                    return `<svg viewBox="0 0 24 160" xmlns="http://www.w3.org/2000/svg">
                        <rect x="6" y="2" width="12" height="156" rx="3" fill="#1e293b" stroke="#fff" stroke-width="1.5"/>
                    </svg>`;
                case "decor_wall_corner":
                    return `<svg viewBox="0 0 90 90" xmlns="http://www.w3.org/2000/svg">
                        <path d="M8 8 H82 V22 H22 V82 H8 Z" fill="#1e293b" stroke="#fff" stroke-width="1.5"/>
                    </svg>`;
                case "decor_door":
                    return `<svg viewBox="0 0 90 90" xmlns="http://www.w3.org/2000/svg">
                        <line x1="12" y1="10" x2="12" y2="80" stroke="#111827" stroke-width="4"/>
                        <line x1="12" y1="80" x2="80" y2="80" stroke="#111827" stroke-width="2.5"/>
                        <path d="M80 80 A68 68 0 0 0 12 12" fill="none" stroke="#111827" stroke-width="2" stroke-dasharray="4 4"/>
                    </svg>`;
                case "decor_restroom":
                    return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
                        <rect x="4" y="4" width="56" height="56" rx="10" fill="#1e293b" stroke="#e2e8f0" stroke-width="2"/>
                        <circle cx="22" cy="18" r="5" fill="#fff"/>
                        <path d="M16 26 H28 V40 H25 V50 H19 V40 H16 Z" fill="#fff"/>
                        <circle cx="43" cy="18" r="5" fill="#fff"/>
                        <path d="M37 26 H49 L52 40 H46 V50 H40 V40 H34 Z" fill="#fff"/>
                    </svg>`;
                case "decor_label":
                    return `<svg viewBox="0 0 140 46" xmlns="http://www.w3.org/2000/svg">
                        <rect x="2" y="4" width="136" height="38" rx="8" fill="#0f172a" fill-opacity=".78" stroke="#fff" stroke-width="1.5"/>
                        <text x="70" y="28" text-anchor="middle" fill="#fff" font-size="14" font-weight="700" font-family="sans-serif">${frappe.utils.escape_html(customLabel || "Zona")}</text>
                    </svg>`;
                default:
                    return "";
            }
        },
        // Inline style for a custom image floor, already escaped for an HTML attribute.
        imageStyle(value, image) {
            if (value !== CUSTOM_IMAGE || !image) return "";
            const url = String(image).replace(/["\\\n\r()]/g, encodeURIComponent);
            return `--rtm-floor-image:url(&quot;${frappe.utils.escape_html(url)}&quot;)`;
        },
    };
})();
