# Guard log — 007 layout-scroll-lock-and-shared-exit-pins

## Checkpoint 1 — 2026-12-15 13:05 — ON TRACK

8fa5b393 · after all steps on `lane/1503-layout-pins` (executor: opus); merged into `feat/motion-15.0.3` (b912ebb8). Full e2e not yet run.

- Scope: five files, all in the in-scope list; nothing under `src/lib`.
- Red on 15.0.2 (executor's report): the scroll-lock test, in Chromium and Firefox, on both the original and the final page (card drawn about 685px from its origin after Lock). The shared-exit test was already green on 15.0.2: our port does not reproduce upstream's `countLayer` throw. It stays as a guard; the executor showed it can fail.
- One page revision after the merge (the plan allows two): `#sandbox` is a centring flex row, so the spacers sat beside the card. Wrapped in a block `.fixture`, and upstream's html/body offsets given enough specificity to beat the app reset.
- The lane's regression gate had one failure, `e2e/layout/default-transition.spec.ts` (290 ms against 280): the known load-noise spec; it passed alone.
- Action: none needed. The final verdict waits on the batch e2e run and sign-off.
