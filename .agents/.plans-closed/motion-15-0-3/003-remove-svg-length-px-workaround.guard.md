# Guard log — 003 remove-svg-length-px-workaround

## Checkpoint 1 — 2026-12-15 13:05 — BLOCKED (plan defect; executor stopped correctly)

e6b63b0d · `lane/1503-svg-units` (executor: opus), **not merged**.

- The executor hit the plan's STOP condition at Step 4: with the workaround removed, `[firefox] e2e/svg/motion-value-attributes.spec.ts:529` ("a style rewrite without a props commit keeps a style-routed bound value") fails, expected `60px`, received `40px`. It failed again alone and passes with the workaround restored. The executor reverted its uncommitted edits; only the red-test commit e6b63b0d is on the lane.
- Diagnosis: upstream's fix (`e94164168`) adds `px` only inside `effects/style` `styleValue`. Our workaround patches motion-dom's shared `numberValueTypes` table (`src/lib/utils/svg.ts:68-70`), which our own declarative style slot also reads. Removing the patch leaves that slot writing a unitless `cx`, which Firefox drops. The plan measured only the `animate()` path.
- This is a plan defect, not executor drift.
- Action: reported to operator. Needs a decision: amend the plan (drop the global table patch but give our style slot upstream's `svgLength` → `px` rule) or drop it and keep the workaround.

## Checkpoint 2 — 2026-12-15 13:19 — PLAN AMENDED

890fcb52 · plan revision, agreed by the operator ("You can amend the plan").

- The plan was wrong about reality, not the work: it measured only the `animate()` and effect paths. Our style slot (`_MotionContainer.svelte` `readAnimationStateStyleSlot`) serialises SVG style-routed values through `buildHTMLStyles`, which reads the table the workaround patched.
- Amendment: keep the removal; add `svgLengthStyleValue` (upstream's `svgLength` rule) and apply it in the slot loop. `_MotionContainer.svelte` enters scope for that loop and one import. New Step 0 merges the batch branch into the lane. `Planned at` re-stamped to 890fcb52.
- Evidence: a scratch sketch (table patch made a no-op, the rule added in the slot) passed `e2e/svg` 74/74 in Chromium and Firefox, including :529. The standard is not lowered: every original gate stays, and :529 is now named as the red-to-green proof.
- Action: plan amended; re-dispatch to the executor.

## Checkpoint 3 — 2026-12-15 13:28 — ON TRACK

2d192727 · second run on `lane/1503-svg-units` against the amended plan (fresh executor: opus); merged into `feat/motion-15.0.3`.

- Scope: nine files, all in the amended in-scope list. `_MotionContainer.svelte` changes only the svg import list and the slot loop (6 lines).
- Intent: the four workaround names are gone from `svg.ts`, `effects.ts`, `animateValue.ts` and `visualElementCore.ts`; `svgLengthStyleValue` matches the plan's text; attributes are written with plain `String(value)`.
- Executor's results: Step 1 red before the removal (`expected '5px' to be '5'`); `e2e/svg` 74 passed (37 Chromium + 37 Firefox); `:529` in Firefox 1 passed; `e2e/svg e2e/vanilla-values e2e/effects` 96 passed; `pnpm test:only` 1895 passed.
- The batch e2e run in progress was built before this merge, so it does not cover this plan. Guard reruns the SVG-related e2e directories on the merged tree afterwards.
- Action: none needed. The final verdict waits on that rerun and sign-off.
