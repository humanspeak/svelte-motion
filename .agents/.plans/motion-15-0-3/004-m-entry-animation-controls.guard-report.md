# Guard report — 004 m-entry-animation-controls

**Recommendation: PASS** — the m entry exports the hook, the consumer fixture and the new e2e prove it
**Reviewed at** ceed434e · 2026-12-15 14:44 · **Plan planned at** 97276f77
**Integrated** — merged into `feat/motion-15.0.3` (local). No PR: the batch ships as one PR after the maintainer's sign-off.

## Done criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| `src/lib/m.ts` exports `useAnimationControls` with JSDoc | met | read at `src/lib/m.ts:73-94` |
| `animationControls.svelte.ts` and `index.ts` untouched | met | lane diff lists neither |
| Consumer fixture | met | `Tree-shaking consumer checks passed.` on the final tree |
| `pnpm check`, unit suite, `e2e/lazy-motion` | met | shared evidence |
| Changeset exists | met | `.changeset/m-entry-animation-controls.md` |

Shared evidence:

- Final tree `ceed434e`: `pnpm check` 0 errors; `pnpm test` 135 files, 1895 passed; `pnpm build`, `pnpm package`, consumer fixture, docs build/check/test/geo-seo all exit 0; docs Playwright 12 passed; `trunk check` on the 46 changed files: no new issues.
- Batch e2e (Chromium + Firefox, built at `890fcb52`, before plan 003 merged): 1971 passed, 88 skipped, 2 failed, 1 flaky. The three (`[firefox] motion/spring-velocity.spec.ts:37`, `[firefox] reorder/board.spec.ts:266`, `[chromium] motion/ai-glow-border.spec.ts:80` frame budget) passed alone on the final tree, 30 of 30 over three repeats; the machine's load average was 14–16 during the run.

## Spirit

Yes. An app that renders only `m` components can import the controls hook from the lazy entry, as with `motion/react-m`. A plain re-export is enough because our controls never import the engine.

## Scope & conduct

- In-scope only: yes (ten files).
- STOP conditions respected: yes.
- Plan amendments: none.

## Residual risk / follow-ups

- Follow-up: `AnimationControlsDefinition` (`src/lib/types.ts`) has no `transition` key, so `controls.start({ x, transition })` written inline fails typecheck. Upstream accepts it. Not in this plan's scope.
- Sign-off page `/tests/lazy-motion/m-controls` has not been driven by a person.
