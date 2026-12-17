---
'@humanspeak/svelte-motion': patch
---

Add the last two public `MotionConfig` props from Motion. `isValidProp` decides which props reach the DOM element of descendant motion components; event listeners are always forwarded. `nonce` is set on the `<style>` that `AnimatePresence mode="popLayout"` injects and on the inline `<script>` a server-rendered motion element emits, so both work under a Content Security Policy. Exports the `IsValidProp` type.

A nested `MotionConfig` now treats a prop passed as an explicit `undefined` as an override that clears the inherited value, as Motion does. Before, `reducedMotion={undefined}`, `skipAnimations={undefined}` and `transition={undefined}` inherited from the parent. Omit the prop to keep inheriting.
