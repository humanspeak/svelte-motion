# Guard log — 002 late-node-keeps-changed-motion-value

## Checkpoint 1 — 2026-12-15 13:05 — ON TRACK

423151dd · after all steps on `lane/1503-lazy-value` (executor: opus); merged into `feat/motion-15.0.3` (b912ebb8). Full e2e not yet run.

- Scope: nine files, all in the in-scope list. `_MotionContainer.svelte` changes only the `if (lateSeed)` block and the `createNodes` JSDoc; `visualElementCore.ts` is JSDoc only.
- Intent: the block now implements upstream's rule as the plan specified it: a value that differs from its first-render snapshot is written to `node.latestValues`, an unchanged one is reset to the seed. `willChange` is still skipped.
- Red first: a6196028 (tests) precedes f5f57252 (fix). Executor reported `expected +0 to be 50` and `expected 100 to be 200`; the same two were measured when the plan was written.
- Reproduced on the merged tree: `pnpm check` 0 errors; `pnpm test:only` 135 files, 1893 passed.
- Not reproduced yet: `e2e/lazy-motion` (executor reports 46 passed). Covered by the batch e2e run.
- Minor: the executor added a Reload button to the tester panel, which the plan did not ask for. Inside the page the plan creates; harmless.
- Action: none needed. The final verdict waits on the batch e2e run and sign-off.
