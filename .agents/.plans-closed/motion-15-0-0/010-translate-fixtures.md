# Plan 010: Make projection-transform checks recognise Motion 15's `translate(x, y)`

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If a "STOP condition" occurs, stop and report. Do not edit the batch `README.md`.
>
> **Never use `git stash`.** **Port**: `PW_PORT=4410`. Never use or kill port 4198. Never set `PW_REUSE_SERVER`.
>
> **Drift check (run first)**: `git diff --stat 782a94da..HEAD -- e2e/reorder/wrap-axis-x.spec.ts e2e/independent-transforms/layout-rotating-3d.spec.ts src/routes/tests/independent-transforms`
> Expected: no output.
>
> **Revision 2026-12-05**: drift baseline moved to `782a94da` (plan 001 merged: Motion 15.0.0 pinned; type-only `VisualElement<any>` change at `motionDomProjection.ts:~37` and `createMotionVisualElement`'s return type, so `motionDomProjection.ts` line numbers shift by +2). The plan-001 tree now has 0 typecheck errors and 7 known unit failures (2 SVG for plan 004, 5 Reorder for plan 007).
>
> **Revision 2026-12-05 (2)** (agreed with the maintainer): the first run disproved two parts of this plan.
> - **wrap-axis-x leaves scope.** Its regex checks drag output (`translateX`), not projection output, and upstream's `tests/react/issue-2255.spec.ts` @ v15.0.0 keeps the same regex. Do not edit it.
> - **Step 1 is replaced.** For each of the 4 remaining sites (`e2e/independent-transforms/layout-rotating-3d.spec.ts:~83`, the `isDistorted` helpers in `layout-ancestor-rotating-3d/+page.svelte:~76` and `layout-sibling-rotating-3d/+page.svelte:~112`, and `projectionY` in `layout-user-transform/+page.svelte:~100`):
>   1. Temporarily log the element's inline `transform` mid-layout-animation on the plan-001 tree.
>   2. Show that the log contains Motion 15 projection output (`translate(Xpx, Ypx)`) that the old regex does not match.
>   3. Show that the widened regex matches it.
>   4. Remove the logging. If a site never shows projection output, leave that site alone and report it.
> - **Use these regexes.**
>   - `layout-rotating-3d` and the two `isDistorted` helpers: `/translate(?:3d)?\((?!0px, 0px)|translate[XY]\((?!0px\))/`.
>   - `projectionY`: `/translate(?:3d)?\([^,]+,\s*(-?[\d.]+)px/`. It must NOT accept `translateY(`, because that page sets a user-written `translateY(40px)`.
> - Step 2's "the inversion now fails" check means each widened check can fail when projection output is present.

## Status

- **Priority**: P2 (tests silently stopped testing)
- **Effort**: S
- **Risk**: LOW
- **Depends on**: 001
- **Wave**: 2
- **Category**: tests
- **Planned at**: commit `96b88888`, 2026-12-04; re-baselined at `782a94da` on 2026-12-05

## Why this matters

Motion 15 writes the projection's translation as `translate(x, y)` when z is 0 (`packages/motion-dom/src/projection/styles/transform.ts:~21-25` @v15, from `38d5408f6`), where 14.x wrote `translate3d(x, y, 0)`. Several of our tests and test pages detect "is this element being projected?" with a `/translate3d\(/` regex. They still pass on 15.0.0, but only because they can no longer see the projection: negative checks ("no projection transform") can't fail any more. That's worse than a red test.

## Current state

Found at planning time (re-run `grep -rn "translate3d" e2e src/routes/tests src/lib --include=*.ts --include=*.svelte` to confirm the full list):
- `e2e/reorder/wrap-axis-x.spec.ts:~48,53` — negative matches.
- `e2e/independent-transforms/layout-rotating-3d.spec.ts:~83`.
- `src/routes/tests/independent-transforms/layout-ancestor-rotating-3d/+page.svelte:~76`, `layout-sibling-rotating-3d/+page.svelte:~112`, `layout-user-transform/+page.svelte:~100` — detect projection with `/translate3d\(/`. (Paths are under `src/routes/tests/`; locate with grep if the folder differs.)
- `src/lib/utils/motionDomProjection.spec.ts:~1559` already accepts both forms — use it as the pattern.
- `src/lib/components/Reorder/board.component.spec.ts:~63` has the same problem but **plan 007 owns that file**; leave it.

Real user `transform` values with `translate3d` (e.g. a page that sets `translateZ`) are legitimate; only change regexes whose purpose is detecting **projection** output.

## Commands you will need

| Purpose | Command | Expected |
| --- | --- | --- |
| e2e | `PW_PORT=4410 pnpm exec playwright test --project=chromium e2e/independent-transforms e2e/reorder/wrap-axis-x.spec.ts` | pass (wrap-axis-x may still fail for plan 007's reason — see Step 3) |
| Typecheck | `pnpm check` | 0 errors |

## Scope

**In scope**: the files listed above except `board.component.spec.ts`, plus any other projection-detecting regex your grep finds in `e2e/` or `src/routes/tests/` (list them in your report).

**Out of scope**: `src/lib/**` library code, `board.component.spec.ts`.

## Steps

### Step 1: Prove the blind spot

For one negative check (wrap-axis-x), temporarily invert its expectation and run it on the plan-001 tree. **Expected**: the inverted check also passes (the regex matches nothing either way). Revert.

**Verify**: inverted check passes → blind spot confirmed. If it fails, STOP: this plan's premise is wrong for that file.

### Step 2: Widen

Replace each projection regex with one that accepts `translate(`, `translate3d(` and `translateX(`/`translateY(` — copy the shape from `motionDomProjection.spec.ts:~1559`.

**Verify**: the Step 1 inversion now **fails** (the check sees projection again), then restore the original expectation.

### Step 3: Gate

Run the e2e command. A widened check that now fails is a real regression the old regex hid: if it's in `e2e/reorder/`, record it for plan 007 and leave it failing; elsewhere, STOP and report.

## Test plan

Step 1/2 inversion proves each widened check can fail. No library change.

## Done criteria

- [ ] `grep -rn "translate3d\\\\(" e2e src/routes/tests` → only matches that are not projection detection (listed in report)
- [ ] e2e command passes apart from documented plan-007 failures
- [ ] Only in-scope files changed

## STOP conditions

- A widened check outside `e2e/reorder/` fails.

## Maintenance notes

- Prefer a shared e2e helper (`e2e/_helpers/transform.ts` exists) for "is projected" checks next time.
