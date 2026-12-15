# Guard log — 004 m-entry-animation-controls

## Checkpoint 1 — 2026-12-15 13:05 — ON TRACK

87472b10 · after all steps on `lane/1503-m-controls` (executor: opus); merged into `feat/motion-15.0.3` (b912ebb8). Full e2e not yet run.

- Scope: ten files, all in the in-scope list. `src/lib/m.ts` gains one re-export with JSDoc; `animationControls.svelte.ts` and `index.ts` are untouched.
- Red first: a88f4242 (spec, committed with `--no-verify` because svelte-check fails on the missing export by design) precedes 9545d00c.
- Reproduced on the merged tree: `pnpm check` 0 errors; `pnpm test:only` 1893 passed.
- Not reproduced yet: the consumer fixture (needs `pnpm build`, which must wait for the e2e run) and `e2e/lazy-motion`.
- Deviation to note: the spec builds `{ x: 20, transition: { duration: 60 } }` in a variable because `AnimationControlsDefinition` (`src/lib/types.ts`) has no `transition` key, so the inline literal fails `pnpm check`. The type is out of scope here. Upstream's definition accepts `transition`; this is a follow-up finding, not drift.
- Deviation to note: one `flushTimers` call replaced by `vi.advanceTimersByTimeAsync(50)`; the plan allows it.
- Action: reported to operator (the type gap). The final verdict waits on the consumer fixture, the batch e2e run and sign-off.
