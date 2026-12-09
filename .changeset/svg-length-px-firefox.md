---
'@humanspeak/svelte-motion': patch
---

Fix animating SVG `cx`, `cy`, `r`, `rx` and `ry` in Firefox. Motion 15 writes these as inline styles without a unit (`cx: 60`), which Firefox ignores, so the shape never moved. They're now written with `px`, from motion components and from `svgEffect`. Server-rendered attributes stay unitless, as upstream writes them.
