# Guard log: plan 003 (exit-clone rebind)

## 2026-12-06: final, PASS (the e2e criterion is met on the merged tree)
Executor: opus, lane `lane/1500-exit-clone`, snapshot `f83e189e`.

- **Executor STOP at Step 4:** the 3 `use-presence.spec.ts` e2e failures persisted after the rebind fix. This was correct: they had a different cause.
- **Guard diagnosis:** the cause is plan 007's root cause. Motion 15's bind-time `value.get()` made the MOUNT effect track `$state` MotionValues, so it remounted every frame. Evidence:
  - `use-presence.spec.ts` gave 11/11 on lane 007 alone (port 4407), and 11/11 on a scratch merge of 003 and 007 (port 4403).
  - The criterion is met with 007 merged. 003's own fix is proven by its unit tests 10v, 10w and 10x, which were red before the fix and pinned the detached original receiving `opacity: 0.3`.

### Reproduced by the guard
- Diff: 4 files, in scope. `motionDomProjection.ts` touches only `rehome` and the new static `moveVisualElementTo`. `_animation?.tick` is gone.
- `vitest run presence motionDomProjection components` on the lane: 614 passed and 5 failed. The 5 are plan 007's Reorder tests.
- `pnpm check`: 0 errors.
- Merged tree (`ee71dea0`): `pnpm test:only` 1835/1835, `pnpm check` 0 errors.

### Notes
- The executor changed the shared `propagatingChild` spec helper to build a real VisualElement, because the fake lacked `values`. That is test-only and in scope (the presence spec).
