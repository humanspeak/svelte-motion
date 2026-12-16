# Guard log — 008 animation-controls-definition-parity

## Checkpoint 1 — 2026-12-15 16:23 — ON TRACK

e199e87e · after all steps on `lane/1503-controls-def` (executor: opus); merged into `feat/motion-15.0.3` (aee631db).

- Scope: seven files, all in the in-scope list. `_MotionContainer.svelte` changes only `resolveAnimationControlsDefinition`, its one call and one type import; the `start` branch is untouched.
- Red first: cdace532 (tests, `--no-verify` by design) precedes b89a4b91. Executor reported 1 failed / 4 passed and 11 `pnpm check` errors, the same results measured when the plan was written.
- Reproduced on aee631db: `pnpm check` 0 errors; `pnpm test:only` 136 files, 1900 passed; the three done-criteria greps (0, 1, 0).
- One full unit run showed `_MotionContainer.transitionOut.spec.ts` "initial's out transition is used for the mount animation only" failing. The machine's load average was 58–86 at the time. The spec passed alone 3 of 3 and the next full run passed 1900 of 1900. Treated as load noise.
- Action: none needed.
