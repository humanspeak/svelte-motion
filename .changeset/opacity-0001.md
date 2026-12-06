---
'@humanspeak/svelte-motion': patch
---

`initial` opacity 0 now renders as 0.001 on the server and at first mount, as Motion 15 does, so the content counts towards FCP/LCP.
