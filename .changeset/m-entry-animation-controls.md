---
'@humanspeak/svelte-motion': patch
---

`useAnimationControls` is now exported from `@humanspeak/svelte-motion/m`, matching Motion 15.0.3's `motion/react-m`. An app that renders only `m` components can drive them with controls without importing from the main entry; an `m` component subscribes once its `<LazyMotion>` bundle has loaded.
