# Guard log — 003 remove-svg-length-px-workaround

## Checkpoint 1 — 2026-12-15 13:05 — BLOCKED (plan defect; executor stopped correctly)

e6b63b0d · `lane/1503-svg-units` (executor: opus), **not merged**.

- The executor hit the plan's STOP condition at Step 4: with the workaround removed, `[firefox] e2e/svg/motion-value-attributes.spec.ts:529` ("a style rewrite without a props commit keeps a style-routed bound value") fails, expected `60px`, received `40px`. It failed again alone and passes with the workaround restored. The executor reverted its uncommitted edits; only the red-test commit e6b63b0d is on the lane.
- Diagnosis: upstream's fix (`e94164168`) adds `px` only inside `effects/style` `styleValue`. Our workaround patches motion-dom's shared `numberValueTypes` table (`src/lib/utils/svg.ts:68-70`), which our own declarative style slot also reads. Removing the patch leaves that slot writing a unitless `cx`, which Firefox drops. The plan measured only the `animate()` path.
- This is a plan defect, not executor drift.
- Action: reported to operator. Needs a decision: amend the plan (drop the global table patch but give our style slot upstream's `svgLength` → `px` rule) or drop it and keep the workaround.
