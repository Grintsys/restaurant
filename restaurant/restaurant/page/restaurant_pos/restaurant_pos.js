/* Unified LEAF Restaurant Point of Sale (/app/restaurant-pos) */
/* The screen lives in the parts that restaurant_pos.bundle.js joins, one file per area. */

frappe.pages["restaurant-pos"].on_page_load = function (wrapper) {
    frappe.require(["restaurant_pos.bundle.js", "restaurant_pos.bundle.css"], () => {
        wrapper.restaurant_pos = new LeafRestaurantPOS(wrapper);
        wrapper.restaurant_pos.onShow();
    });
};

frappe.pages["restaurant-pos"].on_page_show = function (wrapper) {
    // The first show comes before the bundle has loaded; its callback shows the POS then.
    if (wrapper.restaurant_pos) wrapper.restaurant_pos.onShow();
};
