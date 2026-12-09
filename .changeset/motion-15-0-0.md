---
'@humanspeak/svelte-motion': patch
---

Update to Motion 15.0.0.

- Custom effects docs: `createEffect(...).state(subject)` now returns the subject's `MotionNode`. Read a bound value with `.getValue(key)`; `state.set(key, value, render)` no longer takes a `computed` argument.
