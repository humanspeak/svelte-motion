# Guard report — 005 small-parity-strict-presence-reorder

**Recommendation: PASS** — strict error text matches upstream; both pins assert real behaviour
**Reviewed at** ceed434e · 2026-12-15 14:44 · **Plan planned at** 97276f77
**Integrated** — merged into `feat/motion-15.0.3` (local). No PR: the batch ships as one PR after the maintainer's sign-off.

## Done criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| `formatLazyStrictError` exported, imported and thrown | met | grep: 1 in `motionKind.ts`, 2 in `_MotionContainer.svelte` |
| Warning path unchanged | met | lane diff: `warnOnce(formatLazyStrictMessage(…))` untouched |
| `pnpm check`, unit suite | met | shared evidence |
| Changeset exists | met | `.changeset/lazy-strict-error-text.md` |

Shared evidence:

- Final tree `ceed434e`: `pnpm check` 0 errors; `pnpm test` 135 files, 1895 passed; `pnpm build`, `pnpm package`, consumer fixture, docs build/check/test/geo-seo all exit 0; docs Playwright 12 passed; `trunk check` on the 46 changed files: no new issues.
- Batch e2e (Chromium + Firefox, built at `890fcb52`, before plan 003 merged): 1971 passed, 88 skipped, 2 failed, 1 flaky. The three (`[firefox] motion/spring-velocity.spec.ts:37`, `[firefox] reorder/board.spec.ts:266`, `[chromium] motion/ai-glow-border.spec.ts:80` frame budget) passed alone on the final tree, 30 of 30 over three repeats; the machine's load average was 14–16 during the run.

## Spirit

Yes. The thrown text is upstream's short form. The presence and Reorder z-index tests pin behaviour we already had; the executor showed each fails when its expectation is flipped.

## Scope & conduct

- In-scope only: yes (eight files).
- STOP conditions respected: yes.
- Plan amendments: none.

## Residual risk / follow-ups

- Anyone matching on the old long error text will see the new one; the changeset notes it.
- Upstream's #4176 commit is still not in a release tag.
