# Guard log: plan 006 (inert exits)

## 2026-12-05: PLAN AMENDED
The first run hit the STOP: `owned-child.spec.ts:50`, which asserts that focus is kept during the exit, and `pop-layout-scroll-siblings.spec.ts:812`, where `elementFromPoint` skips inert elements, both regressed. Under the standing adopt-upstream rule the tests change, not the behaviour (rev. 2). The test-only harness was accepted into scope.

## 2026-12-06: final, PASS
Executor: opus, lane `lane/1500-inert`, snapshot `cdc837c0`.

### Reproduced by the guard
- Diff read:
  - `markInert()` runs at exit start, before `applyPop`, on `exitRegistry.getPopElement()`.
  - `restoreInert()` runs on re-entry and destroy, and respects an element that was already inert. This matches upstream `PopChild.tsx:186-197` @ v15.0.0.
- `pop-layout-scroll-siblings` diff with `-w`: only the `withoutExitInert` wrapper was added (attribute off, read, back on in one task), and no threshold changed.

### Taken from the executor (re-run in the batch's full suite)
- 6 new unit tests, red then green. The plan e2e run gave 232 passed and 3 failed; the 3 are the `use-presence` tests, which plan 007's fix clears on the merged tree.

### Notes
- `withoutExitInert` lifts every non-clone `[inert]` on that test page, not only exiting ones. That's acceptable for a fixture with no user-authored `inert`.
