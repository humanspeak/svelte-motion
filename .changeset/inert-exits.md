---
'@humanspeak/svelte-motion': patch
---

Exiting `AnimatePresence` children are `inert`, as in Motion 15. An owned child (`present` with a `child` snippet) or a `PresenceChild` element can't be focused, clicked or read by assistive tech while it exits, in every mode; the attribute comes off again if it re-enters, unless the element was already `inert`. Exit clones were already `inert`.
