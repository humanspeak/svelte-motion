---
'@humanspeak/svelte-motion': patch
---

`controls.start()` and `controls.set()` now accept `transition` and `transitionEnd` inside the definition in TypeScript (they already worked at runtime), and a function definition receives the element's current values and velocities as its second and third arguments, in `set()` as well as `start()`, as in Motion.
