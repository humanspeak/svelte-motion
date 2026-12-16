# Guard log — 005 small-parity-strict-presence-reorder

## Checkpoint 1 — 2026-12-15 13:05 — ON TRACK

ca237cc9 · after all steps on `lane/1503-parity` (executor: opus); merged into `feat/motion-15.0.3` (b912ebb8).

- Scope: eight files, all in the in-scope list. `_MotionContainer.svelte` changes only the import list and the strict block; the warning path still uses `formatLazyStrictMessage`.
- Red first: 0eda9d23 (tests, `--no-verify` because svelte-check fails on the missing export by design) precedes c5c15b00.
- The two pin tests (presence, Reorder z-index) passed on first run, as the plan expects for behaviour we already have. The executor showed each can fail by flipping an expectation and restoring it.
- Reproduced on the merged tree: `pnpm check` 0 errors; `pnpm test:only` 1893 passed.
- Action: none needed. The final verdict waits on the batch e2e run.
