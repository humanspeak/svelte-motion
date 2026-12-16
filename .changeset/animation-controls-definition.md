---
'@humanspeak/svelte-motion': patch
---

`controls.start()` and `controls.set()` now accept `transition` and `transitionEnd` inside the definition in TypeScript (exported as `AnimationControlsTarget`; they already worked at runtime), and both function definitions and function-form variants receive the element's current values and velocities as their second and third arguments, in `set()` as well as `start()`, as in Motion.
