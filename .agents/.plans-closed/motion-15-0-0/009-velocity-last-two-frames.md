# Plan 009: Read layout velocity from the value's last two frames, as Motion 15 does

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If a "STOP condition" occurs, stop and report. Do not edit the batch `README.md`.
>
> **Never use `git stash`.** **Port**: `PW_PORT=4409`. Never use or kill port 4198. Never set `PW_REUSE_SERVER`.
>
> **Drift check (run first)**: `git diff --stat 13ba0922..HEAD -- src/lib/utils/motionDomProjection.ts src/lib/utils/motionDomProjection.spec.ts`. Then confirm `readSnapshotVelocity` still matches the excerpt below.
>
> **Revision 2026-12-06**: drift baseline filled in as `13ba0922`, where `feat/motion-15.0.0` has plans 001, 002, 003, 004, 007 and 008 merged. On that tree `pnpm check` gives 0 errors and `pnpm test:only` passes 1835/1835. Reorder and drag work again: plan 007's root cause was the MOUNT effect tracking bound MotionValues, fixed with `untrack` in `_MotionContainer.svelte`. Plans 006 (PresenceChild `inert`) and 010 (test regexes) are still running in parallel and don't touch this plan's files.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: 001 (motion-dom 15 fields), 003 and 007 (both edit `motionDomProjection.ts`; merge them first)
- **Wave**: 3
- **Category**: migration
- **Planned at**: commit `96b88888`, 2026-12-04; re-baselined at `13ba0922` on 2026-12-06

## Why this matters

The 14.14.0 batch ported layout velocity into our hand-built snapshots (`readSnapshotVelocity`), using motion-dom 14.14's formula `motionValue.getVelocity()`. Motion 15 changed its own snapshot code (`b2fcb2e0d` "Read layout velocity from the value's last two frames", `0f692bc29` "Keep layout velocity when an interrupt follows a long frame") because `getVelocity()` returns 0 once the last frame is more than 30 ms old. After a slow frame or a long Svelte flush, an interrupted layout spring then restarts from rest. Our copy won't get that fix for free.

Upstream, `packages/motion-dom/src/projection/node/create-projection-node.ts:~1235-1258` @v15:

```ts
/**
 * Worked out from the value's last two frames, as its own
 * getVelocity() reads 0 once the last frame is 30ms old,
 * which a slow frame or a long render before this snapshot
 * can pass. NaN before its second frame. In progress
 * (0-1000) per ms, which is edge px per second.
 */
const value = this.motionValue as any
const progress =
    (edges &&
        (value.current - value.prevFrameValue) /
            (value.updatedAt - value.prevUpdatedAt)) ||
    0
const velocity = [0, 1, 2, 3, 4, 5].map(
    (i) =>
        (i < 4
            ? edges &&
              (this.edgeValues
                  ? this.edgeVelocity!(i)
                  : -edges[i] * progress)
            : visualElement
                  ?.getValue(i < 5 ? "x" : "y")
                  ?.getVelocity()) || 0
)
```

Note: no `/ 1000` any more — the per-ms progress already gives px/s.

## Current state

`src/lib/utils/motionDomProjection.ts:~14-22` `SnapshotVelocitySource` type (`motionValue?: { getVelocity(): number }`), and `:~242-264`:

```ts
export const readSnapshotVelocity = (
    node: SnapshotVelocitySource
): Pick<Measurements, 'velocity' | 'relativeVelocity'> => {
    ...
    const progress = (edges && node.motionValue?.getVelocity()) || 0
    const velocity = [0, 1, 2, 3, 4, 5].map(
        (i) =>
            (i < 4
                ? edges && (node.edgeValues ? node.edgeVelocity!(i) : (-edges[i] * progress) / 1000)
                : visualElement?.getValue(i < 5 ? 'x' : 'y')?.getVelocity()) || 0
    )
```

Comments citing `@ v14.14.0` line numbers: `:229`, `:1401`, `:2729`. Tests: `src/lib/utils/motionDomProjection.spec.ts` (grep `readSnapshotVelocity`). e2e: `e2e/layout/velocity.spec.ts`, `e2e/layout-id/throw.spec.ts`.

## Commands you will need

| Purpose | Command | Expected |
| --- | --- | --- |
| Unit | `pnpm vitest run src/lib/utils/motionDomProjection.spec.ts` | pass |
| e2e | `PW_PORT=4409 pnpm exec playwright test --project=chromium e2e/layout/velocity.spec.ts e2e/layout-id/throw.spec.ts e2e/layout` | pass |
| Typecheck | `pnpm check` | 0 errors |

## Scope

**In scope**: `readSnapshotVelocity` and `SnapshotVelocitySource` in `src/lib/utils/motionDomProjection.ts`, the three `@ v14.14.0` comments, `src/lib/utils/motionDomProjection.spec.ts`, `.changeset/velocity-last-two-frames.md`.

**Out of scope**: every other function in `motionDomProjection.ts`.

## Steps

### Step 1: Red unit test

In `motionDomProjection.spec.ts`, call `readSnapshotVelocity` with a fake node whose `currentAnimation.state === 'running'`, `animationEdges = [10, 0, 0, 0]`, and a `motionValue` with `current: 600, prevFrameValue: 500, updatedAt: 1000, prevUpdatedAt: 984` and a `getVelocity()` that returns `0` (simulating a last frame > 30 ms old). Expected `velocity[0]` = `-10 * (100 / 16)` = `-62.5`. **Red**: current code returns no `velocity` (all zero).

**Verify**: FAILS.

### Step 2: Port

Update the type to `{ current: number; prevFrameValue?: number; updatedAt: number; prevUpdatedAt?: number }` (read through a narrow cast if motion-dom's `MotionValue` type marks them private, with a comment citing upstream), compute `progress` as upstream, drop `/ 1000`. Update the three comments to `@ v15.0.0` line numbers (find them in `git -C ~/Github/motion show v15.0.0:packages/motion-dom/src/projection/node/create-projection-node.ts`).

**Verify**: Step 1 passes; existing `readSnapshotVelocity` tests pass (if one hard-codes the old `/1000` result, recompute it under the new formula and say so in the commit).

### Step 3: Browser gate

**Verify**: the e2e command passes.

## Test plan

Red-first: Step 1.

## Done criteria

- [ ] `grep -n "getVelocity()) || 0" src/lib/utils/motionDomProjection.ts` no longer matches the progress line
- [ ] `grep -n "v14.14.0" src/lib/utils/motionDomProjection.ts` → no matches
- [ ] Commands pass; only in-scope hunks changed

## STOP conditions

- `prevFrameValue` / `prevUpdatedAt` don't exist on motion-dom 15's `MotionValue` (check `node_modules/motion-dom/dist/index.d.ts` and the source).
- Layout e2e regress.

## Maintenance notes

- This copies a private-field read from upstream; re-check it on each bump.
