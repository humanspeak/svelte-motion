# Plan 008: Add the `domDrag` and `domLayout` feature bundles

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If a "STOP condition" occurs, stop and report. Do not edit the batch `README.md`.
>
> **Never use `git stash`.** **Port**: `PW_PORT=4408`. Never use or kill port 4198. Never set `PW_REUSE_SERVER`.
>
> **Drift check (run first)**: `git diff --stat 782a94da..HEAD -- src/lib/features src/lib/index.ts src/lib/index.spec.ts docs/src/routes/docs/lazy-motion src/routes/tests/lazy-motion`
> Expected: no output. On a change, compare the excerpts below; on a mismatch, STOP.
>
> **Revision 2026-12-05**: drift baseline moved to `782a94da` (plan 001 merged: Motion 15.0.0 pinned; type-only `VisualElement<any>` change at `motionDomProjection.ts:~37` and `createMotionVisualElement`'s return type, so `motionDomProjection.ts` line numbers shift by +2). The plan-001 tree now has 0 typecheck errors and 7 known unit failures (2 SVG for plan 004, 5 Reorder for plan 007).

## Status

- **Priority**: P3 (API parity)
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none (sits in wave 2 so its lane has the bump)
- **Wave**: 2
- **Category**: migration / feature
- **Planned at**: commit `96b88888`, 2026-12-04; re-baselined at `782a94da` on 2026-12-05

## Why this matters

Motion 15.0.0 adds two public `LazyMotion` feature bundles (`@public` in `packages/framer-motion/src/render/dom/features-drag.ts` and `features-layout.ts` @v15, exported from `packages/framer-motion/src/index.ts:~36-37`):

```ts
/**
 * Animations, gestures, pan and drag — without the layout projection
 * system. Use `domMax` when combining `drag` with `layout`, `layoutId`,
 * `layoutScroll`, or `Reorder`.
 */
export const domDrag: FeatureBundle = Object.assign({}, domAnimation, dragMeasure)

/** Animations, gestures and layout animations — without drag or pan. */
export const domLayout: FeatureBundle = Object.assign({}, domAnimation, layout)
```

Code ported from React that imports them fails against svelte-motion. Our export tripwire only checks `motion`'s runtime exports, not framer-motion's React ones, so nothing flags the gap.

Our bundles are flag objects. `src/lib/features/index.ts`:

```ts
export type FeatureBundle = {
    animations?: true
    gestures?: true
    drag?: true
    layout?: true
    pinch?: PinchFeatureDefinition
}
```

Existing bundles: `src/lib/features/domAnimation.ts`, `domMax.ts`, `domMin.ts`, `pinchFeatures.ts`; exported from `src/lib/index.ts:15-16` (`domAnimation`, `domMax`). `_MotionContainer.svelte:~308-309` already gates `drag` and `layout` separately, so the flags work today.

## Commands you will need

| Purpose | Command | Expected |
| --- | --- | --- |
| Unit | `pnpm vitest run src/lib/features src/lib/index.spec.ts` | pass |
| Typecheck | `pnpm check` | 0 errors |
| e2e | `PW_PORT=4408 pnpm exec playwright test --project=chromium e2e/lazy-motion` | no new failures (Reorder-in-LazyMotion failures belong to plan 007) |
| Docs | `pnpm build && rm -rf docs/node_modules/.vite && pnpm --dir docs check` | 0 errors |

## Scope

**In scope**: `src/lib/features/domDrag.ts`, `src/lib/features/domLayout.ts` (create, mirroring `domAnimation.ts`/`domMax.ts` style and JSDoc), `src/lib/features/index.spec.ts`, `src/lib/index.ts` (two export lines), `src/lib/index.spec.ts` (if it lists our own public exports — check), `docs/src/routes/docs/lazy-motion/+page.svx` (bundle table `:~44-49`), one test page + e2e: `src/routes/tests/lazy-motion/dom-drag-layout/+page.svelte` and `e2e/lazy-motion/dom-drag-layout.spec.ts`, a link in `src/routes/+page.svelte` (LazyMotion section), `.changeset/dom-drag-dom-layout.md`.

**Out of scope**: real code splitting (bundles stay flags; see README "Direction"), `_MotionContainer.svelte`.

## Steps

### Step 1: Red unit test

In `src/lib/features/index.spec.ts`, import `domDrag` and `domLayout` from `$lib` and assert: `domDrag` has `animations`, `gestures`, `drag` and not `layout`; `domLayout` has `animations`, `gestures`, `layout` and not `drag`. Compare to `domAnimation` for the shared keys.

**Verify**: FAILS (imports undefined / module has no export).

### Step 2: Add the bundles

Create the two files with Google-style JSDoc copied in spirit from upstream (include "Use `domMax` when combining `drag` with `layout`, `layoutId`, `layoutScroll`, or `Reorder`" on `domDrag`). Export from `src/lib/index.ts` next to `domAnimation`/`domMax`.

**Verify**: Step 1 passes; `pnpm check` 0 errors.

### Step 3: Test page and e2e

Page: `<LazyMotion features={domDrag}>` with an `m.div drag` box and `<LazyMotion features={domLayout}>` with an `m.div layout` that toggles size on a button. Add a TesterPanel like neighbouring `src/routes/tests/lazy-motion/*` pages (hidden under `?@isPlaywright=true`; copy the pattern from an existing lazy-motion page). e2e: the drag box follows a drag; the layout box animates its size change (sample a mid-animation width between start and end); under `domDrag`, `layout` on a sibling `m.div` does **not** animate.

**Verify**: `PW_PORT=4408 pnpm exec playwright test --project=chromium e2e/lazy-motion/dom-drag-layout.spec.ts` → pass.

### Step 4: Docs, link, gate

Add both rows to the lazy-motion docs table; link the page from `src/routes/+page.svelte`; trunk; changeset (minor-worthy feature, but write `patch` — the maintainer's label decides): "Add `domDrag` and `domLayout` LazyMotion feature bundles (Motion 15)."

## Test plan

Net-new API: Step 1's unit test is red until the export exists; Step 3 adds browser coverage.

## Done criteria

- [ ] `grep -n "domDrag\|domLayout" src/lib/index.ts` → 2 exports
- [ ] Unit, e2e, docs commands pass
- [ ] Only in-scope files changed

## STOP conditions

- `_MotionContainer.svelte` turns out not to honour `drag`/`layout` flags independently (the e2e under `domDrag` animates layout).

## Maintenance notes

- Upstream's `domDrag` measures drag without the projection tree (`dragMeasure`). Our flags can't do that without real code splitting; we load projection for drag regardless. Behaviour matches; only bundle size differs.
