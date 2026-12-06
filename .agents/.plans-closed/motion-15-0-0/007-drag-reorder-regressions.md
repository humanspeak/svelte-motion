# Plan 007: Find and fix the drag and Reorder regressions Motion 15 causes (investigation gate)

> **Executor instructions**: Follow this plan step by step. This plan has an **investigation gate** (Step 2): if it does not identify a root cause, stop and report instead of guessing fixes. Run every verification command. Do not edit the batch `README.md`.
>
> **Never use `git stash`.** **Port**: `PW_PORT=4407`. Never use or kill port 4198. Never set `PW_REUSE_SERVER`.
>
> **Drift check (run first)**: `git diff --stat 782a94da..HEAD -- src/lib/utils/motionDomProjection.ts src/lib/components/Reorder src/lib/utils/drag* src/lib/utils/vanillaDrag.ts src/lib/html/_MotionContainer.svelte e2e/reorder e2e/drag`
> Expected: only changes from plans merged before this lane was cut (plans 001–006). Compare the excerpts below; on a mismatch, STOP.
>
> **Revision 2026-12-05**: drift baseline moved to `782a94da` (plan 001 merged: Motion 15.0.0 pinned; type-only `VisualElement<any>` change at `motionDomProjection.ts:~37` and `createMotionVisualElement`'s return type, so `motionDomProjection.ts` line numbers shift by +2). The plan-001 tree now has 0 typecheck errors and 7 known unit failures (2 SVG for plan 004, 5 Reorder for plan 007).
>
> **Revision 2026-12-06 (2)**: the Firefox STOP in Step 5 is resolved as pre-existing. `main`'s `playwright.config.ts` has no Firefox project. The 12 Firefox drag failures (`brutalist-stage`, `controls`, `ref-constraints-shift`, `settle-cancel`, `axis-handoff`, `flick-from-standstill`) are exactly the specs that open PR #521 adjusts for Firefox (`649d027f`, `e1e7c847`). On that branch (Motion 14.14.0 with #521's test fixes) all 23 tests in those files pass in Firefox; the guard ran this on port 4409. The Firefox gate for this plan is therefore deferred to the batch's full run after #521 lands. Finish Step 6 (changeset) and report. The guard also confirmed that this fix clears plan 003's 3 `use-presence` e2e failures (11/11 pass on this lane alone).

## Status

- **Priority**: P1 (release blocker: Reorder doesn't work in a browser on Motion 15)
- **Effort**: M–L
- **Risk**: MED–HIGH
- **Depends on**: 001
- **Wave**: 2
- **Category**: migration / bug
- **Planned at**: commit `96b88888`, 2026-12-04; re-baselined at `782a94da` on 2026-12-05

## Why this matters

With only the Motion 15.0.0 pin applied (no other change), the full Chromium e2e suite gives **50 failed / 961 passed**. 34 of the failures are Reorder and 9 are drag. Basic Reorder is broken in a real browser: in `e2e/reorder/basic.spec.ts:33`, dragging `tomato` 60 px down (one slot) produced `cucumber,cheese,lettuce,tomato` instead of `cucumber,tomato,cheese,lettuce` — the item ran to the **end of the list**, as if each swap's layout shift were added to the drag offset again instead of being compensated. Five jsdom unit tests fail the same way. Nothing in Reorder or drag can ship until this is understood.

## Current state

### Failing tests (15.0.0 pin only, Chromium)

Unit (`pnpm test:only`):
- `src/lib/components/Reorder/reorder.component.spec.ts` › "keeps the active pointer session alive when the group axis changes" (`:147`): after drag x = 30, re-render with `axis: 'xy'`, move pointer +20 → expected x **50**, got **20** (the origin shifted by exactly −30, the current x).
- `…` › "rebases an active drag when a keyed reorder moves its layout slot" — expected **30**, got **−70**.
- `src/lib/components/Reorder/board.component.spec.ts` › "keeps whileDrag on the moved item" (expected `true`, got `false`), "carries how the item looks into its new group" (expected `1`, got `1.5`), "lets the item move again in a later gesture once the groups refused it" (lists unchanged).

e2e drag:
- `e2e/drag/transform-page-point.spec.ts`: `:480` "keeps second-session offset gesture-relative and retains stable-closure history" (boundValues expected `{x:100,y:55}`, got x `70`), `:578` "matches numeric, ref, and resized ref bounds", `:674` "matches scrolled controls snap and real layout displacement", `:719` "keeps repeated controls snaps aligned after drag and settled parent layout", `:728` "keeps nonzero-initial controls snaps aligned after settled parent layout".
- `e2e/drag/mobile-drawer.spec.ts`: `:49` "dragging the handle past the threshold closes the drawer" (drawer stays visible), `:60` "a short drag snaps back and keeps the drawer open" (settled y **540**, expected < 5), `:74` "the bound y MotionValue is elastic-damped, not double-applied", `:89` "clicking the backdrop closes the drawer".
- Passing (useful control): `e2e/drag/basic.spec.ts` "second drag starts from transformed position".

e2e Reorder (every one fails):
```
e2e/lazy-motion/reorder-lazy-motion.spec.ts:33 (async + sync features)
e2e/lazy-motion/reorder-strict.spec.ts:17 (async + sync features)
e2e/reorder/axis-auto.spec.ts:29, :37
e2e/reorder/axis-x.spec.ts:12, :39
e2e/reorder/basic.spec.ts:33, :40, :45, :50, :106
e2e/reorder/board.spec.ts:101, :211, :236
e2e/reorder/click-after-drag.spec.ts:28
e2e/reorder/custom-drag.spec.ts:10
e2e/reorder/deferred.spec.ts:11
e2e/reorder/grid.spec.ts:10
e2e/reorder/immutable-values.spec.ts:63
e2e/reorder/ref-constraints-scroll.spec.ts:101
e2e/reorder/rtl.spec.ts:10, :67
e2e/reorder/scrollable.spec.ts:26, :59, :122
e2e/reorder/siblings-flip.spec.ts:10, :45, :81
```

### Hypotheses already tested and RULED OUT at planning time (don't repeat them)

1. **`startUpdate(true)` at our post-patch sites.** Motion 15's `startUpdate(isUnmount)` (`create-projection-node.ts:~906-923` @v15) now measures dragged nodes (`snapshotDragged`, `dragSnapshot`, ~:3149-3168) unless `isUnmount`. Our adapter calls `root.startUpdate()` **after** Svelte patches the DOM at `motionDomProjection.ts:1156, 1250, 1382, 1499, 2199, 2297, 2405, 2434, 2704`. Changing all nine to `startUpdate(true)` left all 5 unit failures **unchanged**. (The mechanism may still matter combined with something else; it is not sufficient alone.)
2. **The board spec's transform-parsing regex.** Motion 15 writes `translate(x, y)` instead of `translate3d(x, y, 0)` (`projection/styles/transform.ts:~21-25` @v15). Widening `board.component.spec.ts:~63` to accept `translate(` left all 3 board failures unchanged. (Still fix that regex in this plan — it now silently misses projection transforms — but it's not the cause.)

### Upstream changes in the drag/projection area (v14.14.0..v15.0.0)

Start your diff reading here (`git -C ~/Github/motion show <sha>` / `git diff v14.14.0..v15.0.0 -- <path>`):
- `139959341` decouple drag from layout projection (domDrag/domLayout); `8949cbde2`; `361f04031`; `85cf63c66` drag()/animateLayout() render with a node, not a VisualElement.
- `packages/motion-dom/src/gestures/drag/VisualElementDragControls.ts` (150 lines changed): `elementDragControls` moved to `state/controls.ts`; `onStart` now calls `measureScroll` + `projection.updateLayout()` when `projection.isMeasureOnly`; `resolveConstraints` no longer rebases relative constraints by `layout.layoutBox` or tracks `hasMutatedConstraints` (`850db9b9c`, `b265c329b`: relative constraints are "already in the space of the x/y motion values").
- `packages/motion-dom/src/gestures/drag/projection.ts` + new `measure-node.ts` (`createDragMeasureNode`).
- `c4eee4ecf` "Measure dragged nodes before the DOM changes", `6ec20d287`.
- `5bf6779a7` setOptions merge (judged FREE: we never pass `crossfade`), `621d3a9cb` / `5b1dc4eca` tree walks only layout nodes, `f98f22c42`, `65e2117ba`, `af86d8caf` (projection frame writes only bound transforms and a `written` cache).
- `89ef737f0` / `c56d05564` / `960c23072` MotionNode, per-key write functions, one shared engine (`nodeStore` replaces `visualElementStore`; see plan 003 for how writes capture the element).

### Our code

- `src/lib/utils/motionDomProjection.ts` (~2900 lines): adapter driving motion-dom's `HTMLProjectionNode`; hand-builds snapshots; the nine `startUpdate()` sites above; `acquireDragNode`.
- `src/lib/components/Reorder/` — `Group.svelte`, `Item.svelte` (~:246 reads `elementDragControls`), `board.ts` (~:259, :338 read `elementDragControls`), `Board.svelte`, `autoScroll.ts`.
- Drag wiring in `src/lib/html/_MotionContainer.svelte` (grep `VisualElementDragControls`, `dragControls`, `dragConstraints`) and `src/lib/utils/vanillaDrag.ts`.

## Commands you will need

| Purpose | Command | Expected (after fix) |
| --- | --- | --- |
| Reorder unit | `pnpm vitest run src/lib/components/Reorder` | pass |
| One e2e | `PW_PORT=4407 pnpm exec playwright test --project=chromium e2e/reorder/basic.spec.ts` | pass |
| Drag + Reorder e2e | `PW_PORT=4407 pnpm exec playwright test --project=chromium e2e/reorder e2e/drag e2e/lazy-motion` | pass |
| Firefox | same with `--project=firefox` | pass |
| Typecheck | `pnpm check` | 0 errors |

## Scope

**In scope**: `src/lib/utils/motionDomProjection.ts` (outside `rehome`, which plan 003 owns), `src/lib/components/Reorder/**` except the pointermove handoff in `board.ts` `receive` (plan 011), drag wiring in `_MotionContainer.svelte` and `src/lib/utils/vanillaDrag.ts` / `src/lib/utils/drag*.ts`, `src/lib/components/Reorder/board.component.spec.ts` (fixture regex), new unit tests, `.changeset/drag-reorder-motion-15.md`.

**Out of scope**: the e2e specs' expectations (they encode upstream behaviour — fix the library, not the tests, unless Step 2 proves an upstream behaviour change, then STOP and report it first), `node_modules`, `rehome` in `motionDomProjection.ts` (plan 003), `readSnapshotVelocity` (plan 009).

## Steps

### Step 1: Smallest reproduction

Use the unit test "keeps the active pointer session alive when the group axis changes" as the probe. Instrument (temporary `console.log`, removed before commit) the drag controls' origin (`originPoint`), the x MotionValue, and every place that changes the origin or the MotionValue after the re-render: the projection's `didUpdate` / `"measure"` listeners in `VisualElementDragControls`, our adapter's layout-change handling, and any `elementDragControls.get(ve)` consumer in Reorder. Find which call shifts x's origin by −30.

**Verify**: you can name the call (file:line on both sides) that applies the −30.

### Step 2: Investigation gate

Explain the root cause in the README-facing report: which Motion 15 change (cite the commit/sha from the list above or another you found) made which of our code paths wrong. Then check the explanation against one browser failure: run `e2e/reorder/basic.spec.ts:33` with the same logging (via `page.on('console')` in a scratch spec) and confirm the layout shift is double-applied as predicted.

**If you cannot name a root cause after Step 1 and this check, STOP and report** what you logged. Do not try fixes blindly.

### Step 3: Red tests

Add a focused unit test in `reorder.component.spec.ts` (or a new drag spec) that reproduces the root cause in the smallest form you found, separate from the 5 existing failures. It must fail on the current tree.

**Verify**: new test FAILS for the identified reason.

### Step 4: Fix

Fix our code to match Motion 15's model (standing rule: adopt upstream's behaviour; don't patch around it). Typical shapes, depending on Step 2: measure dragged nodes before Svelte patches (as upstream now does in `startUpdate`) instead of after; stop rebasing relative constraints ourselves if upstream no longer does; create drag nodes through the new path if `isMeasureOnly` changed. Also widen the board fixture regex to accept `translate(x, y)`.

**Verify**: the new test, the 5 existing unit failures, and `e2e/reorder/basic.spec.ts` pass.

### Step 5: Browser gate

Run the drag + Reorder e2e command in Chromium and Firefox.

**Verify**: all pass. If a subset still fails with a **different** symptom, STOP and report it with errors (it may be plan 011's handoff or a second root cause).

### Step 6: Gate

`pnpm check`, `pnpm test:only` (no failures except those owned by unmerged plans), trunk, changeset (patch): "Drag and Reorder work under Motion 15."

## Test plan

Red-first: the 5 existing unit failures and ~43 e2e failures are the red; Step 3 adds the minimal reproduction.

## Done criteria

- [ ] `pnpm vitest run src/lib/components/Reorder` → pass
- [ ] Drag + Reorder + lazy-motion e2e pass in Chromium and Firefox
- [ ] A new unit test pins the root cause
- [ ] The README report states the root cause with citations
- [ ] `git diff -- src/lib/utils/motionDomProjection.ts` does not touch `rehome` or `readSnapshotVelocity`

## STOP conditions

- Step 2 gate fails (no root cause).
- The root cause is an upstream behaviour change that the e2e specs pin the old way (report before changing any spec).
- A fix needs a motion-dom patch.
- Fixing requires editing `rehome` (plan 003) or `board.ts` `receive` (plan 011).

## Maintenance notes

- Record the root cause in a code comment at the fix, citing the upstream commit, so the next bump can check it.
- Plans 009 and 011 (wave 3) edit `motionDomProjection.ts` and `board.ts` after this merges.
