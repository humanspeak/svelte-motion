---
'@humanspeak/svelte-motion': patch
---

An interrupted layout animation keeps its speed after a slow frame or a long Svelte flush. Layout velocity is now read from the progress value's last two frames, as in Motion 15, instead of from `getVelocity()`, which reads 0 once the last frame is more than 30 ms old. Before this change the new spring started from rest.
