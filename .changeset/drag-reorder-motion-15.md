---
'@humanspeak/svelte-motion': patch
---

Drag and Reorder work under Motion 15. Motion 15 reads each motion value when it binds it to an element, so a `useMotionValue` passed through `style` made the element remount on every change of that value. Mid-drag, the remount dropped the drag's layout compensation, and a `Reorder.Item` ran past its slot to the end of the list.
