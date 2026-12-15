---
'@humanspeak/svelte-motion': patch
---

SVG `cx`, `cy`, `r`, `rx` and `ry` now get their `px` unit from Motion 15.0.3 itself, so our own fix for Firefox is removed. One visible change: a length written as an attribute through an `attr*` key (for example `attrCx`) is unitless again (`cx="5"`), as in Motion.
