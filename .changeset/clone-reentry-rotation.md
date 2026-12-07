---
'@humanspeak/svelte-motion': patch
---

fix(animate-presence): a child that re-enters while its exit clone is still animating out now reverses a rotation the short way. The clone's rotation is read back from its computed matrix, which reports it in the 0–360 range, so a -0.5deg tilt read as 359.5deg and the card spun almost a full turn back to 0. Rotations are now aligned to the exit target, and the pre-exit values to the clone's current angle.
