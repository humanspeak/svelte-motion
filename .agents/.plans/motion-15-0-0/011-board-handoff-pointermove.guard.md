# Guard log: plan 011 (Board handoff pointermove)

## 2026-12-06: fix round 1
The pre-commit hook rejected the snapshot: there were 2 new `no-unsafe-*` lint issues on `nextControls.panSession`. The cause is that motion-dom types `visualElementStore` as `WeakMap<any, any>`. The fix went back through the executor: an explicit `VisualElementDragControls | undefined` annotation, with no disable comment. That also cleared 4 existing issues.

## 2026-12-06: final, PASS
Executor: opus, lane `lane/1500-board-handoff`, snapshot `b21c394e`.

### Reproduced by the guard
- `board.ts` diff matches upstream `Board.tsx` @ v15.0.0. The old pan session ends before `microtask.read`, and the new controls replay `lastMoveEvent` through `handlePointerMove`.
- `vitest run src/lib/components/Reorder`: 173/173. The pre-commit hook (trunk and svelte-check) passed.

### Notes
- The new e2e test also passes without the fix. In Svelte the handoff finishes inside one animation-frame task, so React's window can't be hit from a real browser. The unit test is the real red test: it was red with `{x: 0}` against the expected `{x: 30}`.
- Firefox, via a scratch config: the keyboard reorder test fails intermittently at the same rate with and without the change. It is pre-existing and doesn't reach the changed path.
- The upstream scrolling-board Cypress case isn't ported: it needs a test-page change outside scope.
