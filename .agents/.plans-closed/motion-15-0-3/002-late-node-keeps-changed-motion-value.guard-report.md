# Guard report — 002 late-node-keeps-changed-motion-value

**Recommendation: PASS** — the late-node block implements upstream's rule; red-then-green unit tests and the new page's e2e pass
**Reviewed at** ceed434e · 2026-12-15 14:44 · **Plan planned at** 97276f77
**Integrated** — merged into `feat/motion-15.0.3` (local). No PR: the batch ships as one PR after the maintainer's sign-off.

## Done criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| Old expectation and the "is lost, as upstream" comment gone | met | grep count 0 |
| `pnpm check`, unit suite | met | shared evidence |
| `e2e/lazy-motion` in both browsers | met | part of the batch e2e run, no failures there |
| Changeset exists | met | `.changeset/lazy-motion-value-kept.md` |

Shared evidence:

- Final tree `ceed434e`: `pnpm check` 0 errors; `pnpm test` 135 files, 1895 passed; `pnpm build`, `pnpm package`, consumer fixture, docs build/check/test/geo-seo all exit 0; docs Playwright 12 passed; `trunk check` on the 46 changed files: no new issues.
- Batch e2e (Chromium + Firefox, built at `890fcb52`, before plan 003 merged): 1971 passed, 88 skipped, 2 failed, 1 flaky. The three (`[firefox] motion/spring-velocity.spec.ts:37`, `[firefox] reorder/board.spec.ts:266`, `[chromium] motion/ai-glow-border.spec.ts:80` frame budget) passed alone on the final tree, 30 of 30 over three repeats; the machine's load average was 14–16 during the run.

## Spirit

Yes. A style MotionValue changed while an async `LazyMotion` loads is now kept and wins over `initial`; an unchanged one is still reset to the seed. That is upstream's #4160 rule, at `_MotionContainer.svelte` in the `if (lateSeed)` block.

## Scope & conduct

- In-scope only: yes (nine files).
- STOP conditions respected: yes.
- Plan amendments: none.

## Residual risk / follow-ups

- Shipped behaviour change for `m` under an async `LazyMotion`; the changeset says so.
- Sign-off page `/tests/lazy-motion/async-motion-value` has not been driven by a person, and its upstream twin is not built yet.
