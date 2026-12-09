# Plan 004: Match Motion 15's SVG write channel (styles, not attributes) and its `pathSpacing` default

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If a "STOP condition" occurs, stop and report. Do not edit the batch `README.md`.
>
> **Never use `git stash`.** **Port**: `PW_PORT=4404`. Never use or kill port 4198. Never set `PW_REUSE_SERVER`.
>
> **Drift check (run first)**: `git diff --stat 782a94da..HEAD -- src/lib/html/_MotionContainer.svelte src/lib/utils/svg.ts src/lib/utils/svg.spec.ts src/lib/utils/visualElementCore.spec.ts e2e/svg e2e/motion/svg-path-length.test.ts src/routes/tests/svg docs/src/routes/docs/svg-animation docs/src/routes/docs/vanilla-values`
> Expected: no output. On a change, compare the excerpts below; on a mismatch, STOP.
>
> **Revision 2026-12-05**: drift baseline moved to `782a94da` (plan 001 merged: Motion 15.0.0 pinned; type-only `VisualElement<any>` change at `motionDomProjection.ts:~37` and `createMotionVisualElement`'s return type, so `motionDomProjection.ts` line numbers shift by +2). The plan-001 tree now has 0 typecheck errors and 7 known unit failures (2 SVG for plan 004, 5 Reorder for plan 007).

## Status

- **Priority**: P1 (user-visible behaviour change; inline styles can be erased)
- **Effort**: M–L
- **Risk**: MED (touches the motion element's style slot and SSR output)
- **Depends on**: 001
- **Wave**: 2
- **Category**: migration
- **Planned at**: commit `96b88888`, 2026-12-04; re-baselined at `782a94da` on 2026-12-05

## Why this matters

Motion 15.0.0 CHANGELOG: "SVG values like `cx`, `r`, and `strokeWidth` etc are written as styles instead of attributes, wherever possible. Up to 20% faster." and "Default `pathSpacing` calculation now matches `svgEffect` behaviour for creating infinitely looping line animations."

Our motion element (`_MotionContainer.svelte`) renders a Svelte-managed `style` attribute, and for SVG elements it deliberately **drops** non-transform values from that slot because, in 14.x, motion-dom wrote them as attributes. In 15.0.0 motion-dom writes `cx`, `fill`, `stroke-width` etc. as inline **styles**. Svelte sets the style attribute with `dom.style.cssText = …` (`node_modules/svelte/src/internal/client/dom/elements/style.js:41`), replacing the whole inline style. So any Svelte style rewrite (a `style` prop change, the pathLength mount hold dropping, wait-mode `display` toggles, hydration) erases values motion-dom wrote, and a MotionNode only re-renders a key when its value changes — a settled or static value stays erased.

Our first-render/SSR helpers also copy 14.x's dash maths, so SVG paths jump at hydration and `initial={{ pathOffset: 0.2 }}` alone hides the whole path (that last one is a pre-existing bug).

Standing rule for this repo: where we diverge from upstream, adopt upstream.

## Current state

### The rule in Motion 15 (read these first)

`packages/motion-dom/src/effects/svg/index.ts` @v15, `getSVGValueRender` (~:30-97). In order:
- `path*` keys (not transforms): **attributes**. `pathLength` writes `pathLength="1"` plus `stroke-dasharray`; `pathOffset` writes `stroke-dashoffset`. Gap default: `pathSpacing ?? 1 - pathLength` (~:42-59). `stroke-dashoffset` is written **only** when `pathOffset` has a value.
- `attr*` keys: **attributes** via `getAttrRender`, prefix stripped, default unit applied (`attrX: 6` → `x="6px"`) (~:62). This applies on `<svg>` too.
- `d`: attribute (~:66).
- `isSVGStyle(key)` (`transformProps.has(key) || key.startsWith("origin") || isCSSVar(key)`, ~:23) or `key in element.style` (except `offset` on `<stop>`, ~:89-95): **style**.
- everything else (no CSS property: `x1`, `x2`, `stdDeviation`, `viewBox`, `scale`…): attribute.

First render / SSR: `packages/framer-motion/src/render/svg/use-props.ts` @v15 calls `buildVisualProps(getSVGRender, visualState, props, Component)`. `packages/motion-dom/src/render/svg/utils/get-render.ts:15-23` @v15: on `<svg>` every key except `viewBox` → style; on other tags, CSS style properties (`transform`, `opacity`, `clipPath`, `filter`, `offset*`) → style, everything else through the value rule, which with no element means **attributes** except transforms/origins/CSS vars. Transforms on non-`<svg>` tags add `transform-origin: 50% 50%; transform-box: fill-box`. Upstream golden output (`packages/framer-motion/src/motion/__tests__/ssr.test.tsx:~245` @v15): `<circle cx="100" stroke-width="10" pathLength="1" stroke-dasharray="0.5 0.5" style="…transform-origin:50% 50%;transform-box:fill-box">`. Upstream's updated Cypress SVG expectations: `git -C ~/Github/motion show c4484c52d`.

`buildVisualProps`, `getSVGRender`, `isSVGStyle` are motion-dom 15 runtime exports (allowlisted by plan 001; import them internally, don't re-export).

### Our code

- `src/lib/html/_MotionContainer.svelte:~1825-1850` (`readAnimationStateStyleSlot`):
  ```ts
  // An SVG element other than `<svg>` itself renders every non-transform
  // animated value on the ATTRIBUTE channel: `buildSVGAttrs` moves
  // `state.style` wholesale into `state.attrs` and `renderSVG` writes them
  // with `setAttribute`. ...
  if (svgAttrSplit && String(tag).toLowerCase() !== 'svg') {
      for (const key of Object.keys(values)) {
          if (
              !transformProps.has(key) &&
              !SVG_CSS_STYLE_PROPERTIES.has(key) &&
              !key.startsWith('origin')
          ) {
              delete values[key]
          }
      }
      return isNotEmpty(values) ? values : undefined
  }
  ```
  `values` is filled just above from `visualElement.values.forEach((value, key) => { values[key] = value.get() })`. User MotionValues are Svelte-reactive (`augmentMotionValue`), so reading them here subscribes this derived to every frame — any keys you newly keep must be read inside `untrack` (from `svelte`) so the slot isn't rewritten each frame.
- `src/lib/html/_MotionContainer.svelte:~1873-1892`: server style from `mergeInlineStyles(makeLatestValues(...))` — puts every SVG latest value into inline style (upstream: attributes for `cx`/`fill`).
- `src/lib/html/_MotionContainer.svelte:~1900-1966` (`derivedAttrs`): first-paint/SSR SVG attrs via `computeNormalizedSVGInitialAttrs`.
- `src/lib/utils/svg.ts`:
  - `:~107-121` `toSVGDOMAttrName`
  - `:~141-178` `computeSSRSVGAttrValues` / `computeSSRSVGStyleValues`
  - `:~360-388` `computeNormalizedSVGInitialAttrs`: gap defaults to `1`, `pathLength` defaults to `0`, always writes `stroke-dashoffset` (`:~374-375,386`).
- Stale comments citing `buildSVGAttrs` / `renderSVG` / `buildSVGPath` / `NativeAnimationExtended`: `_MotionContainer.svelte:609-612, 1294-1298, 1724-1727, 1806-1820, 3851-3867, 4015-4021, 4117-4125`; `svg.ts:66-69, 107-114, 130-133, 349-356`.

### Red tests on a 15.0.0 scratch copy

Unit (`src/lib/utils/visualElementCore.spec.ts`, "SVG motion-value attribute routing", ~:950-1050):
- "renders bound values onto the ATTRIBUTE channel, and tracks later changes" (~:1021,1026) — expected `'40'`, got `null` (now `style.cx`).
- "composes path drawing from raw pathLength via buildSVGPath" (~:1043-1044) — expected `'0.25 1'`, got `'0.25 0.75'`; no `stroke-dashoffset` any more.

e2e (Chromium):
- `e2e/svg/motion-value-attributes.spec.ts:420` "does not re-render the attribute spread when a bound value changes" — counts `cx` **attribute** mutations (≥3); now 0 (style writes). Fix: count `style` mutations / computed style; keep the "fewer than twice the bumps" bound.
- `e2e/svg/nested-svg.spec.ts:39` "a bound attrX on the root svg tag is a documented no-op (#456)" — v15 writes `x="20px"` on `<svg>` too. Upstream removed the limitation: flip the pin to assert `x` follows the value. Update `src/routes/tests/svg/nested-svg/+page.svelte:~9-12` comment.
- `e2e/motion/svg-path-length.test.ts:4` — asserts gap > 0.95 mid-animation/end (`:108,124`); v15 gives `x 1-x`, ending `1 0`. Update to upstream's rule; fix comments at `:27,100`.

Still passing and must stay passing: `motion-value-attributes.spec.ts:172` (server `cx` attribute), `:589-603`, `:109`, `:238-262`, `:305-390`, `:522-534`, computed-style checks `:185-229`, `:572-576`; `e2e/utilities/use-scroll-horizontal-target.spec.ts:82`; `e2e/lazy-motion/featureless-m-props.spec.ts`; `e2e/motion/transition-mixer.spec.ts:69-71`.

### Docs

`docs/src/routes/docs/svg-animation/+page.svx`: `:25`, `:86-106` ("One DOM channel"; says `getAttribute('cx')` is live and that the stylesheet beats it — now reversed), `:143-182` (attrX section; `:174` callout "inert on `<motion.svg>`" is now wrong), `:186-200` ("Drawing paths": add the `1 - pathLength` default and offset-only-with-`pathOffset`). `+page.ts:6` description says "presentation attributes". `docs/src/routes/docs/vanilla-values/+page.svx:105` "SVG attributes". Docs use `#lib/….js` imports and the **built** package: after a library change run `pnpm build` and `rm -rf docs/node_modules/.vite` before checking docs.

## Commands you will need

| Purpose | Command | Expected |
| --- | --- | --- |
| Unit | `pnpm vitest run src/lib/utils/svg.spec.ts src/lib/utils/visualElementCore.spec.ts src/lib/html` | pass |
| Typecheck | `pnpm check` | 0 errors |
| e2e SVG | `PW_PORT=4404 pnpm exec playwright test --project=chromium e2e/svg e2e/motion/svg-path-length.test.ts e2e/lazy-motion/featureless-m-props.spec.ts e2e/motion/transition-mixer.spec.ts e2e/utilities/use-scroll-horizontal-target.spec.ts` | pass |
| e2e firefox SVG | same with `--project=firefox` | pass |
| Docs | `pnpm build && rm -rf docs/node_modules/.vite && pnpm --dir docs check` | 0 errors |
| Lint | `trunk fmt` / `trunk check` changed files | clean |

## Scope

**In scope**: `src/lib/html/_MotionContainer.svelte` (style slot, SVG SSR/first-render hunks, the listed stale comments), `src/lib/utils/svg.ts` + `svg.spec.ts`, `src/lib/utils/visualElementCore.spec.ts` (SVG routing block only), the three e2e specs above, `src/routes/tests/svg/nested-svg/+page.svelte` (comment), the two docs pages + `svg-animation/+page.ts`, `.changeset/svg-style-channel.md`.

**Out of scope**: `src/lib/utils/visualElementCore.ts` (plans 001, 005), `optimizedAppear.ts` (plan 005), presence/projection files, HTML (non-SVG) style building, the e2e specs listed as "still passing".

## Steps

### Step 1: Red test for the erased style

Add an e2e test to `e2e/svg/motion-value-attributes.spec.ts` (use the existing page `src/routes/tests/svg/motion-value-attributes`; if it lacks a control that changes an unrelated `style` prop on a bound circle, add one button + `data-testid` to that page, in scope): bind `cx` to a MotionValue, set it to 60, then trigger an unrelated `style` prop change; assert `getComputedStyle(circle).cx` is still `60px`. **Expected red** on the plan-001 tree: `cx` falls back to the server seed / attribute value.

Confirm the three known reds (unit ×2, e2e ×3) too.

**Verify**: the new test FAILS as described.

### Step 2: Keep style-routed SVG keys in the style slot

In `readAnimationStateStyleSlot`, for non-`<svg>` SVG tags keep every key upstream writes as a style: `isSVGStyle(key) || (key in element.style && !(key === 'offset' && tag === 'stop'))`, minus `path*`, `attr*`, `d`. Use the mounted element (`visualElement.current`) for the `in element.style` test; on the server (no element) keep the current attribute behaviour. Read any newly kept MotionValue inside `untrack`. Rewrite the comment block to describe Motion 15's rule (cite `effects/svg/index.ts` @ v15.0.0).

**Verify**: Step 1 test passes; `e2e/svg` passes except the three known reds.

### Step 3: First render and SSR through `buildVisualProps(getSVGRender, …)`

Replace `computeNormalizedSVGInitialAttrs`, `computeSSRSVGAttrValues`, `computeSSRSVGStyleValues` and `toSVGDOMAttrName` with one helper in `svg.ts` that calls `buildVisualProps(getSVGRender, latestValues, { transformTemplate, style }, tagName)` and adapts the result for Svelte: dash-case React-cased keys (`strokeDasharray` → `stroke-dasharray`, via motion-dom's `camelCaseAttributes` set or a small map), serialize the `style` object into the inline style string we already build. Wire it into the `_MotionContainer.svelte` SSR (`~1873-1892`) and `derivedAttrs` (`~1900-1966`) hunks.

Read `build-props.ts` and `get-render.ts` @v15 first; if `buildVisualProps`'s signature differs from the above, adapt and note it. Port upstream's SVG SSR cases from `ssr.test.tsx` @v15 into `svg.spec.ts` (expected strings verbatim, adjusted only for attribute-name casing Svelte emits).

**Verify**: `svg.spec.ts` passes with upstream's expectations; `grep -n "computeNormalizedSVGInitialAttrs\|computeSSRSVG\|toSVGDOMAttrName" src/lib` → no matches.

### Step 4: Update the tests that pin 14.x behaviour

Update the two unit tests and three e2e tests exactly as described in "Current state" (rename the unit test so it no longer says "ATTRIBUTE channel"). Fix the stale comments listed.

**Verify**: the unit and e2e commands in "Commands" pass, in both Chromium and Firefox.

### Step 5: Docs

Rewrite the docs sections listed under "Docs": values with a CSS property are inline styles (read them with `getComputedStyle`, inline style beats author CSS); attributes only for path dashes, `attr*`, `d` and properties with no CSS equivalent; `pathSpacing` defaults to `1 - pathLength` so dashes loop seamlessly; `stroke-dashoffset` only with `pathOffset`; remove the #456 callout.

**Verify**: docs command in "Commands" → 0 errors.

### Step 6: Gate

`pnpm check` 0 errors; trunk clean; changeset (patch, user-visible): "Under Motion 15, SVG values with a CSS property (`cx`, `r`, `fill`, `strokeWidth`…) are written as inline styles, `attrX`/`attrY` work on `<motion.svg>`, and `pathLength` dashes use the new `1 - pathLength` spacing."

## Test plan

Red-first: Step 1 e2e (erased style) plus the five known reds. New: upstream's SVG SSR cases in `svg.spec.ts`. Pattern: existing tests in `e2e/svg/motion-value-attributes.spec.ts`.

## Done criteria

- [ ] All commands in "Commands" pass (Chromium and Firefox for e2e)
- [ ] The Step 1 test exists and passes
- [ ] `grep -rn "renderSVG\|buildSVGAttrs\|NativeAnimationExtended" src/lib/html/_MotionContainer.svelte src/lib/utils/svg.ts` → no matches
- [ ] `grep -n "inert on" docs/src/routes/docs/svg-animation/+page.svx` → no match
- [ ] Only in-scope files changed

## STOP conditions

- Keeping style keys in the slot makes any `e2e/svg` or `e2e/motion` spec fail that passed on the plan-001 baseline (likely a second writer per frame: check `untrack`).
- `buildVisualProps` can't produce our SSR output without changing non-SVG (HTML) output.
- Server HTML for an existing route changes in a way not explained by upstream's rule (diff `curl` output of `/tests/svg/motion-value-attributes` before/after).

## Maintenance notes

- `SVG_CSS_STYLE_PROPERTIES` mirrors upstream's unexported list; drop it if nothing uses it after Step 3.
- Issue #456 (attrX on `<motion.svg>`) is fixed by upstream; the maintainer can close it when this ships.
- Plan 005 (wave 3) edits `makeLatestValues` callers in `_MotionContainer.svelte` after this plan merges.
