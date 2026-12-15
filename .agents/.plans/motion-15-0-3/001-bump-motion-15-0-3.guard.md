# Guard log — 001 bump-motion-15-0-3

## Checkpoint 1 — 2026-12-15 12:15 — ON TRACK

9653fd98 · after all steps on `lane/1503-bump` (executor: opus); merged into `feat/motion-15.0.3`. Full e2e not yet run.

- Scope: `git diff --stat 90326021...9653fd98` lists six files, all in the plan's in-scope list. `"version"` is still `15.0.2`; `src/lib/index.ts` re-exports neither new name.
- Red first: commit 77a02231 holds only the two specs and predates the pin commit. The executor reported the three named failures on 15.0.2; the same three were measured when the plan was written.
- Reproduced on 9653fd98: `pnpm check` 0 errors (35 pre-existing warnings); `pnpm test:only` 134 files, 1887 passed, 0 failed; allowlist grep count 2, index grep count 0.
- The new tests are upstream's, with real assertions (marker lists, `tl.time`, `frameData.isProcessing`).
- Dispatch deviation, by the dispatcher: the executor was told not to run Step 6 item 5. The full Chromium + Firefox e2e run is done once by the guard on the merged batch tree, and this plan's e2e criterion is judged from that run.
- Action: none needed. The final verdict waits on the batch e2e run.
