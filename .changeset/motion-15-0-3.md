---
'@humanspeak/svelte-motion': patch
---

Upgrade `motion` and `motion-dom` to 15.0.3. Hardware-accelerated animations are grouped where possible. A timeline's `playTo()` no longer fires callbacks past its target when a frame overshoots it, and a frame callback that throws no longer stops every later animation frame.
