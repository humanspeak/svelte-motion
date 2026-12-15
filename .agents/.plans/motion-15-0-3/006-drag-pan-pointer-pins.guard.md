# Guard log — 006 drag-pan-pointer-pins

## Checkpoint 1 — 2026-12-15 13:05 — ON TRACK (one plan defect, handled in scope)

b2042ca2 · after all steps on `lane/1503-drag-pins` (executor: opus); merged into `feat/motion-15.0.3` (b912ebb8). Full e2e not yet run.

- Scope: six files, all in the in-scope list; nothing under `src/lib`.
- Red on 15.0.2 (executor's report): second-pointer A and B, selection test 1, and the vanilla percentage test. Selection tests 2 and 3 are guards. The vanilla rotation test was already green on 15.0.2; the executor showed it can fail.
- Plan defect: the plan says the root layout adds no `overflow`. `src/routes/app.css:102` sets `overflow-y: auto !important` on `html` and `body`, and motion-dom counts that as a scroller, so selection test 3 ("outside a scroller") failed on 15.0.3. The executor added an `unscrollRoot` helper to the spec (an in-scope file) instead of stopping. Read at `e2e/drag/selection-scroll.spec.ts`: it only overrides the page root's overflow inline, and all three tests use it, so test 1 now proves the list's own scroller triggers the cancel. The fix serves the plan's intent. Strictly this was a false premise the executor should have reported first; the outcome is sound.
- Consequence worth knowing: with that app.css rule, every mouse drag on our test pages cancels native `pointermove` on 15.0.3. That is upstream's behaviour for an app whose root scrolls.
- The revised selection test 1 was not re-run on 15.0.2.
- Action: reported to operator. The final verdict waits on the batch e2e run and sign-off.
