---
'@humanspeak/svelte-motion': patch
---

Pinch now turns on the way it does in Motion: once any `LazyMotion` has loaded `pinchFeatures`, the `pinch` prop works on every `motion` and `m` component, including ones outside that `LazyMotion` or under one without `pinchFeatures`. It used to work only inside the `LazyMotion` that loaded it.
