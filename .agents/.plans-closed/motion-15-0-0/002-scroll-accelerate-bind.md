# Plan 002: Keep `useScroll` values on native scroll timelines under Motion 15

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If a "STOP condition" occurs, stop and report. Do not edit the batch `README.md`.
>
> **Never use `git stash`.** **Port**: `PW_PORT=4402` on every Playwright command. Never use or kill port 4198. Never set `PW_REUSE_SERVER`.
>
> **Drift check (run first)**: `git diff --stat 782a94da..HEAD -- src/lib/utils/scroll.svelte.ts src/lib/utils/scroll.svelte.spec.ts src/lib/utils/transform.svelte.ts`
> Expected: no output. On a change, compare the excerpts below with the live code; on a mismatch, STOP.
>
> **Revision 2026-12-05**: drift baseline moved to `782a94da` (plan 001 merged: Motion 15.0.0 pinned; type-only `VisualElement<any>` change at `motionDomProjection.ts:~37` and `createMotionVisualElement`'s return type, so `motionDomProjection.ts` line numbers shift by +2). The plan-001 tree now has 0 typecheck errors and 7 known unit failures (2 SVG for plan 004, 5 Reorder for plan 007).

## Status

- **Priority**: P1 (silent performance regression for every scroll-linked animation)
- **Effort**: S
- **Risk**: LOW (adds one field)
- **Depends on**: 001 (needs motion-dom 15.0.0, which exports `bindAccelerate`)
- **Wave**: 2
- **Category**: migration
- **Planned at**: commit `96b88888`, 2026-12-04; re-baselined at `782a94da` on 2026-12-05

## Why this matters

`useScroll` returns progress MotionValues carrying an `accelerate` config, so a `style` binding of opacity/transform/clipPath/filter runs as a native `ScrollTimeline` / `ViewTimeline` WAAPI animation instead of main-thread JS. In Motion 15.0.0 a VisualElement only takes that path when the config has a `bind` function: `packages/motion-dom/src/render/VisualElement.ts:510-524` @v15:

```ts
protected bindValue(key: string, value?: MotionValue) {
    const accelerate = value?.accelerate
    if (
        accelerate?.bind &&
        acceleratedValues.has(key) &&
        this.current instanceof HTMLElement
    ) {
        ...
        this.bindings[key] = {
            stop: accelerate.bind(this.current, key, accelerate),
        }
        return
    }
```

`packages/motion-dom/src/value/index.ts:63-72` @v15 documents `AccelerateConfig.bind`: "Set it to `bindAccelerate`. Without it the value is driven from JS." Upstream's React hook sets it: `packages/framer-motion/src/value/use-scroll.ts:47-51` @v15:

```ts
return {
    bind: bindAccelerate,
    // Refs attach child-first; defer so target.current is populated
    factory: (animation: AnimationPlaybackControls) => {
```

Ours doesn't, so on 15.0.0 every scroll-linked style silently falls back to JS. Nothing throws.

## Current state

- `src/lib/utils/scroll.svelte.ts:1-12` imports (`scroll` from `motion`, a block from `motion-dom`, local helpers).
- `src/lib/utils/scroll.svelte.ts:~147-176`:
  ```ts
  const makeAccelerateConfig = (axis: 'x' | 'y', options: UseScrollOptions): AccelerateConfig => ({
      factory: (animation: AnimationPlaybackControls) => {
          ...
      },
      times: [0, 1],
      keyframes: [0, 1],
      ease: (v: number) => v,
      duration: 1
  })
  ```
- `src/lib/utils/transform.svelte.ts:~222-228` spreads the source value's accelerate config into derived `useTransform` values, so `bind` propagates once the source carries it.
- `src/lib/utils/scroll.svelte.spec.ts:~182-405` asserts on `.accelerate` (shape, times, keyframes); none asserts `bind`.
- `bindAccelerate` is a motion-dom 15 runtime export, allowlisted (not re-exported) by plan 001.

### Red e2e on a 15.0.0 scratch copy (Chromium)

- `e2e/utilities/use-transform-scroll-accelerate.spec.ts:24` "a native scroll-timeline animation drives the element" — poll `hasScrollTimelineAnimation(...)` stays `false`.
- `…:32` "partial range holds its end values (motion#3857)".
- `…:62` "a scroll-linked backgroundColor updates in JS, not as a native ScrollTimeline animation (Motion 14.7)".
- `e2e/utilities/use-scroll-view-timeline-offsets.spec.ts:25` and `:31` — expected `"ViewTimeline"`, received `"none"`.

## Commands you will need

| Purpose | Command | Expected |
| --- | --- | --- |
| One unit spec | `pnpm vitest run src/lib/utils/scroll.svelte.spec.ts` | pass |
| Typecheck | `pnpm check` | 0 errors |
| e2e (these specs) | `PW_PORT=4402 pnpm exec playwright test --project=chromium e2e/utilities/use-transform-scroll-accelerate.spec.ts e2e/utilities/use-scroll-view-timeline-offsets.spec.ts e2e/utilities/use-scroll*.spec.ts e2e/utilities/use-transform*.spec.ts` | pass |
| Lint | `trunk fmt <files>`, `trunk check <files>` | no new issues |

## Scope

**In scope**: `src/lib/utils/scroll.svelte.ts`, `src/lib/utils/scroll.svelte.spec.ts`, `.changeset/scroll-accelerate-bind.md` (create).

**Out of scope**: `transform.svelte.ts` (it already forwards the config), the e2e specs (they are correct as written), the allowlist (plan 001).

## Steps

### Step 1: Red unit test

In `scroll.svelte.spec.ts`, next to the existing accelerate assertions, add a test "attaches motion-dom's bindAccelerate so styles bind to a native timeline (Motion 15)": create `useScroll()` and assert `scrollYProgress.accelerate?.bind` is `bindAccelerate` (import it from `motion-dom`), and the same for `scrollXProgress`. Also assert a `useTransform(scrollYProgress, [0, 1], [0, 1])` value's `accelerate?.bind` is `bindAccelerate` if the spec file already builds `useTransform` values (grep first; otherwise skip that half).

**Verify**: `pnpm vitest run src/lib/utils/scroll.svelte.spec.ts` → the new test FAILS (`expected undefined to be [Function bindAccelerate]`).

Also confirm the e2e red: `PW_PORT=4402 pnpm exec playwright test --project=chromium e2e/utilities/use-transform-scroll-accelerate.spec.ts` → the 3 tests listed above fail.

### Step 2: Fix

Import `bindAccelerate` from `motion-dom` and add `bind: bindAccelerate,` as the first property of the object `makeAccelerateConfig` returns, with a one-line comment: `// Motion 15 only binds a value to a native timeline when \`bind\` is set (VisualElement.bindValue).`

**Verify**: unit spec → all pass; the e2e command in "Commands" → all pass.

### Step 3: Gate

`pnpm check` → 0 errors; `trunk check` on changed files clean. Add `.changeset/scroll-accelerate-bind.md` (patch): "`useScroll` progress values keep running on native scroll timelines under Motion 15."

## Test plan

Red-first: Step 1's unit test fails on the current code with Motion 15; the 5 e2e tests listed are the browser-level red. Green after Step 2.

## Done criteria

- [ ] `grep -n "bind: bindAccelerate" src/lib/utils/scroll.svelte.ts` → 1 match
- [ ] The new unit test exists and passes
- [ ] The e2e command in "Commands" passes
- [ ] `pnpm check` 0 errors; only in-scope files changed

## STOP conditions

- The e2e tests still fail after Step 2 (then the cause is elsewhere: report `page.evaluate(() => document.getAnimations().map(a => a.timeline?.constructor.name))` for the failing page).
- `bindAccelerate` is not exported by the installed motion-dom.

## Maintenance notes

- Any other place that builds an `AccelerateConfig` must also set `bind`. At planning time `grep -rn "AccelerateConfig" src/lib` found only `scroll.svelte.ts` and `transform.svelte.ts` (which spreads). Re-grep after future bumps.
