'use strict';

// The name this fork shows people. Upstream calls the app tududi, and its
// strings keep saying so: they are swapped as they are loaded, so upstream
// releases merge without touching the locale files. Identifiers (TUDUDI_*,
// X-Tududi-*, storage keys, file names) stay as they are.
//
// public/index.html, public/manifest.json and public/sw.js are static and
// repeat the name; tests/unit/config/product.test.js keeps them in step.
const PRODUCT_NAME = 'Homebase';

// The word tududi, but not in a URL, an address, a header or an environment
// variable, and not "tududi Cloud", which is upstream's hosted service.
// Older Safari cannot parse a lookbehind, hence the captured prefix.
const UPSTREAM_NAME = /(X-|[\w@./])?tududi(?![_@/]|\.\w|[ -]cloud)/gi;

// Returns a copy of a translation catalog that says PRODUCT_NAME. `keep`
// lists the keys, or whole sections, that really are about upstream.
function withProductName(value, keep = [], key = '') {
    if (keep.includes(key)) return value;
    if (typeof value === 'string') {
        return value.replace(UPSTREAM_NAME, (match, prefix) =>
            prefix ? match : PRODUCT_NAME
        );
    }
    if (Array.isArray(value)) {
        return value.map((item) => withProductName(item, keep, key));
    }
    if (value && typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value).map(([name, item]) => [
                name,
                withProductName(item, keep, key ? `${key}.${name}` : name),
            ])
        );
    }
    return value;
}

module.exports = { PRODUCT_NAME, withProductName };
