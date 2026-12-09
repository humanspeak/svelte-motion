---
'@humanspeak/svelte-motion': patch
---

Upgrade `motion` and `motion-dom` to 15.0.2. Transforms that run with different durations or easings now compose into one hardware-accelerated animation, and layout animations promote at most 300 elements to their own layer on a desktop (down from 400).
