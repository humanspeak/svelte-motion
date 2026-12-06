---
'@humanspeak/svelte-motion': patch
---

Under Motion 15, SVG values with a CSS property (`cx`, `r`, `fill`, `strokeWidth`…) are written as inline styles, `attrX`/`attrY` work on `<motion.svg>`, and `pathLength` dashes use the new `1 - pathLength` spacing. Server-rendered and first-paint SVG markup is built with Motion's own `buildVisualProps`, so it matches what the client writes: `stroke-dashoffset` only appears with a `pathOffset`, an `initial={{ pathOffset }}` alone no longer hides the whole path, and transforms carry `transform-origin: 50% 50%; transform-box: fill-box`. A Svelte rewrite of the `style` attribute keeps the style-routed values instead of erasing them.
