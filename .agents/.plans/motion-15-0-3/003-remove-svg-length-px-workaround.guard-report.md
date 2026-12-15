# Guard report — 003 remove-svg-length-px-workaround

**Recommendation: PASS** — table patch removed, the style slot carries upstream's px rule, Firefox SVG e2e green on the final tree
**Reviewed at** ceed434e · 2026-12-15 14:44 · **Plan planned at** 890fcb52 (amended 2026-12-15; first written at 97276f77)
**Integrated** — merged into `feat/motion-15.0.3` (local). No PR: the batch ships as one PR after the maintainer's sign-off.

## Done criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| The four workaround names are gone | met | grep count 0 over `src docs/src e2e tests` |
| `pnpm check`, unit suite | met | shared evidence (1895 passed) |
| `e2e/svg` in Chromium and Firefox | met | rerun on the final tree: `e2e/svg e2e/vanilla-values e2e/effects` 96 passed; seven other SVG-touching specs 72 passed, 2 skipped |
| `visualElementCore.spec.ts` and `e2e/svg` untouched | met | lane diff lists neither |
| `svgLengthStyleValue` used twice in `_MotionContainer.svelte` | met | grep count 2 |
| Changeset exists | met | `.changeset/svg-length-units-upstream.md` |

Shared evidence:

- Final tree `ceed434e`: `pnpm check` 0 errors; `pnpm test` 135 files, 1895 passed; `pnpm build`, `pnpm package`, consumer fixture, docs build/check/test/geo-seo all exit 0; docs Playwright 12 passed; `trunk check` on the 46 changed files: no new issues.
- Batch e2e (Chromium + Firefox, built at `890fcb52`, before plan 003 merged): 1971 passed, 88 skipped, 2 failed, 1 flaky. The three (`[firefox] motion/spring-velocity.spec.ts:37`, `[firefox] reorder/board.spec.ts:266`, `[chromium] motion/ai-glow-border.spec.ts:80` frame budget) passed alone on the final tree, 30 of 30 over three repeats; the machine's load average was 14–16 during the run.

## Spirit

Yes, after one amendment. We no longer patch motion-dom's shared table, so attributes are unitless as upstream writes them, and the one path upstream has no counterpart for (our style slot) applies upstream's own rule locally.

## Scope & conduct

- In-scope only: yes (nine files, per the amended scope).
- STOP conditions respected: yes. The first executor stopped at Step 4 exactly as told and restored the tree.
- Plan amendments: 2026-12-15, agreed by the maintainer. The plan had measured only the `animate()` and effect paths; the style slot needed the unit too. The original gates all stayed.

## Residual risk / follow-ups

- Visible change: a length written through an `attr*` key (for example `attrCx`) is unitless again.
- The batch-wide e2e run was built before this plan merged. Coverage for this plan on the final tree is the SVG-related specs listed above, not a second full run.
- Manual check owed: `/tests/svg/*` and `/docs/svg-animation` in Firefox.
