---
'@humanspeak/svelte-motion': patch
---

In Firefox, a `layout` sibling in a `LayoutGroup` no longer flashes at its new position for one frame when an `AnimatePresence` exit frees space next to it. It now stays where it was and glides into the space, as in Chromium.
