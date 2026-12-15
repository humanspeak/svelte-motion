# Guard report — 006 drag-pan-pointer-pins

**Recommendation: PASS** — four of seven new tests were red on 15.0.2 and all pass on 15.0.3 in both browsers
**Reviewed at** ceed434e · 2026-12-15 14:44 · **Plan planned at** 97276f77
**Integrated** — merged into `feat/motion-15.0.3` (local). No PR: the batch ships as one PR after the maintainer's sign-off.

## Done criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| New specs pass in Chromium and Firefox | met | part of the batch e2e run; no failure in `e2e/drag` |
| `e2e/drag e2e/reorder` regression gate | met | batch e2e run; the one `reorder/board.spec.ts:266` Firefox failure passed alone 3 of 3 |
| Nothing under `src/lib` changed | met | lane diff has no `src/lib` path of its own |
| `pnpm check` | met | shared evidence |

Shared evidence:

- Final tree `ceed434e`: `pnpm check` 0 errors; `pnpm test` 135 files, 1895 passed; `pnpm build`, `pnpm package`, consumer fixture, docs build/check/test/geo-seo all exit 0; docs Playwright 12 passed; `trunk check` on the 46 changed files: no new issues.
- Batch e2e (Chromium + Firefox, built at `890fcb52`, before plan 003 merged): 1971 passed, 88 skipped, 2 failed, 1 flaky. The three (`[firefox] motion/spring-velocity.spec.ts:37`, `[firefox] reorder/board.spec.ts:266`, `[chromium] motion/ai-glow-border.spec.ts:80` frame budget) passed alone on the final tree, 30 of 30 over three repeats; the machine's load average was 14–16 during the run.

## Spirit

Yes. The pointer-matching, second-press and mouse-in-scroller fixes that arrive with the pin now have browser tests, and the vanilla release driver has two.

## Scope & conduct

- In-scope only: yes (six files).
- STOP conditions respected: mostly. The plan's premise that the page root does not scroll was false (`src/routes/app.css:102`); the executor repaired the spec in scope instead of reporting first. The repair is sound and was reviewed.
- Plan amendments: none.

## Residual risk / follow-ups

- With that app.css rule, every mouse drag on our test pages cancels native `pointermove` on 15.0.3. Upstream behaves the same for an app whose root scrolls.
- The revised selection test 1 was not re-run on 15.0.2. The vanilla rotation test was green on 15.0.2 (a guard).
- Manual checks owed: `/tests/drag/second-pointer` with touch plus mouse; `/tests/reorder/scrollable` in Safari.
