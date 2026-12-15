# Guard report — 001 bump-motion-15-0-3

**Recommendation: PASS** — pins moved, tripwire honest, both pin tests red on 15.0.2 and green on 15.0.3, full e2e clean apart from load noise
**Reviewed at** ceed434e · 2026-12-15 14:44 · **Plan planned at** 97276f77
**Integrated** — merged into `feat/motion-15.0.3` (local). No PR: the batch ships as one PR after the maintainer's sign-off.

## Done criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| Two 15.0.3 pins | met | grep count 2 |
| `"version"` unchanged | met | `package.json:3` is `15.0.2` |
| `pnpm check` 0 errors, `pnpm test:only` 0 failed | met | reproduced on `9653fd98` (1887 passed) and on the final tree |
| Allowlist has both names, `index.ts` neither | met | counts 2 and 0 on `9653fd98` |
| Changeset and `frameloopError.spec.ts` exist | met | both in the tree |
| Full e2e 0 failed, or each failure shown to be noise | met | see shared evidence |

Shared evidence:

- Final tree `ceed434e`: `pnpm check` 0 errors; `pnpm test` 135 files, 1895 passed; `pnpm build`, `pnpm package`, consumer fixture, docs build/check/test/geo-seo all exit 0; docs Playwright 12 passed; `trunk check` on the 46 changed files: no new issues.
- Batch e2e (Chromium + Firefox, built at `890fcb52`, before plan 003 merged): 1971 passed, 88 skipped, 2 failed, 1 flaky. The three (`[firefox] motion/spring-velocity.spec.ts:37`, `[firefox] reorder/board.spec.ts:266`, `[chromium] motion/ai-glow-border.spec.ts:80` frame budget) passed alone on the final tree, 30 of 30 over three repeats; the machine's load average was 14–16 during the run.

## Spirit

Yes. The dependency moved, nothing was re-exported that upstream keeps internal, and the two fixes that arrive free now have ports of upstream's own tests. Red on 15.0.2 was measured twice (by me while planning, and by the executor).

## Scope & conduct

- In-scope only: yes (six files).
- STOP conditions respected: yes.
- Plan amendments: none. Dispatch deviation: the executor skipped the two-hour e2e run; the guard ran it once on the merged batch tree.

## Residual risk / follow-ups

- The e2e run covers the pin together with plans 002 and 004–007, not the bare pin. A bare-pin run reached 601 passed with only load noise before it was stopped.
- Upstream main has an unreleased follow-up to grouped WAAPI animations; expect 15.0.4.
