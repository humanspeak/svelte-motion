# Guard report — 007 layout-scroll-lock-and-shared-exit-pins

**Recommendation: PASS** — the scroll-lock test was red on 15.0.2 in both browsers and passes on 15.0.3; the shared-exit test is a guard
**Reviewed at** ceed434e · 2026-12-15 14:44 · **Plan planned at** 97276f77
**Integrated** — merged into `feat/motion-15.0.3` (local). No PR: the batch ships as one PR after the maintainer's sign-off.

## Done criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| New specs pass in Chromium and Firefox | met | part of the batch e2e run; no failure in `e2e/layout` or `e2e/layout-id` |
| `e2e/layout e2e/layout-id e2e/projection` regression gate | met | batch e2e run, no failures there |
| Nothing under `src/lib` changed | met | lane diff has no `src/lib` path of its own |
| `pnpm check` | met | shared evidence |

Shared evidence:

- Final tree `ceed434e`: `pnpm check` 0 errors; `pnpm test` 135 files, 1895 passed; `pnpm build`, `pnpm package`, consumer fixture, docs build/check/test/geo-seo all exit 0; docs Playwright 12 passed; `trunk check` on the 46 changed files: no new issues.
- Batch e2e (Chromium + Firefox, built at `890fcb52`, before plan 003 merged): 1971 passed, 88 skipped, 2 failed, 1 flaky. The three (`[firefox] motion/spring-velocity.spec.ts:37`, `[firefox] reorder/board.spec.ts:266`, `[chromium] motion/ai-glow-border.spec.ts:80` frame budget) passed alone on the final tree, 30 of 30 over three repeats; the machine's load average was 14–16 during the run.

## Spirit

Yes for the scroll lock: a fixed-body lock no longer throws a layout animation about 685px off. Partly for the shared exit: our port never threw on 15.0.2, so that test guards against a future regression and does not prove a fix.

## Scope & conduct

- In-scope only: yes (five files).
- STOP conditions respected: yes. One page revision, within the two allowed.
- Plan amendments: none.

## Residual risk / follow-ups

- Sign-off pages `/tests/layout/body-scroll-lock` and `/tests/layout-id/exit-rerender` have not been driven by a person.
