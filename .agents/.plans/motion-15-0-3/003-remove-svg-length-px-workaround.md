# Plan 003: Remove our SVG `px` workaround now that Motion 15.0.3 writes the unit itself

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report; do not improvise. Do not edit the batch `README.md`; the dispatcher maintains it.
>
> **Never use `git stash`** (one stash is shared by every worktree of this repo).
>
> **Port rule**: this lane's Playwright port is **4443**. Prefix every Playwright command with `PW_PORT=4443`. Port 4198 belongs to the maintainer; never use or kill it. Never set `PW_REUSE_SERVER`.
>
> **Requires Motion 15.0.3.** Check first: `grep -n '"motion' package.json` must show `15.0.3` twice and `ls node_modules/.pnpm | grep -E '^motion-dom@'` must show `motion-dom@15.0.3`. If either shows `15.0.2`, the lane was cut before plan 001 was merged: STOP.
>
> **Drift check (run first)**: `git diff --stat 97276f77..HEAD -- src/lib/utils/svg.ts src/lib/utils/svg.spec.ts src/lib/utils/effects.ts src/lib/utils/effects.spec.ts src/lib/utils/animateValue.ts src/lib/utils/animateSVGUnits.spec.ts src/lib/utils/visualElementCore.ts src/lib/utils/visualElementCore.spec.ts`
> Expected: no output (plan 001 touches none of these). If any listed file changed, compare the "Current state" excerpts against the live code. On a mismatch, STOP.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: MED (removes a fix that exists for Firefox; the Firefox e2e run is the gate)
- **Depends on**: 001 (upstream's own fix exists only in motion-dom 15.0.3)
- **Wave**: 2
- **Category**: tech-debt (upstream parity)
- **Planned at**: commit `97276f77`, 2026-12-15

## Why this matters

`@humanspeak/svelte-motion` is a Svelte 5 port of Motion and follows upstream wherever the two differ. Motion 15.0.0-15.0.2 wrote the SVG lengths `cx`, `cy`, `r`, `rx` and `ry` as unitless inline styles (`style.cx = "60"`), which Firefox ignores (upstream issue #4159). We shipped a local fix: `ensureSVGLengthUnits()` adds a `px` unit for those five keys to motion-dom's shared `numberValueTypes` table.

Motion 15.0.3 fixed the bug at the source, differently: it leaves the table alone and adds the unit only where a **style** is written. Our fix does not switch itself off, because upstream never added the keys to the table. So after the bump both fixes run, and ours still changes something upstream does not: an SVG length written as an **attribute** gets a unit too.

Measured at planning time, on Motion 15.0.3 with our workaround in place:

- `svgEffect(circle, { attrCx: motionValue(5) })` writes `cx="5px"`. With the workaround disabled it writes `cx="5"`, which is what upstream writes.
- With the workaround disabled, every existing `px` test still passes (`effects.spec.ts`, `visualElementCore.spec.ts`, `svg.spec.ts`), and `animate(circle, { cx: 60 })` still writes `style.cx = "60px"`. Only one test fails: the one that asserts the table patch itself.

This plan deletes the workaround and the special case it forced on our SSR code.

## Current state

### Upstream's fix (Motion 15.0.3)

`~/Github/motion` at tag `v15.0.3`, `packages/motion-dom/src/effects/style/index.ts`:

```ts
/**
 * SVG lengths that are CSS properties. Written as attributes they stay
 * unitless, but as styles they need a unit: Firefox drops `cx: 10`.
 */
const svgLength = /^(c[xy]|r[xy]?)$/

/**
 * A latest value in its default unit, e.g. `originX: 50` -> `"50%"`.
 */
const styleValue = (node: RenderSource, key: string) =>
    getValueAsType(
        node.latestValues[key],
        numberValueTypes[key] || (svgLength.test(key) ? px : undefined)
    )
```

The attribute writer reads the shared table (`packages/motion-dom/src/effects/attr/index.ts`, `getAttrRender`): `const type = numberValueTypes[key] || numberValueTypes[name]`. That is why our table patch leaks into attributes.

### Our workaround

`src/lib/utils/svg.ts`:

```ts
import {
    buildVisualProps,
    camelCaseAttributes,
    camelToDash,
    getSVGRender,
    isMotionValue,
    isSVGStyle,
    numberValueTypes,
    px,
    transformProps,
    type MotionValue
} from 'motion-dom'
```

`:36-88` (the block to delete):

```ts
/**
 * SVG lengths that are CSS properties, so Motion 15 writes them as inline
 * styles, but that have no unit in motion-dom's `numberValueTypes`.
 */
export const SVG_LENGTH_STYLE_KEYS = ['cx', 'cy', 'r', 'rx', 'ry'] as const

/** … */
const isSVGLengthStyleKey = (key: string): boolean =>
    (SVG_LENGTH_STYLE_KEYS as readonly string[]).includes(key)

/**
 * Gives `cx`, `cy`, `r`, `rx` and `ry` a `px` unit in motion-dom's
 * `numberValueTypes`, the table every SVG writer reads its default unit from.
 *
 * Local fix for an upstream bug (Motion 15.0.0–15.0.2,
 * https://github.com/motiondivision/motion/issues/4159): …
 */
export const ensureSVGLengthUnits = (): void => {
    for (const key of SVG_LENGTH_STYLE_KEYS) numberValueTypes[key] ??= px
}

/** … */
export const withSVGLengthUnits = <T>(writer: T): T => {
    ensureSVGLengthUnits()
    return writer
}
```

`:265-274`, inside `buildSVGFirstRenderProps` (the special case the patch forced):

```ts
    const attrs: Record<string, string> = {}
    for (const [name, value] of Object.entries(visual.attrs)) {
        if (value === null || value === undefined) continue
        const latest = latestValues[name]
        // An attribute takes a unitless length. Write it as upstream does,
        // whether or not `ensureSVGLengthUnits` has run, so the client's
        // first render matches the server's.
        attrs[camelCaseAttributes.has(name) ? name : camelToDash(name)] =
            isSVGLengthStyleKey(name) && typeof latest === 'number' ? String(latest) : String(value)
    }
```

Callers:

- `src/lib/utils/visualElementCore.ts:55` — `import { ensureSVGLengthUnits } from './svg.js'`; `:900-902`:

```ts
    if (isSVG) {
        ensureSVGLengthUnits()
        return new SVGVisualElement(
```

- `src/lib/utils/animateValue.ts:18` — `import { withSVGLengthUnits } from './svg.js'`; `:128` — `export const animate = withSVGLengthUnits(animateCore) as SvelteMotionAnimateWithEffects`; `:177` — `export const createScopedAnimate = withSVGLengthUnits(createScopedAnimateCore) as (`; the JSDoc at `:106-107` says "Loading it gives SVG `cx`, `cy`, `r`, `rx` and `ry` a `px` unit so Firefox applies them ({@link withSVGLengthUnits})."
- `src/lib/utils/effects.ts:14` — the same import; `:176` — `export const svgEffect: ElementEffect = withSVGLengthUnits(svgEffectCore) as ElementEffect`; JSDoc at `:164-166` mentions the unit and `{@link withSVGLengthUnits}`.

None of the four names is exported from `src/lib/index.ts` or used in `docs/`.

### Tests that mention it

- `src/lib/utils/animateSVGUnits.spec.ts` (24 lines) — test `'installs px for cx, cy, r, rx and ry once animate is imported'` asserts `numberValueTypes[key]` is defined for the five keys. This asserts the patch itself and must be replaced. The second test (`"is still motion's animate, with its statics"`) stays.
- `src/lib/utils/svg.spec.ts:8` imports `ensureSVGLengthUnits`; `:311-322` is `'keeps SVG lengths unitless as attributes once their px style unit is installed'`, which calls `ensureSVGLengthUnits()` and then expects `buildSVGFirstRenderProps({ cx: 100, cy: 50, r: 5, rx: 6, ry: 7 }, 'ellipse').attrs` to match `{ cx: '100', cy: '50', r: '5', rx: '6', ry: '7' }`.
- `src/lib/utils/effects.spec.ts:150-173` — `'writes cx, cy, r, rx and ry as px styles, which Firefox applies'`. Keep it unchanged; it must stay green.
- `src/lib/utils/effects.spec.ts:142-148` — `'writes attrX as the x attribute'` expects `'5px'`. Keep it unchanged: `x` has a `px` unit in upstream's own table.
- `src/lib/utils/visualElementCore.spec.ts:1130-1163` — `'writes SVG geometry styles (cx, cy, r, rx, ry) with a px unit'`. Keep it unchanged; it must stay green.
- `e2e/svg/motion-value-attributes.spec.ts` — the browser tests, run in Chromium and Firefox. Do not edit.

How `effects.spec.ts` drives frames (`:112-114`), to copy:

```ts
    const flushFrames = () => {
        processFrame()
    }
```

(`processFrame` is imported from `'motion-dom'`.)

### Conventions

- Arrow functions; Google-style JSDoc on exports.
- Comments cite upstream as `` `path` @ vX.Y.Z `` with the issue number.
- Changesets: `.changeset/<name>.md`, front matter `'@humanspeak/svelte-motion': patch`, one paragraph.

## Commands you will need

| Purpose | Command | Expected on success |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile --config.engine-strict=false` | exit 0 |
| Typecheck | `pnpm check` | `0 ERRORS` |
| One unit file | `pnpm exec vitest run <path>` | all pass |
| All unit tests | `pnpm test:only` | all pass |
| SVG e2e | `PW_PORT=4443 pnpm exec playwright test e2e/svg` | all pass in `chromium` and `firefox` |
| Format, lint | `trunk fmt <files>` then `trunk check <files>` | no new issues |

If the global `pnpm` cannot switch to 12.6.0, use `npx -y pnpm@12.6.0 …`. Firefox must be installed for Playwright (`pnpm exec playwright install firefox` if the run reports it missing). **A Chromium-only run does not satisfy this plan.**

## Scope

**In scope**:

- `src/lib/utils/svg.ts`, `src/lib/utils/svg.spec.ts`
- `src/lib/utils/effects.ts`, `src/lib/utils/effects.spec.ts` (one new test)
- `src/lib/utils/animateValue.ts`, `src/lib/utils/animateSVGUnits.spec.ts`
- `src/lib/utils/visualElementCore.ts` — only the import at `:55` and the call at `:901`
- `.changeset/svg-length-units-upstream.md` (create)

**Out of scope**:

- `src/lib/utils/visualElementCore.spec.ts`, the existing tests in `effects.spec.ts`, and `e2e/svg/**`: they are the gate; do not edit them.
- `.changeset/svg-length-px-firefox.md` — history; leave it.
- `SVG_CSS_STYLE_PROPERTIES` and `isSVGStyleKey` in `svg.ts` — unrelated.
- `src/lib/html/_MotionContainer.svelte`, `package.json`.

## Git workflow

- Branch: `lane/1503-svg-units`, cut from `feat/motion-15.0.3` **after plan 001 is merged**.
- Conventional commits, for example `test(svg): pin unitless SVG length attributes`, then `refactor(svg): drop the local px workaround fixed upstream in Motion 15.0.3`.
- Do not push or open a PR. Never add PR labels.

## Steps

### Step 1: Write the failing test

In `src/lib/utils/effects.spec.ts`, directly after `'writes attrX as the x attribute'`, add:

```ts
    // Motion 15.0.3 gives cx/cy/r/rx/ry a px unit as styles only
    // (`effects/style/index.ts` `styleValue` @ v15.0.3, #4159). As
    // attributes they stay unitless.
    it('writes attrCx as a unitless cx attribute', () => {
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
        const stop = svgEffect(circle, { attrCx: motionValue(5) })
        flushFrames()
        expect(circle.getAttribute('cx')).toBe('5')
        stop()
    })
```

**Verify**: `pnpm exec vitest run src/lib/utils/effects.spec.ts` → the new test **fails** with `expected '5px' to be '5'`. Every other test in the file passes. If the new test passes, the workaround is already gone or the pins are not 15.0.3: STOP.

### Step 2: Replace the test that asserts the patch

In `src/lib/utils/animateSVGUnits.spec.ts`, replace `'installs px for cx, cy, r, rx and ry once animate is imported'` with a test of the behaviour users see:

```ts
    it('writes cx as a px style through animate()', () => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
        svg.appendChild(circle)
        document.body.appendChild(svg)

        animate(circle, { cx: 60 }, { duration: 0 })
        processFrame()
        processFrame()

        expect(circle.style.cx).toBe('60px')
        svg.remove()
    })
```

Import `processFrame` from `'motion-dom'` and drop the `numberValueTypes` import. Rewrite the file's leading comment: `animate()` writes SVG values through motion-dom's own effects, and Motion 15.0.3 gives these five keys a `px` unit as styles (#4159); this file checks we get that through our re-typed `animate`. Keep the second test unchanged.

**Verify**: `pnpm exec vitest run src/lib/utils/animateSVGUnits.spec.ts` → both tests pass (the new one passes with the workaround still in place; it is a guard for Step 3).

### Step 3: Delete the workaround

1. `src/lib/utils/svg.ts`: delete `SVG_LENGTH_STYLE_KEYS`, `isSVGLengthStyleKey`, `ensureSVGLengthUnits` and `withSVGLengthUnits` with their JSDoc (`:36-88`). In `buildSVGFirstRenderProps`, replace the special case with the plain form and drop the three-line comment and the now-unused `latest` variable:

```ts
        attrs[camelCaseAttributes.has(name) ? name : camelToDash(name)] = String(value)
```

   Remove `numberValueTypes` and `px` from the `motion-dom` import if nothing else in the file uses them (`grep -n "numberValueTypes\|\bpx\b" src/lib/utils/svg.ts`).
2. `src/lib/utils/visualElementCore.ts`: delete the import at `:55` and the `ensureSVGLengthUnits()` call at `:901`. Keep the braces of `if (isSVG) { … }`.
3. `src/lib/utils/animateValue.ts`: delete the import; `export const animate = animateCore as SvelteMotionAnimateWithEffects`; `export const createScopedAnimate = createScopedAnimateCore as (…) => SvelteMotionAnimate`. In the JSDoc at `:106-107`, delete the sentence about loading giving the keys a `px` unit.
4. `src/lib/utils/effects.ts`: delete the import; `export const svgEffect: ElementEffect = svgEffectCore as ElementEffect`. In the JSDoc at `:164-166`, delete the sentence about loading and the `{@link withSVGLengthUnits}`.
5. `src/lib/utils/svg.spec.ts`: remove `ensureSVGLengthUnits` from the import at `:8`. In the test at `:311-322`, delete the `ensureSVGLengthUnits()` call and its four-line comment, and rename the test to `'writes SVG lengths as unitless attributes, as upstream'`. Keep its `expect`.

**Verify**:
- `grep -rn "ensureSVGLengthUnits\|withSVGLengthUnits\|SVG_LENGTH_STYLE_KEYS\|isSVGLengthStyleKey" src docs/src e2e tests` → no output.
- `pnpm exec vitest run src/lib/utils/effects.spec.ts src/lib/utils/animateSVGUnits.spec.ts src/lib/utils/svg.spec.ts src/lib/utils/visualElementCore.spec.ts` → all pass, including Step 1's test and the two existing `px` style tests (`'writes cx, cy, r, rx and ry as px styles, which Firefox applies'` and `'writes SVG geometry styles (cx, cy, r, rx, ry) with a px unit'`).

If either existing `px` style test fails, upstream's fix does not cover that path on this install: restore the workaround (`git checkout -- src/lib`) and STOP.

### Step 4: Firefox gate

`PW_PORT=4443 pnpm exec playwright test e2e/svg` → all pass in `chromium` **and** `firefox`.

The tests that matter are in `e2e/svg/motion-value-attributes.spec.ts` (`'updates cx through the SVGVisualElement when the MotionValue changes'` and the ones around it). They read the resolved CSS `cx` after a motion value changes, which is exactly what Firefox dropped before.

If a `cx`, `cy`, `r`, `rx` or `ry` test fails in Firefox, re-run that test alone once. If it fails again, restore the workaround (`git checkout -- src/lib`, keep nothing) and STOP with the test name and the received value.

### Step 5: Changeset and full gate

Create `.changeset/svg-length-units-upstream.md` (patch): one paragraph — SVG `cx`, `cy`, `r`, `rx` and `ry` get their `px` unit from Motion 15.0.3 itself now; our own fix is removed. One visible change: a length written as an attribute through an `attr*` key (for example `attrCx`) is unitless again, as in Motion.

Then:

1. `pnpm check` → `0 ERRORS`
2. `pnpm test:only` → all pass
3. `PW_PORT=4443 pnpm exec playwright test e2e/svg e2e/vanilla-values e2e/effects` → all pass in both browsers
4. `git diff --name-only 97276f77..HEAD -- src .changeset | xargs trunk fmt`, then the same list through `xargs trunk check` → no new issues
5. `git diff --check` → no output

## Test plan

- **Red first**: Step 1's `'writes attrCx as a unitless cx attribute'` fails on the current code with `expected '5px' to be '5'` (verified at planning time on Motion 15.0.3) and passes after Step 3.
- **Guards that must stay green throughout**: the two existing `px` style unit tests, the new `animate()` test from Step 2, and the SVG e2e in Firefox. They prove the removal loses nothing.
- Replaced: the one test that asserted the table patch.

## Done criteria

- [ ] `grep -rn "ensureSVGLengthUnits\|withSVGLengthUnits\|SVG_LENGTH_STYLE_KEYS\|isSVGLengthStyleKey" src docs/src e2e tests` → no output
- [ ] `pnpm check` reports `0 ERRORS`; `pnpm test:only` exits 0
- [ ] `PW_PORT=4443 pnpm exec playwright test e2e/svg` exits 0 with both `chromium` and `firefox` projects run (the report names both)
- [ ] `git diff --stat 97276f77..HEAD -- src/lib/utils/visualElementCore.spec.ts e2e/svg` → no output
- [ ] `.changeset/svg-length-units-upstream.md` exists
- [ ] Only in-scope files are modified

## STOP conditions

- The install is not Motion 15.0.3.
- Step 1's test passes before the removal.
- An existing `px` style unit test, or a Firefox SVG e2e test, fails after the removal (restore first, then report).
- Something outside the four source files imports one of the deleted names (`pnpm check` will name it). Do not add a re-export to keep it compiling.
- Firefox cannot be run in this environment. Report that; do not finish on a Chromium-only run.

## Maintenance notes

- If Firefox regresses on a later Motion bump, the fix belongs upstream (`effects/style/index.ts` `styleValue`), not back in our table patch. The two unit tests and the Firefox e2e will show it.
- Reviewers: check that `animate`, `createScopedAnimate` and `svgEffect` are still identical to motion's functions (`animateSVGUnits.spec.ts` asserts `animate === animateCore`).
- Sign-off: `/tests/svg/motion-value-attributes` in Firefox, against the same page's behaviour on main.
