/* Restaurant POS, part of restaurant_pos.bundle.js: the class is the base plus every part, in bundle order. */
globalThis.LeafRestaurantPOS = class LeafRestaurantPOS extends globalThis.LeafPosParts.reduce(
    (Base, part) => part(Base),
    globalThis.LeafRestaurantPOSBase,
) {};
