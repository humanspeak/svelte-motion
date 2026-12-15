# Plan 007: Browser tests pin Motion 15.0.3's two layout fixes (fixed-body scroll lock, shared-layout exit)

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report; do not improvise. Do not edit the batch `README.md`; the dispatcher maintains it.
>
> **Never use `git stash`** (one stash is shared by every worktree of this repo).
>
> **Port rule**: this lane's Playwright port is **4447**. Prefix every Playwright command with `PW_PORT=4447`. Port 4198 belongs to the maintainer; never use or kill it. Never set `PW_REUSE_SERVER`.
>
> **Lane base (unusual, read this)**: this lane is cut from the batch's **wave-0 commit**, which still pins Motion **15.0.2**. Steps 1-2 write the pages and tests there and record what they do on the old version. Step 3 merges `feat/motion-15.0.3` (which by then contains plan 001's bump) and they must pass. Confirm the starting point first: `grep -n '"motion' package.json` must show `15.0.2` twice. If it shows `15.0.3`, STOP.
>
> **Drift check (run first)**: `git diff --stat 97276f77..HEAD -- src/routes/tests/layout src/routes/tests/layout-id e2e/layout e2e/layout-id src/routes/+page.svelte`
> Expected: no output.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW (tests and test pages only; no library code)
- **Depends on**: 001 (Step 3 needs `feat/motion-15.0.3` to contain the 15.0.3 pins)
- **Wave**: 2
- **Category**: tests
- **Planned at**: commit `97276f77`, 2026-12-15

## Why this matters

`@humanspeak/svelte-motion` is a Svelte 5 port of Motion. Its layout animations run on motion-dom's projection tree (`HTMLProjectionNode`, whose root is `DocumentProjectionNode`), so projection fixes reach us through the dependency bump. Motion 15.0.3 fixed two projection bugs. This plan ports upstream's dev page and browser test for each, so that our wiring is proven to get the fix and a later change cannot lose it.

1. **Layout coordinates survive a fixed-body scroll lock** (upstream #4158, commit `4eca2e4ee`). Modal libraries lock page scroll by setting `body { position: fixed; top: -<scrollY>px }`. That moves the scroll offset from the document to the body, so `window.scrollY` reads 0. Before the fix, a `layout` element measured across a lock or unlock appeared to have moved by the whole scroll offset, and animated.
2. **Counting layers no longer throws during a shared-layout exit** (upstream #4171, commits `1b5c3760b`, `e0f0050fd`). A shared element that closed mid-animation could keep a target after a measure cleared its delta; `countLayer` then read a missing `projectionDelta`.

## Current state

### What changed upstream (`~/Github/motion`, tag `v15.0.3`)

`packages/motion-dom/src/projection/node/DocumentProjectionNode.ts`:

```ts
        measureScroll: () => {
            const scroll = measureDocumentScroll()
            const { body } = document
            const style = body && getComputedStyle(body)

            /**
             * Locking scroll with a fixed body and top: -scrollY moves
             * the scroll offset from the document to the body. Keep
             * measuring in page coordinates across lock and unlock.
             */
            if (style?.position === "fixed") {
                const { left, top } = body.getBoundingClientRect()
                // Ignore positive offsets, e.g. padding on the html element.
                scroll.x ||= Math.max(0, parseFloat(style.marginLeft) - left)
                scroll.y ||= Math.max(0, parseFloat(style.marginTop) - top)
            }

            return scroll
        },
```

`packages/motion-dom/src/projection/node/create-projection-node.ts`, `countLayer`: the first condition now also requires `projectionDelta` (`(node.relativeTarget || node.targetDelta) && node.layout && projectionDelta`), otherwise `node.hasLayer = undefined`.

### Upstream's pages and tests (port these)

**Scroll lock** — `dev/react/src/tests/layout-body-scroll-lock.tsx` @ v15.0.3:

```tsx
export const App = () => {
    const [locked, setLocked] = useState(false)
    const [moved, setMoved] = useState(false)

    useLayoutEffect(() => {
        if (!locked) return
        const { scrollY } = window
        Object.assign(document.body.style, {
            position: "fixed",
            top: `-${scrollY}px`,
            width: "100%",
        })
        return () => {
            Object.assign(document.body.style, { position: "", top: "", width: "" })
            window.scrollTo(0, scrollY)
        }
    }, [locked])

    return (
        <>
            <style>{`html { padding-left: 30px } body { margin: 10px }`}</style>
            <div style={{ height: moved ? 1100 : 1000 }} />
            <motion.div layout id="card" style={{ width: 100, height: 80 }}
                transition={{ duration: 1, ease: "linear" }} />
            <div style={{ height: 1500 }} />
            <div style={{ position: "fixed", top: 8 }}>
                <button id="toggle" onClick={() => setLocked(!locked)}>{locked ? "Unlock" : "Lock"}</button>
                <button id="move" onClick={() => setMoved(true)}>Move</button>
            </div>
        </>
    )
}
```

Its test, `packages/framer-motion/cypress/integration/layout-body-scroll-lock.ts`: scroll to 700; record the card's `getBoundingClientRect()` `top` and `left`; click Lock → `window.scrollY` is 0 and, two frames later, the card's `top` and `left` are within 1px of the recorded values; click Unlock → `scrollY` is 700 and the card is again within 1px; click Move, wait 200 ms → the card's `top` is between `top + 1` and `top + 99` (it is mid-way through a real 100px, 1-second linear layout animation).

**Shared exit** — `dev/react/src/tests/layout-shared-exit-rerender.tsx` @ v15.0.3:

```tsx
/**
 * A shared element closes while its layout animation runs, and the app
 * re-renders while it animates back. The card has a CSS transition, so
 * its didUpdate sees no layout change and finishes the animation.
 */
export const App = () => {
    const [open, setOpen] = useState(false)
    const [renders, setRenders] = useState(0)

    const run = () => {
        setOpen(true)
        setTimeout(() => setOpen(false), 150)
        setTimeout(() => setRenders((n) => n + 1), 250)
    }

    return (
        <main>
            <p id="renders">{renders}</p>
            <motion.div id="card" layoutId="card" onClick={run}
                style={{ width: 240, padding: 16, background: "#333", color: "#fff", transition: "transform 150ms" }}>
                Card
            </motion.div>
            <AnimatePresence>
                {open && (
                    <motion.div layoutId="card"
                        style={{ position: "fixed", top: 80, left: 32, right: 32, height: 400, background: "#555", color: "#fff" }}>
                        Panel
                    </motion.div>
                )}
            </AnimatePresence>
        </main>
    )
}
```

Its test, `cypress/integration/layout-shared-exit-rerender.ts`: collect uncaught exceptions; visit; wait 200 ms; click the card; wait 1500 ms; `#renders` reads `1`; no exception was thrown.

### Our code and conventions

- `motion.div layout` and `layoutId` are implemented in `src/lib/html/_MotionContainer.svelte` on top of `src/lib/utils/motionDomProjection.ts`. Read neither in full; this plan changes no library code.
- **A React re-render is not a Svelte update.** In React, `setLocked` re-renders `App`, so the `layout` card snapshots before the commit and measures after it. In Svelte a `motion.div` does not update when unrelated page state changes. Give the element a `layoutDependency` that changes with the state, so it snapshots and measures on that change: for the lock page `layoutDependency={`${locked}-${moved}`}`, for the shared-exit card `layoutDependency={renders}`. (`_MotionContainer.svelte:2631-2660` gates measurement on `layoutDependency`.)
- Our container snapshots in a pre-update effect and its measurement runs in a microtask after the DOM update (`_MotionContainer.svelte:2740-2745`: `didUpdate()` → `microtask.read(scheduleUpdate)`). A page-level `$effect` that depends on `locked` therefore runs between the two, which is where React's `useLayoutEffect` runs upstream.
- An `AnimatePresence` + `layoutId` page in Svelte: `src/routes/tests/layout-id/presence-crossfade/+page.svelte` (see its header comment for the key/clone syntax: a `motion.div` inside `AnimatePresence` needs a `key` prop, and conditional children use `{#if}`).
- An e2e that fails on page errors: `e2e/layout/measure-state.spec.ts:10-17`:

```ts
const collectErrors = (page: Page) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
    })
    return errors
}
```

- Human-reviewed pages have a tester panel hidden under `@isPlaywright=true`: shared component `src/routes/tests/layout/_parity/TesterPanel.svelte`, used in `src/routes/tests/reorder/keyboard-grid/+page.svelte:14-154`.
- The root layout (`src/routes/+layout.svelte`) wraps every page in `<div class="container"><main id="sandbox">`.
- Test-page links: `src/routes/+page.svelte`, one `<li>` per page (`/tests/layout/measure-state` is at `:289`, the `/tests/layout-id/…` links start near `:1306`).

## Commands you will need

| Purpose | Command | Expected on success |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile --config.engine-strict=false` | exit 0 |
| Typecheck | `pnpm check` | `0 ERRORS` |
| One e2e file, one browser | `PW_PORT=4447 pnpm exec playwright test <path> --project=chromium` | see each step |
| Layout e2e | `PW_PORT=4447 pnpm exec playwright test e2e/layout e2e/layout-id e2e/projection` | all pass |
| Format, lint | `trunk fmt <files>` then `trunk check <files>` | no new issues |

If the global `pnpm` cannot switch to 12.6.0, use `npx -y pnpm@12.6.0 …`.

## Scope

**In scope**:

- `src/routes/tests/layout/body-scroll-lock/+page.svelte` (create)
- `src/routes/tests/layout-id/exit-rerender/+page.svelte` (create)
- `e2e/layout/body-scroll-lock.spec.ts` (create)
- `e2e/layout-id/exit-rerender.spec.ts` (create)
- `src/routes/+page.svelte` — two links, next to the neighbouring `/tests/layout/…` and `/tests/layout-id/…` links

**Out of scope**:

- All of `src/lib/**`. If a test shows a library bug on 15.0.3, STOP.
- Existing layout pages and specs. Read them; do not edit them.
- `package.json`, `pnpm-lock.yaml` (they change only through the merge in Step 3).

## Git workflow

- Branch: `lane/1503-layout-pins`, cut from the batch's **wave-0 commit**.
- Conventional commits, for example `test(layout): pin Motion 15.0.3's fixed-body scroll lock fix`.
- Step 3 uses `git merge --no-edit feat/motion-15.0.3`. Do not rebase.
- Do not push or open a PR. Never add PR labels.

## Steps

### Step 1: Scroll-lock page and test (on 15.0.2)

Create `src/routes/tests/layout/body-scroll-lock/+page.svelte`, porting the upstream page above:

- `locked` and `moved` in `$state`.
- A `$effect` that reads `locked`: when it is `true`, record `window.scrollY`, set `document.body.style` `position: fixed`, `top: -<scrollY>px`, `width: 100%`, and return a cleanup that clears the three properties and calls `window.scrollTo(0, scrollY)`.
- Upstream's global styles through `<svelte:head><style>html { padding-left: 30px } body { margin: 10px }</style></svelte:head>`.
- A spacer `div` of height `moved ? 1100 : 1000` px, then `<motion.div layout layoutDependency={`${locked}-${moved}`} data-testid="card" style="width: 100px; height: 80px; background: #7c3aed" transition={{ duration: 1, ease: 'linear' }} />`, then a 1500px spacer.
- A `position: fixed; top: 8px` bar with `data-testid="toggle"` (text `Lock` / `Unlock`) and `data-testid="move"` (text `Move`).
- A `TesterPanel` (hidden under `@isPlaywright=true`): what it checks; steps "Scroll down until the purple card is in view. Click Lock, then Unlock. Then click Move."; expected "Lock and Unlock: the card does not move at all. Move: the card glides down 100px over one second."; a live readout of the card's viewport `top` and a verdict `STEADY` or `JUMPED` computed from the largest frame-to-frame change seen since the last Lock/Unlock click (above 2px is `JUMPED`). Keep the panel clear of the card and the bar at 1920px wide.

Create `e2e/layout/body-scroll-lock.spec.ts`, one test, `'keeps layout steady on lock and unlock and animates real movement'`:

1. `goto('/tests/layout/body-scroll-lock?@isPlaywright=true')`; wait for the card; `window.scrollTo(0, 700)`; wait two frames.
2. Record the card's `getBoundingClientRect()` `top` and `left`.
3. Click `toggle`. `expect.poll(() => page.evaluate(() => window.scrollY))` → `0`.
4. **Sample the card's rect on each of the next 10 frames** inside one `page.evaluate` (an in-page `requestAnimationFrame` loop; see `probeFrames` in `e2e/lazy-motion/basic.spec.ts:10-32`). Every sample's `top` and `left` must be within 1px of the recorded values. (Upstream checks one moment two frames later; sampling every frame is stricter and cannot miss a short animation.)
5. Click `toggle` again. `scrollY` → `700`. Sample 10 frames again: all within 1px.
6. Click `move`, wait 200 ms, read the card's `top`: greater than `top + 1` and less than `top + 99`.

Add the link in `src/routes/+page.svelte` after the `/tests/layout/measure-state` item (text: `Layout — fixed-body scroll lock (Motion 15.0.3)`).

**Verify (expected red on 15.0.2)**: `PW_PORT=4447 pnpm exec playwright test e2e/layout/body-scroll-lock.spec.ts --project=chromium` → the test **fails at step 4 or step 5**, with a sampled `top` hundreds of pixels away from the recorded value (the card animates from a 700px offset).

If it passes on 15.0.2, the page is not measuring across the lock. Check, in this order:
1. The card has `layoutDependency` and its value changes when `locked` flips.
2. The body style is applied in a page-level `$effect` (after the DOM update), not in the click handler.
If it still passes after those two checks, do not keep trying variants: record "green on 15.0.2" with the 20 sampled values, and continue. The test is still a valid pin; Step 3 adds a proof that it can fail.

### Step 2: Shared-exit page and test (on 15.0.2)

Create `src/routes/tests/layout-id/exit-rerender/+page.svelte`, porting the upstream page above:

- `open` and `renders` in `$state`; `run()` sets `open = true`, after 150 ms `open = false`, after 250 ms `renders += 1`.
- `<p data-testid="renders">{renders}</p>`.
- The card: `<motion.div data-testid="card" layoutId="card" layoutDependency={renders} onclick={run} style="width: 240px; padding: 16px; background: #333; color: #fff; transition: transform 150ms">Card</motion.div>`.
- `<AnimatePresence>` with `{#if open}` around `<motion.div key="panel" layoutId="card" style="position: fixed; top: 80px; left: 32px; right: 32px; height: 400px; background: #555; color: #fff">Panel</motion.div>`.
- A `TesterPanel` (hidden under `@isPlaywright=true`): what it checks; steps "Open the browser console. Click the card once."; expected "The panel opens and closes within a quarter of a second, the counter reads 1, and the console shows no error"; a live error count fed by a `window.addEventListener('error', …)` listener with the verdict `NO ERRORS` or `THREW`.

Create `e2e/layout-id/exit-rerender.spec.ts`, one test, `"doesn't throw when the closing element re-renders mid-animation"`:

1. `const errors = collectErrors(page)` (copy the helper quoted above).
2. `goto('/tests/layout-id/exit-rerender?@isPlaywright=true')`; wait 200 ms; click the card; wait 1500 ms.
3. `renders` reads `'1'`.
4. `expect(errors).toEqual([])`.

Add the link in `src/routes/+page.svelte` next to the other `/tests/layout-id/…` links (text: `LayoutId — exit with a re-render mid-animation (Motion 15.0.3)`).

**Verify (on 15.0.2)**: `PW_PORT=4447 pnpm exec playwright test e2e/layout-id/exit-rerender.spec.ts --project=chromium`. Upstream's page throws on 15.0.2 (a `TypeError` reading a property of `undefined` inside the projection's layer count). Whether our port reaches the same state is not known. **Record the result**: pass, or fail with the error text. Do not stop either way, unless it fails at step 3 (the counter is not `1`), which means the page is wrong: fix the page.

### Step 3: Merge the bump and go green

1. `git show feat/motion-15.0.3:package.json | grep -n '"motion'` → `15.0.3` twice. If it still shows `15.0.2`, plan 001 has not been merged: STOP and report.
2. Commit your work, then `git merge --no-edit feat/motion-15.0.3`. On a conflict in `src/routes/+page.svelte`, keep both sides' links.
3. `pnpm install --frozen-lockfile --config.engine-strict=false`; `ls node_modules/.pnpm | grep -E '^motion-dom@'` → `motion-dom@15.0.3`.

**Verify (green)**: `PW_PORT=4447 pnpm exec playwright test e2e/layout/body-scroll-lock.spec.ts e2e/layout-id/exit-rerender.spec.ts` → both pass in `chromium` and `firefox`.

For each test that was already green on 15.0.2, prove it can fail:
- Scroll lock: temporarily change the tolerance in step 4 from `1` to `-1`, confirm the test fails, restore it. (Do not use the page's `layoutDependency` for this proof.)
- Shared exit: temporarily add `throw new Error('probe')` at the end of the page's `run()`, confirm the test fails at step 4 with that message, remove it.

### Step 4: Regression gate

`PW_PORT=4447 pnpm exec playwright test e2e/layout e2e/layout-id e2e/projection` → all pass in both browsers.

If a spec that existed before this plan fails, re-run it alone once. If it fails again, do not edit it and do not touch `src/lib`: record the spec and the failure, and STOP.

### Step 5: Format and lint

1. `pnpm check` → `0 ERRORS`
2. `trunk fmt` then `trunk check` on the five in-scope files → no new issues
3. `git diff --check` → no output

## Test plan

- The lane starts on Motion 15.0.2 so each test can be observed against the old behaviour before the 15.0.3 pins arrive. The scroll-lock test is expected to be red there (card displaced by the scroll offset). The shared-exit test may or may not be; its 15.0.2 result is recorded.
- A test that could not be shown red on 15.0.2 is proven able to fail in Step 3.
- No unit tests: both fixes are in motion-dom's projection code and need real layout.
- Models: `e2e/layout/measure-state.spec.ts` (error collection), `e2e/lazy-motion/basic.spec.ts` (per-frame sampling).

## Done criteria

- [ ] `grep -n '"motion' package.json` → `15.0.3` twice (after the merge)
- [ ] `PW_PORT=4447 pnpm exec playwright test e2e/layout/body-scroll-lock.spec.ts e2e/layout-id/exit-rerender.spec.ts` exits 0 (2 tests × 2 browsers)
- [ ] `PW_PORT=4447 pnpm exec playwright test e2e/layout e2e/layout-id e2e/projection` exits 0
- [ ] `git diff --stat 97276f77..HEAD -- src/lib` equals `git diff --stat 97276f77..feat/motion-15.0.3 -- src/lib` (this plan added nothing under `src/lib`)
- [ ] `pnpm check` reports `0 ERRORS`
- [ ] The final report states each test's result on 15.0.2 and on 15.0.3, with the sampled values or error text

## STOP conditions

- The lane is not on Motion 15.0.2 at the start, or `feat/motion-15.0.3` lacks the 15.0.3 pins at Step 3.
- Either test fails on 15.0.3 in Chromium after two honest attempts at the page. A card that still jumps across a lock on 15.0.3 means our projection root is not motion-dom's `DocumentProjectionNode` or does not use its `measureScroll`; that is a library finding.
- The body-scroll-lock page leaves `document.body` locked after navigation in a way that breaks other specs (always clear the styles in the effect cleanup).
- A pre-existing layout spec fails twice on 15.0.3 (Step 4).
- Making a test pass seems to need a change under `src/lib`.

## Maintenance notes

- `layoutDependency` on these pages stands in for React's re-render. If the library later measures `layout` elements on every page update, the attribute becomes redundant but harmless.
- If a user reports a layout jump with a scroll-lock library that locks differently (for example `overflow: hidden` on `html`, or a negative `margin-top`), that is a different mechanism; upstream's fix covers only `body { position: fixed }` with a negative `top`/`left`.
- Sign-off: the maintainer drives both pages against upstream's `dev/react` pages `?test=layout-body-scroll-lock` and `?test=layout-shared-exit-rerender` at `v15.0.3`. The dispatcher serves the twins.
