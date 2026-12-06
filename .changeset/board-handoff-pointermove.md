---
'@humanspeak/svelte-motion': patch
---

`Reorder.Board`: a pointermove made while a dragged item moves to another group is no longer lost. Before, the item could stop short of the pointer in its new group, matching Motion 15.0.0. The item's drag in its old group now ends as soon as the move commits, and the drag that carries on applies that group's latest pointermove.
