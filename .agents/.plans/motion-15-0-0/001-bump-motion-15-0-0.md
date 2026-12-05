# Plan 001: Pin Motion 15.0.0 and get typecheck and the engine-level unit tests green

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report; do not improvise. Do not edit the batch `README.md`; the dispatcher maintains it.
>
> **Never use `git stash`** (one stash is shared by every worktree of this repo).
>
> **Port rule**: this lane's Playwright port is **4401**. Prefix every Playwright command with `PW_PORT=4401`. Port 4198 belongs to the maintainer; never use or kill it. Never set `PW_REUSE_SERVER`.
>
> **Drift check (run first)**: `git diff --stat 96b88888..HEAD -- package.json pnpm-lock.yaml src/lib/__tests__/motionExportAllowlist.ts src/lib/utils/jumpStopsAnimation.spec.ts src/lib/utils/effects.ts src/lib/utils/effects.spec.ts src/lib/html/_MotionContainer.transitionOut.spec.ts src/lib/utils/visualElementCore.ts docs/src/routes/docs/custom-effects CONTRIBUTING.md`
> Expected: no output. If any listed path changed, compare the "Current state" excerpts against the live code. On a mismatch, STOP.
>
> **Revision 2026-12-05**: the first run on 15.0.0 found that type error 6 is not a duplicate. It is `src/lib/utils/motionDomProjection.ts:574` (`new HTMLVisualElement(...)` assigned to `ProjectionVisualElement`, declared at `:37` as `VisualElement & {...}`). It is the same `BindValue<HTMLElement>` vs `BindValue<unknown>` mismatch. With the maintainer's agreement, the `ProjectionVisualElement` type declaration is now in scope for a **type-only** fix: type it on `VisualElement<HTMLElement | SVGElement>`, or the narrowest equivalent. No other line of that file may change. The lane already has the pins and lockfile from the first run; keep them.
>
> **Revision 2026-12-05 (2)**: under motion-dom 15, `VisualElement<T>` is invariant in `T`: `bind: BindValue<T>` takes `T` as an input, and `sortNodePosition` refers back to the type. So `VisualElement<HTMLElement | SVGElement>` accepts neither concrete class, and it cascades to 18 errors. Upstream uses `VisualElement<any>` at the same boundary (`packages/motion-dom/src/projection/node/create-projection-node.ts:303` @ v15.0.0, `static create(visualElement: VisualElement<any>, …)`). Do the same here:
> - `createMotionVisualElement`'s return type (and the SVG branch) in `visualElementCore.ts` becomes `VisualElement<any>`.
> - `type ProjectionVisualElement` (`motionDomProjection.ts:~37`) becomes `VisualElement<any> & {...}`.
> - Each `any` gets a one-line comment citing that upstream line and the `BindValue` variance, plus a scoped `eslint-disable-next-line @typescript-eslint/no-explicit-any` if trunk flags it.
>
> This replaces the `VisualElement<HTMLElement | SVGElement>` instruction in Step 5 and the 'no `any`' STOP condition, for these two declarations only. Everything else is unchanged.

## Status

- **Priority**: P1 (every other plan in this batch needs motion-dom 15.0.0)
- **Effort**: M
- **Risk**: LOW for this plan's own edits. The bump itself breaks behaviour that later plans own (see "What this plan deliberately leaves red").
- **Depends on**: none
- **Wave**: 1
- **Category**: migration
- **Planned at**: commit `96b88888` (`origin/main`, v2.14.1, Motion 14.14.0), 2026-12-04; re-stamped at `f7b9ad53` on 2026-12-05 (revision)

## Why this matters

`@humanspeak/svelte-motion` is a Svelte 5 port of Motion. It depends on the `motion` and `motion-dom` npm packages, pinned to one exact, equal version (enforced by `src/lib/__tests__/motionDependencies.spec.ts`). Upstream released Motion **15.0.0** on 2026-12-04. 15.0.0 rewrote motion-dom's rendering core: every animated subject is now a `MotionNode` with per-key write functions, there is one shared animation engine, and several internals we referenced were removed.

This plan lands the pin and fixes everything that is purely mechanical: the export tripwire, three typecheck errors, and two unit specs that use removed or renamed APIs. Behaviour changes are owned by later plans in this batch.

**Do not change `"version"` in `package.json`.** Whether 15.0.0 ships as svelte-motion 3.0.0 (the maintainer adds a `major` label) or as a 2.x minor is the maintainer's call; it needs no edit here either way. **Never add PR labels.**

## Current state

- `package.json`: `"version": "2.14.1"`; runtime pins `"motion": "14.14.0"`, `"motion-dom": "14.14.0"` (exact, no caret). `"packageManager": "pnpm@12.6.0"`. If the global `pnpm` can't switch to 12.6.0 (`@pnpm/exe` verify error), run every pnpm command as `npx -y pnpm@12.6.0 …`.
- `pnpm-workspace.yaml` excludes `motion`, `motion-dom`, `motion-utils`, `framer-motion` from its 48-hour `minimumReleaseAge`, so 15.0.0 installs today. pnpm 12 ignores `--save-exact`: edit `package.json` by hand, then `pnpm install`.
- Upstream source: local clone `~/Github/motion`, tags `v14.14.0` and `v15.0.0`. Read with `git -C ~/Github/motion show v15.0.0:<path>`.

### Measured at planning time (scratch copy with 15.0.0 pinned, nothing else changed)

`pnpm check` → **6 errors**:

1. `src/lib/utils/visualElementCore.ts:854` — `SVGVisualElement` not assignable to `VisualElement<unknown, unknown, {}>` (property `bind`: `BindValue<SVGElement>` vs `BindValue<unknown>`).
2. `src/lib/utils/visualElementCore.ts:866` — same for `HTMLVisualElement`.
3. `src/lib/html/_MotionContainer.transitionOut.spec.ts:365` — "Parameter 'v' implicitly has an 'any' type". Cause: motion-dom 15 `render/store.ts` declares `visualElementStore = nodeStore as WeakMap<any, any>` (it was `WeakMap<any, VisualElement>`), so `getValue('x', 0)` is `any`.
4. `src/lib/utils/effects.spec.ts:48` — "Property 'get' does not exist on type 'MotionNode<Dial>'".
5. `src/lib/utils/jumpStopsAnimation.spec.ts:1` — "Module 'motion-dom' has no exported member 'NativeAnimationExtended'".
6. `src/lib/utils/motionDomProjection.ts:574` — `ProjectionVisualElement | HTMLVisualElement` not assignable to `ProjectionVisualElement` (same `BindValue` mismatch; the type is declared at `:37`). Fix it in Step 5 with a type-only change to that declaration.

`pnpm test:only` → **10 failed / 1811 passed**. This plan fixes 3 of them: the export tripwire (`src/lib/index.spec.ts` "re-exports or deliberately skips every runtime export of motion"), `jumpStopsAnimation.spec.ts`, and `effects.spec.ts` "binds a value to a subject and exposes it through get()".

### Export changes (runtime exports of `motion`, 14.14.0 → 15.0.0)

- **Added (19)**: `adoptElement animateNode batchTransformReads bindAccelerate buildVisualProps colorProperties createDragMeasureNode getAttrRender getElementNode getSVGRender getSVGValueRender getStyleRender getTransformRender isSVGStyle isStyleSubject rgbaTransform sharedRender supportPlayback supportTimelines`. None is tagged `@public`, named in the CHANGELOG, documented in any upstream `.md`, or listed in `framer-motion/src/dom.ts`. They leak through `motion` → `framer-motion/dom` → `export * from "motion-dom"`. **Allowlist all 19; re-export none.**
- **Removed (8)**: `AsyncMotionValueAnimation NativeAnimationExtended handOffElementState originProps renderHTML renderSVG round sampleDelta`. All 8 are currently in `src/lib/__tests__/motionExportAllowlist.ts`; the tripwire fails on stale entries, so delete them.

`src/lib/__tests__/motionExportAllowlist.ts` is grouped by bucket comments; entries are alphabetical inside a group. Existing groups to use:
- `// [b] Renderer and VisualElement internals (props scraping, style/SVG building, variant resolution)` (first group, line ~19; currently holds `renderHTML` and `renderSVG` at ~:39-40) — put `buildVisualProps`, `getSVGRender`, `createDragMeasureNode` here.
- `// [c] Animation engine classes and helpers …` (~:163; holds `AsyncMotionValueAnimation` ~:172, `NativeAnimationExtended` ~:191) — put `adoptElement`, `animateNode`, `bindAccelerate`, `supportPlayback`, `supportTimelines`, `colorProperties` here.
- For the rest (`batchTransformReads getAttrRender getElementNode getSVGValueRender getStyleRender getTransformRender isSVGStyle isStyleSubject rgbaTransform sharedRender`), use the group whose comment best matches (style/attr/SVG effects, value types, keyframe resolvers). Run `grep -n "// \[" src/lib/__tests__/motionExportAllowlist.ts` to list the groups. If no group fits, add one `// [c] Effect write functions and node lookup (MotionNode, Motion 15)` group.
- `handOffElementState` ~:159, `originProps` ~:291, `round`/`sampleDelta` ~:335-336: delete.

### `jumpStopsAnimation.spec.ts`

`src/lib/utils/jumpStopsAnimation.spec.ts:1` imports `NativeAnimationExtended` and constructs it at `:47-54`. The behaviour it guards (upstream #4027: `MotionValue.jump()` while a WAAPI animation runs must stop that animation and end at the jumped value) still holds in 15.0.0. Upstream rewrote its own test of the same behaviour in `packages/motion-dom/src/value/__tests__/motion-value.test.ts` at v15.0.0, `describe("MotionValue.jump")`, using `animateElement` / `styleEffect` instead of the removed class. Read it: `git -C ~/Github/motion show v15.0.0:packages/motion-dom/src/value/__tests__/motion-value.test.ts | grep -n -A60 'describe("MotionValue.jump"'`. Port that shape. Keep our test's name ("ends at the jumped value when stopping a running animation") and keep the JSAnimation case untouched.

### `effects.spec.ts` and the custom-effects docs

- `src/lib/utils/effects.spec.ts:48`: `expect(dialEffect.state(dial)?.get('angle')).toBe(angle)`.
- In 15.0.0, `createEffect(...).state(subject)` returns `MotionNode<Subject> | undefined` (`packages/motion-dom/src/effects/utils/create-effect.ts:74` @v15). `MotionNode` reads a value with `getValue(key)`, not `get`. `MotionValueState` is now only a type alias of `MotionNode` (`effects/MotionValueState.ts`). `MotionNode.set(name, value?, render?)` has **no 4th `computed` argument** any more.
- `src/lib/utils/effects.ts:68` mentions `MotionValueState` in a doc comment.
- `docs/src/routes/docs/custom-effects/+page.svx:62` documents `state.set(key, value, render, computed?)`; `:105` calls the state a `MotionValueState`.

### Typecheck: `visualElementCore.ts`

`createMotionVisualElement` (`src/lib/utils/visualElementCore.ts:~819`) is declared `): VisualElement => {` and returns `new SVGVisualElement(...)` (~:854) or `new HTMLVisualElement(...)` (~:866). Upstream's factory type is `VisualElement<HTMLElement | SVGElement>` (`packages/framer-motion/src/render/types.ts` @v15). Change the return type to `VisualElement<HTMLElement | SVGElement>`. If an error remains on one branch because function-typed members are checked contravariantly, cast **only that branch's expression** (`as unknown as VisualElement<HTMLElement | SVGElement>`) with a one-line comment naming the `BindValue` variance. Then fix any caller errors this reveals (`pnpm check` lists them); if more than 5 files need edits, STOP.

### Stale comments that cite removed 14.x internals (fix in files this plan already touches only)

- `src/lib/utils/visualElementCore.ts:~807` — describes the store as VisualElement-only. Say it is motion-dom's `nodeStore`, which also holds plain `MotionNode`s made by `animate()` and the style/SVG effects.

`_MotionContainer.svelte:1806-1820` and `:3851-3867` also cite `NativeAnimationExtended`; **leave them** — plan 004 owns `_MotionContainer.svelte` and rewrites them.

## Commands you will need

| Purpose | Command | Expected on success |
| --- | --- | --- |
| Install | `pnpm install` | exit 0 |
| Typecheck | `pnpm check` | `0 ERRORS` (warnings are pre-existing) |
| Unit (no coverage) | `pnpm test:only` | see Step 6 for the expected remaining failures |
| One spec | `pnpm vitest run <path>` | pass |
| Lint/format | `trunk fmt <files>` then `trunk check <files>` | no new issues |

## Scope

**In scope**:
- `package.json` (two pins only), `pnpm-lock.yaml`
- `src/lib/__tests__/motionExportAllowlist.ts`
- `src/lib/utils/jumpStopsAnimation.spec.ts`
- `src/lib/utils/effects.spec.ts`, `src/lib/utils/effects.ts` (comment only)
- `src/lib/html/_MotionContainer.transitionOut.spec.ts` (type annotation only)
- `src/lib/utils/visualElementCore.ts` (return type, the one comment)
- any file `pnpm check` flags as a direct consequence of the return-type change (≤ 5 files)
- `src/lib/utils/motionDomProjection.ts`: the `type ProjectionVisualElement` declaration (~:37) only, type-only (revision 2026-12-05)
- `docs/src/routes/docs/custom-effects/+page.svx`
- `CONTRIBUTING.md` (only if it names a Motion pin version: update it to 15.0.0)
- `.changeset/motion-15-0-0.md` (create)

**Out of scope** (later plans own them; do not touch even if a test fails there):
- `src/lib/utils/scroll.svelte.ts` (plan 002), `src/lib/utils/presence.ts` and `motionDomProjection.ts` (plans 003, 007, 009), `_MotionContainer.svelte` and `src/lib/utils/svg.ts` (plan 004), `makeLatestValues` in `visualElementCore.ts` and `optimizedAppear.ts` (plan 005), `PresenceChild.svelte` (plan 006), `src/lib/components/Reorder/**` and drag code (plans 007, 011), `src/lib/features/**` (plan 008).
- `"version"` in `package.json`.

## Git workflow

- Branch: `lane/1500-bump` cut from the batch's wave-0 SHA (see README).
- Conventional commits, e.g. `chore(deps): pin motion and motion-dom 15.0.0`, `test: port the jump-stops-WAAPI test to Motion 15`.
- Do not push or open a PR.

## Steps

### Step 1: Pin 15.0.0 and confirm the red baseline

Edit `package.json`: `"motion": "15.0.0"`, `"motion-dom": "15.0.0"`. Run `pnpm install`.

**Verify**:
- `ls node_modules/.pnpm | grep -E '^(motion|motion-dom|framer-motion)@15'` → three lines, all `@15.0.0`.
- `pnpm check` → `6 ERRORS` at the locations listed in "Current state". If the set differs, STOP.
- `pnpm vitest run src/lib/index.spec.ts` → fails with "motion exports that are neither re-exported nor allowlisted: expected [ Array(19) ]".

If `pnpm install` changes anything in `pnpm-lock.yaml` besides the motion/motion-dom/framer-motion/motion-utils entries, STOP.

### Step 2: Update the export allowlist

Add the 19 names and delete the 8 removed names as described in "Current state". Keep each group alphabetical.

**Verify**: `pnpm vitest run src/lib/index.spec.ts` → all pass.

### Step 3: Port the jump test

Rewrite the WAAPI case in `src/lib/utils/jumpStopsAnimation.spec.ts` on upstream's v15 shape. Import only names motion-dom 15 exports (check with `grep -n "export" node_modules/motion-dom/dist/index.d.ts | grep -w <name>`).

**Verify**: `pnpm vitest run src/lib/utils/jumpStopsAnimation.spec.ts` → all pass, and `grep -c "expect(" src/lib/utils/jumpStopsAnimation.spec.ts` shows the WAAPI case still asserts both (a) the running animation is no longer running after `jump()` and (b) the value ends at the jumped value.

### Step 4: Effects spec and docs

- `effects.spec.ts:48` → `expect(dialEffect.state(dial)?.getValue('angle')).toBe(angle)`.
- `effects.ts:68` comment: say `state()` returns the subject's `MotionNode`.
- `custom-effects/+page.svx`: remove the `computed?` argument from the `state.set` signature; say values are read with `getValue(key)`; call the state a `MotionNode`. Do not document `EffectOptions.sync` / `nodes` (undocumented upstream).

**Verify**: `pnpm vitest run src/lib/utils/effects.spec.ts` → all pass.

### Step 5: Fix the remaining type errors

- `_MotionContainer.transitionOut.spec.ts:365`: annotate `(v: number | string)` (or whatever the callback pushes; keep `values.push(v as number)`).
- `visualElementCore.ts`: return type as described in "Current state".

**Verify**: `pnpm check` → `0 ERRORS`.

### Step 6: Full unit run, record what stays red

**Verify**: `pnpm test:only` → exactly these failures remain, and no others:
- `src/lib/utils/visualElementCore.spec.ts` › "renders bound values onto the ATTRIBUTE channel, and tracks later changes" and "composes path drawing from raw pathLength via buildSVGPath" (plan 004)
- `src/lib/components/Reorder/board.component.spec.ts` › "keeps whileDrag on the moved item", "carries how the item looks into its new group", "lets the item move again in a later gesture once the groups refused it" (plan 007)
- `src/lib/components/Reorder/reorder.component.spec.ts` › "keeps the active pointer session alive when the group axis changes", "rebases an active drag when a keyed reorder moves its layout slot" (plan 007)

Any other failure: STOP and report it with its error.

### Step 7: Changeset, lint

Create `.changeset/motion-15-0-0.md` following the shape of an existing file in `.changeset/` (look at one first; use `'@humanspeak/svelte-motion': patch` — the maintainer's label decides the real bump). Body: "Update to Motion 15.0.0." plus one line per user-visible change this plan makes (none beyond the pin; the custom-effects docs now say `state()` returns a `MotionNode` read with `getValue`). Update `CONTRIBUTING.md` only if it names a Motion version.

**Verify**: `trunk fmt` then `trunk check` on every changed file → no new issues. `git status` lists only in-scope files.

## Test plan

No red-first test of its own: this is a dependency bump whose red state is the existing suite going red (Step 1 records it). The ported jump test (Step 3) keeps the #4027 invariant guarded on the new engine.

## What this plan deliberately leaves red

Unit failures listed in Step 6, and these e2e specs (Chromium, measured on a 15.0.0 scratch copy, 50 failed / 961 passed): every `e2e/reorder/**` and `e2e/lazy-motion/reorder-*.spec.ts` failure, `e2e/drag/transform-page-point.spec.ts` (5), `e2e/drag/mobile-drawer.spec.ts` (4) → plan 007; `e2e/utilities/use-transform-scroll-accelerate.spec.ts` (3), `use-scroll-view-timeline-offsets.spec.ts` (2) → plan 002; `e2e/utilities/use-presence.spec.ts` (3) → plan 003; `e2e/svg/motion-value-attributes.spec.ts:420`, `e2e/svg/nested-svg.spec.ts:39`, `e2e/motion/svg-path-length.test.ts:4` → plan 004. **Do not run the full e2e suite in this lane.**

## Done criteria

- [ ] `grep -E '"motion(-dom)?": "15.0.0"' package.json | wc -l` → 2
- [ ] `pnpm check` → 0 errors
- [ ] `pnpm vitest run src/lib/index.spec.ts src/lib/utils/jumpStopsAnimation.spec.ts src/lib/utils/effects.spec.ts src/lib/__tests__/motionDependencies.spec.ts` → all pass
- [ ] `pnpm test:only` → only the 7 failures listed in Step 6
- [ ] `grep -n "NativeAnimationExtended\|renderSVG\|renderHTML\|originProps\|sampleDelta" src/lib/__tests__/motionExportAllowlist.ts src/lib/utils/jumpStopsAnimation.spec.ts` → no matches
- [ ] `git diff 96b88888 -- package.json | grep '"version"'` → no output
- [ ] Only in-scope files changed (`git status`)

## STOP conditions

- Step 1's error list or the Step 6 failure list differs from this plan.
- `pnpm install` cannot resolve 15.0.0, or changes unrelated lockfile entries.
- The return-type fix needs edits in more than 5 files, or needs `any`.
- Upstream's v15 jump test uses an API that motion-dom 15 does not export.

## Maintenance notes

- `visualElementStore` is now `WeakMap<any, any>`: specs that read from it lose type safety. Prefer a typed local helper over `!` chains when touching such specs.
- The 19 new internals include `buildVisualProps`, `getSVGRender`, `isSVGStyle` and `bindAccelerate`, which plans 002 and 004 import internally. Importing an allowlisted name internally is fine; re-exporting it would require removing it from the allowlist.
