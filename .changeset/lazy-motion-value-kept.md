---
'@humanspeak/svelte-motion': patch
---

`LazyMotion`: an `m` component under an async `LazyMotion` no longer resets a `style` or SVG attribute motion value that changed while the features were loading. The changed value is kept once the features arrive, and it wins over `initial`, matching Motion 15.0.3.
