# Guard log: plan 007 (drag/Reorder regressions)

## 2026-12-06: PLAN AMENDED
The Firefox STOP is resolved as pre-existing. The 12 failing drag specs are exactly the ones PR #521 adjusts. On `ci/firefox-blacksmith` (Motion 14.14.0 with #521's fixes), 23/23 tests in those files pass in Firefox (guard, port 4409). The Firefox gate is deferred to the batch's full run after #521 lands.

## 2026-12-06: final, PASS
Executor: opus, lane `lane/1500-drag-reorder`, fix `0948fb6e`, changeset `65f88e0a`.

### Root cause (verified against upstream)
- Motion 15's `MotionNode.set` reads `value.get()` at bind time (`MotionNode.ts:228` @ v15.0.0, `89ef737f0`).
- Our MOUNT `$effect` called `adapter.mount()` tracked, so every bound `useMotionValue` (`$state` `current`) re-ran it. Every drag frame then remounted the element, `projection.unmount()` cleared the drag controls' `didUpdate` listener, and the Reorder layout shift was never compensated.
- Fix: two `untrack` wraps in `_MotionContainer.svelte` (~:2291, ~:2336).

### Reproduced by the guard
- Diff: 6 files, all inside the plan's scope (the mount effect is the shared drag wiring path). There is no motion-dom patch, and `rehome`, `readSnapshotVelocity` and `board.ts` are untouched.
- `use-presence.spec.ts` on this lane alone: 11/11. This fix also clears plan 003's e2e failures.
- Merged tree: `pnpm test:only` 1835/1835 (the 5 Reorder reds are gone), `pnpm check` 0 errors.

### Taken from the executor (re-run in the batch's full suite)
- Chromium `e2e/reorder e2e/drag e2e/lazy-motion`: 201 passed, 1 skipped.
- The red-first harness test failed on the unfixed tree ("unmount called 1 times").

### Notes
- `reorder.component.spec.ts` "group axis changes" got a transform-aware `getBoundingClientRect` mock. Motion 15's `snapshotDragged` measures without the transform, and jsdom boxes ignore transforms. The expectations are unchanged.
