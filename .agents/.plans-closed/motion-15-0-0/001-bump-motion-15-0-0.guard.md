# Guard log: plan 001 (pin Motion 15.0.0)

## 2026-12-05: PLAN AMENDED (twice)
- **Run 1 STOP:** type error 6 was not a duplicate. It is at `motionDomProjection.ts:574`, outside the plan's scope. With the maintainer's agreement, the `ProjectionVisualElement` declaration was brought into scope for a type-only fix (`1ab5d9d8`).
- **Run 2 STOP:** the prescribed `VisualElement<HTMLElement | SVGElement>` is invariant under motion-dom 15 (`BindValue<T>`) and cascades to 18 errors. Amended to `VisualElement<any>` at both declarations, matching upstream `create-projection-node.ts:303` @ v15.0.0 (`f363e60a`). The executor proved the variance with a scratch `tsc`, so this was a plan defect, not drift.

## 2026-12-05: final, PASS
Executor: opus, lane `lane/1500-bump`. Snapshot `782a94da`, fast-forwarded into `feat/motion-15.0.0`.

### Reproduced by the guard
- `git diff --stat f363e60a..782a94da`: 11 files, all in scope as amended. `motionDomProjection.ts` changes only the type declaration plus its comment and eslint-disable. `"version"` is unchanged.
- `pnpm check`: 0 errors, 35 warnings (the same warnings as on 14.14.0).
- `pnpm test:only`: 7 failed / 1814 passed. All 7 are on Step 6's left-red list:
  - `visualElementCore.spec.ts` SVG attribute routing (2), owned by plan 004.
  - `board.component.spec.ts` (3) and `reorder.component.spec.ts` (2), owned by plan 007.
- `pnpm build`: exit 0.
- The allowlist adds exactly the 19 names and removes the 8. The jump spec still asserts that the animation stops and that the value ends at the jumped value (it now checks `onChange` arg 0, as upstream v15 does).

### Notes
- The executor renamed `MotionValueState` → `MotionNode` in 3 more docs spots (frontmatter, SEO, intro). This is within the custom-effects docs scope.
- Process slip (guard): a stray `git checkout <sha> --` left the lane detached. The snapshot landed on a detached HEAD, and the lane branch was re-pointed to `782a94da` before merging. No work was lost.
- README status row updated by the dispatcher. No e2e in this lane, per the plan.
