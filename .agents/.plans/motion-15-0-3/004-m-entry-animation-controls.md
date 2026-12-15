# Plan 004: The `@humanspeak/svelte-motion/m` entry exports `useAnimationControls`

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report; do not improvise. Do not edit the batch `README.md`; the dispatcher maintains it.
>
> **Never use `git stash`** (one stash is shared by every worktree of this repo).
>
> **Port rule**: this lane's Playwright port is **4444**. Prefix every Playwright command with `PW_PORT=4444`. Port 4198 belongs to the maintainer; never use or kill it. Never set `PW_REUSE_SERVER`.
>
> **Drift check (run first)**: `git diff --stat 97276f77..HEAD -- src/lib/m.ts src/lib/utils/animationControls.svelte.ts tests/consumer-vite6/verify-tree-shaking.mjs src/routes/+page.svelte docs/src/routes/docs/lazy-motion/+page.svx docs/src/routes/docs/use-animation-controls/+page.svx`
> Expected: no output. If any listed file changed, compare the "Current state" excerpts against the live code. On a mismatch, STOP.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none in code. Scheduled in wave 2 so its lane starts from a tree that has Motion 15.0.3 (plan 001).
- **Wave**: 2
- **Category**: migration (API parity; a net-new export)
- **Planned at**: commit `97276f77`, 2026-12-15

## Why this matters

`@humanspeak/svelte-motion` is a Svelte 5 port of Motion. Motion's lazy entry `motion/react-m` gained a new export in 15.0.3: `useAnimationControls` (`packages/framer-motion/src/m.ts` @ v15.0.3: `export { useLazyAnimationControls as useAnimationControls } from "./animation/hooks/use-animation"`). It lets an app that renders only `m` components drive them with controls without importing from the main entry.

Our lazy entry `@humanspeak/svelte-motion/m` exports only `m` and `Reorder`. This plan adds the export, proves it with upstream's test and dev page, and documents it.

Upstream needed a second implementation (`createAnimationControls` without a "driver") to keep the animation engine out of the lazy bundle. We do not: our controls never import the engine. Each subscribed component supplies its own `start` / `set` / `stop` (see "Current state"). So the export is a plain re-export of the hook we already ship.

## Current state

`src/lib/m.ts` (whole file is 73 lines) exports exactly two names: `m` (line 29) and `Reorder` (line 63). Its imports:

```ts
import Board from '$lib/components/Reorder/Board.svelte'
import Group from '$lib/components/Reorder/Group.svelte'
import Item from '$lib/components/Reorder/Item.svelte'
import type { MotionComponents } from '$lib/html/index'
import * as html from '$lib/html/index'
import { MOTION_KIND_PROP, withMotionKind } from '$lib/utils/motionKind'
```

`src/lib/utils/animationControls.svelte.ts` (131 lines) exports `isAnimationControls`, `animationControls`, `useAnimationControls` and the alias `useAnimation`. Its only import is a type import from `$lib/types.js`. The hook:

```ts
export const useAnimationControls = (): AnimationControls => {
    const controls = animationControls()

    $effect(() => controls.mount())

    return controls
}
```

`controls.start()` and `controls.set()` throw until the hook's `$effect` has run (`'controls.start() should only be called after a component has mounted. …'`).

How a component subscribes — `src/lib/html/_MotionContainer.svelte` ~:3832-3838:

```ts
    $effect(() => {
        if (!(element && animateControls)) return

        const node = visualElement
        if (!node) return
```

So an `m` component subscribes only once it has a VisualElement, which is once its `LazyMotion` bundle has loaded. Before that, `controls.set(...)` does nothing and `controls.start(...)` resolves to `[]`. That is the same observable behaviour as upstream's lazy controls.

The main entry exports the hook at `src/lib/index.ts:234-238`.

`tests/consumer-vite6/verify-tree-shaking.mjs:187-198` pins the entry's exports:

```js
// 7. The `./m` entry (#2232) bundles through the exports map and exports
// exactly `m` and its LazyMotion-aware `Reorder`. …
const mEntry = await bundle(`export { m, Reorder } from '${PKG}/m'`)
assert.deepEqual(
    [...mEntry.exports].sort(),
    ['Reorder', 'm'],
    `the ./m entry should export exactly Reorder and m, got: ${mEntry.exports.join(', ')}`
)
```

Docs: `docs/src/routes/docs/lazy-motion/+page.svx:113` says "The `@humanspeak/svelte-motion/m` entry also exports `m`." `docs/src/routes/docs/use-animation-controls/+page.svx` has the sections `## API Reference`, `### useAnimationControls()`, `## Alias`, `## Related`.

### Upstream's test and page (port these)

`packages/framer-motion/src/animation/hooks/__tests__/animation-controls.test.tsx` @ v15.0.3, test "uses the animation feature once it loads and stops every subscriber":

```tsx
const x = motionValue(0)
const y = motionValue(0)
// controls = useLazyControls(); two <m.div animate={controls} style={{ x }} /> / style={{ x: y }}
// inside <LazyMotion features={() => features}> where `features` is a pending promise
render(<Component />)
controls.set({ x: 5 })
expect([x.get(), y.get()]).toEqual([0, 0])
await expect(controls.start({ x: 5 })).resolves.toEqual([])

await act(async () => resolve(domAnimation))
controls.set({ x: 10 })
expect([x.get(), y.get()]).toEqual([10, 10])

await controls.start({ x: 20, transition: { duration: 60 } }, { duration: 0.01 })
expect([x.get(), y.get()]).toEqual([20, 20])

controls.start({ x: 30 }, { duration: 60 })
expect(x.isAnimating() && y.isAnimating()).toBe(true)
controls.stop()
expect(x.isAnimating() || y.isAnimating()).toBe(false)
```

`dev/react/src/tests/lazy-motion-controls.tsx` @ v15.0.3 (the page) and `packages/framer-motion/cypress/integration/lazy-motion-controls.ts` (its test):

```tsx
const load = () => import("motion/react").then((mod) => mod.domAnimation)
const controls = m.useAnimationControls()
const [ready, setReady] = useState(false)
<LazyMotion features={load}>
    <m.button id="start" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        onAnimationComplete={() => setReady(true)} disabled={!ready}
        onClick={() => controls.start({ opacity: 1 }, { duration: 0.1 })}>Start</m.button>
    <button id="reset" onClick={() => controls.set({ opacity: 0.25 })}>Reset</button>
    <m.div id="box" initial={{ opacity: 0.25 }} animate={controls}>Target</m.div>
</LazyMotion>
```

```ts
cy.get("#start").should("be.enabled")
cy.get("#box").should("have.css", "opacity", "0.25")
cy.get("#start").click()
cy.get("#box").should("have.css", "opacity", "1")
cy.get("#reset").click()
cy.get("#box").should("have.css", "opacity", "0.25")
```

### Conventions

- TypeScript and Svelte 5. Arrow functions. Google-style JSDoc on every export, with an `@example`.
- Unit probes live in `src/lib/components/__tests__/*.svelte`; see `LazyMotionKindProbe.svelte` (LazyMotion + `m`) and `AnimationControlsHookProbe.svelte` (hands the controls out through an `onReady` prop).
- Async-feature unit tests use a deferred loader and `flushTimers` from `$lib/__tests__/flushTimers`; see `src/lib/components/featurelessM.spec.ts:1-58` for the setup (fake timers, `requestAnimationFrame` stub, `createDeferred`).
- Human-reviewed pages have a tester panel hidden under `@isPlaywright=true`: shared component `src/routes/tests/layout/_parity/TesterPanel.svelte`, usage in `src/routes/tests/reorder/keyboard-grid/+page.svelte:14-154`.
- Docs import the built package (`@humanspeak/svelte-motion`), never `$lib`. After a library change, docs need `pnpm build` and `rm -rf docs/node_modules/.vite` before they see it.
- Changesets: `.changeset/<name>.md`, front matter `'@humanspeak/svelte-motion': patch`, one paragraph (see `.changeset/board-handoff-pointermove.md`).

## Commands you will need

| Purpose | Command | Expected on success |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile --config.engine-strict=false` | exit 0 |
| Typecheck | `pnpm check` | `0 ERRORS` |
| One unit file | `pnpm exec vitest run <path>` | all pass |
| All unit tests | `pnpm test:only` | all pass |
| Build the package | `pnpm build` | exit 0 |
| Consumer fixture | `pnpm --filter @humanspeak/svelte-motion-consumer-vite6 test` | exit 0 |
| One e2e file | `PW_PORT=4444 pnpm exec playwright test e2e/lazy-motion/m-controls.spec.ts` | all pass (Chromium and Firefox) |
| Format, lint | `trunk fmt <files>` then `trunk check <files>` | no new issues |

If the global `pnpm` cannot switch to 12.6.0, use `npx -y pnpm@12.6.0 …`.

## Scope

**In scope**:

- `src/lib/m.ts`
- `src/lib/components/__tests__/LazyControlsProbe.svelte` (create)
- `src/lib/components/lazyControls.component.spec.ts` (create)
- `tests/consumer-vite6/verify-tree-shaking.mjs` — check 7 only
- `src/routes/tests/lazy-motion/m-controls/+page.svelte` (create)
- `e2e/lazy-motion/m-controls.spec.ts` (create)
- `src/routes/+page.svelte` — one link, after the `/tests/lazy-motion/reorder-strict` item
- `docs/src/routes/docs/lazy-motion/+page.svx`, `docs/src/routes/docs/use-animation-controls/+page.svx`
- `.changeset/m-entry-animation-controls.md` (create)

**Out of scope**:

- `src/lib/utils/animationControls.svelte.ts` — no behaviour change. Do not port upstream's `createAnimationControls` / "driver" split; it exists for React's bundle and has no meaning here.
- Upstream's new `invariant` ("Controls from motion/react-m require the animation feature…"). It guards a manual `controls.subscribe(visualElement)` call; our `subscribe` takes a `{ start, set, stop }` object, not a VisualElement, so there is nothing to check.
- `animationControls` and `useAnimation` are **not** added to the `/m` entry. Upstream exports only `useAnimationControls` there.
- `src/lib/index.ts`, `_MotionContainer.svelte`, `package.json`.

## Git workflow

- Branch: `lane/1503-m-controls`, cut from `feat/motion-15.0.3` after plan 001 is merged.
- Conventional commits, for example `feat(m): export useAnimationControls from the m entry`.
- Do not push or open a PR. Never add PR labels.

## Steps

### Step 1: Write the test first

Create `src/lib/components/__tests__/LazyControlsProbe.svelte`:

- Props: `loader: LazyFeatureBundle` and `onReady: (controls: AnimationControls) => void`.
- `import { useAnimationControls } from '$lib/m'` (this import is the point of the test) and `LazyMotion`, `m`, `useMotionValue`, types from `$lib`.
- Two motion values `x` and `y` from `useMotionValue(0)`; export `getX`, `getY`, `isXAnimating`, `isYAnimating` (each a one-line arrow with a JSDoc line, as in `FeaturelessStyleProbe.svelte`).
- `const controls = useAnimationControls()` and `$effect(() => { onReady(controls) })`.
- Markup: `<LazyMotion features={loader}><m.div data-testid="a" animate={controls} style={{ x }} /><m.div data-testid="b" animate={controls} style={{ x: y }} /></LazyMotion>`.

Create `src/lib/components/lazyControls.component.spec.ts` with one `describe('useAnimationControls from the m entry')` and one test, `'drives m components once their features load, and stops every subscriber'`, porting the upstream test quoted above:

1. Render the probe with a deferred loader. Flush. Then `controls.set({ x: 5 })` → `[getX(), getY()]` is `[0, 0]`, and `await expect(controls.start({ x: 5 })).resolves.toEqual([])`.
2. Resolve the loader with `domAnimation`. Flush three times. `controls.set({ x: 10 })` → `[10, 10]`.
3. `controls.start({ x: 20, transition: { duration: 60 } }, { duration: 0.01 })`, advance timers until it resolves → `[20, 20]`.
4. `controls.start({ x: 30 }, { duration: 60 })`, flush once → both `isXAnimating()` and `isYAnimating()` are `true`. `controls.stop()` → both are `false`.

Use the same timer setup as `featurelessM.spec.ts` (`beforeEach`/`afterEach` at `:26-49`), but do **not** copy its `vi.mock('motion', …)` block: this test needs real animations.

**Verify**: `pnpm exec vitest run src/lib/components/lazyControls.component.spec.ts` → fails because `$lib/m` has no export `useAnimationControls` (an import/`is not a function` error naming `useAnimationControls`). If it fails for any other reason, fix the test, not the library.

### Step 2: Add the export

In `src/lib/m.ts`, add at the end:

```ts
/**
 * Imperative controls for `m` components, as Motion's `motion/react-m`
 * exports them (Motion 15.0.3 `framer-motion/src/m.ts`). The same hook as the
 * main entry's `useAnimationControls`: an `m` component subscribes once its
 * `<LazyMotion>` bundle has loaded. Until then `controls.set()` does nothing
 * and `controls.start()` resolves with an empty list.
 *
 * @example
 * ```svelte
 * <script>
 *     import { LazyMotion, domAnimation } from '@humanspeak/svelte-motion'
 *     import { m, useAnimationControls } from '@humanspeak/svelte-motion/m'
 *     const controls = useAnimationControls()
 * </script>
 *
 * <LazyMotion features={domAnimation}>
 *     <button onclick={() => controls.start({ opacity: 1 })}>Show</button>
 *     <m.div initial={{ opacity: 0.25 }} animate={controls} />
 * </LazyMotion>
 * ```
 */
export { useAnimationControls } from '$lib/utils/animationControls.svelte'
```

**Verify**: `pnpm exec vitest run src/lib/components/lazyControls.component.spec.ts` → passes.

If step 3 or 4 of the test fails with the export in place (values not reaching 20, or `isAnimating()` false), that is a test-harness timing issue, not a library bug: the same calls through the main entry are covered by `e2e` in Step 4. Adjust how the test advances timers (use `await vi.advanceTimersByTimeAsync(50)` in a short loop). If it still fails after two attempts, STOP.

### Step 3: Update the consumer fixture's export check

In `tests/consumer-vite6/verify-tree-shaking.mjs` check 7, bundle all three names and expect all three:

```js
const mEntry = await bundle(`export { m, Reorder, useAnimationControls } from '${PKG}/m'`)
assert.deepEqual(
    [...mEntry.exports].sort(),
    ['Reorder', 'm', 'useAnimationControls'],
    `the ./m entry should export Reorder, m and useAnimationControls, got: ${mEntry.exports.join(', ')}`
)
```

Update the comment's first sentence to name the third export and cite Motion 15.0.3.

**Verify**: `pnpm build` then `pnpm --filter @humanspeak/svelte-motion-consumer-vite6 test` → exit 0.

### Step 4: Test page and e2e

Create `src/routes/tests/lazy-motion/m-controls/+page.svelte`, a port of upstream's `lazy-motion-controls.tsx` quoted above:

- Import `LazyMotion`, `domAnimation`, `type FeatureBundle` from `$lib`, and `m`, `useAnimationControls` from `$lib/m`.
- An async loader with `?delay=<ms>` (default 300), like `src/routes/tests/lazy-motion/async/+page.svelte`.
- `data-testid="start"`: an `m.button` with `initial={{ opacity: 0 }} animate={{ opacity: 1 }}`, `disabled` until its `onAnimationComplete` fires, `onclick` → `controls.start({ opacity: 1 }, { duration: 0.1 })`.
- `data-testid="reset"`: a plain `<button>`, `onclick` → `controls.set({ opacity: 0.25 })`.
- `data-testid="box"`: `<m.div initial={{ opacity: 0.25 }} animate={controls}>Target</m.div>`.
- A `TesterPanel` (hidden under `@isPlaywright=true`): what the page checks; steps "Wait for Start to enable. Click Start. Click Reset."; expected "Target goes fully opaque over 0.1s, then drops back to 25% at once"; a live readout of the box's computed opacity with a verdict (`OPAQUE` at 1, `DIM` at 0.25). Say the current build is expected to pass. Keep the panel clear of the three controls at 1920px wide.

Add the link in `src/routes/+page.svelte` after the `/tests/lazy-motion/reorder-strict` item, text `LazyMotion — useAnimationControls from the m entry`.

Create `e2e/lazy-motion/m-controls.spec.ts` (model: `e2e/lazy-motion/basic.spec.ts`), one test:

1. `goto('/tests/lazy-motion/m-controls?@isPlaywright=true')`; `await expect(start).toBeEnabled()`.
2. box computed opacity is `'0.25'`.
3. click `start`; `expect.poll` box opacity → `'1'`.
4. click `reset`; `expect.poll` box opacity → `'0.25'`.

**Verify**: `PW_PORT=4444 pnpm exec playwright test e2e/lazy-motion/m-controls.spec.ts` → passes in `chromium` and `firefox`.

### Step 5: Docs and changeset

- `docs/src/routes/docs/lazy-motion/+page.svx`: replace the sentence at `:113` ("The `@humanspeak/svelte-motion/m` entry also exports `m`.") with one that lists `m` and `useAnimationControls`, and add a short code block showing `import { m, useAnimationControls } from '@humanspeak/svelte-motion/m'` with a `controls.start` call. State that controls reach an `m` component once its bundle has loaded.
- `docs/src/routes/docs/use-animation-controls/+page.svx`: under `## Alias`, add one sentence that the hook is also exported from `@humanspeak/svelte-motion/m` for apps that render only `m` components, linking to `/docs/lazy-motion`.
- `.changeset/m-entry-animation-controls.md` (patch): one paragraph — `useAnimationControls` is now exported from `@humanspeak/svelte-motion/m`, matching Motion 15.0.3's `motion/react-m`.

**Verify**: `pnpm --dir docs check` → no new errors (run `pnpm build` first; if `pnpm --dir docs check` fails on a fresh worktree for reasons unrelated to these two files, run `pnpm --dir docs build` once and retry. `pnpm --dir docs build` rewrites `docs/static/r/animated-tabs.json`; revert that file with `git checkout -- docs/static/r/animated-tabs.json`, never commit it).

### Step 6: Full gate

1. `pnpm check` → `0 ERRORS`
2. `pnpm test:only` → all pass
3. `pnpm build` then `pnpm --filter @humanspeak/svelte-motion-consumer-vite6 test` → exit 0
4. `PW_PORT=4444 pnpm exec playwright test e2e/lazy-motion` → all pass
5. `git diff --name-only 97276f77..HEAD | xargs trunk fmt`, then the same list through `xargs trunk check` → no new issues
6. `git diff --check` → no output

## Test plan

- This is a net-new export, so there is no existing behaviour to reproduce. Step 1's test is still written first and fails on the missing export.
- New unit test: `src/lib/components/lazyControls.component.spec.ts` (upstream's "uses the animation feature once it loads and stops every subscriber").
- New e2e: `e2e/lazy-motion/m-controls.spec.ts` (upstream's cypress `lazy-motion-controls`).
- Updated: consumer fixture check 7.

## Done criteria

- [ ] `grep -n "useAnimationControls" src/lib/m.ts` → one export line, with JSDoc above it
- [ ] `pnpm check` reports `0 ERRORS`; `pnpm test:only` exits 0
- [ ] `pnpm --filter @humanspeak/svelte-motion-consumer-vite6 test` exits 0
- [ ] `PW_PORT=4444 pnpm exec playwright test e2e/lazy-motion` exits 0
- [ ] `git diff --stat 97276f77..HEAD -- src/lib/utils/animationControls.svelte.ts src/lib/index.ts` → no output
- [ ] `.changeset/m-entry-animation-controls.md` exists
- [ ] Only in-scope files are modified

## STOP conditions

- `src/lib/m.ts` already exports `useAnimationControls`, or does not match the excerpt.
- Adding the export makes the consumer fixture fail anywhere except check 7.
- The e2e shows the box not reacting to `start` or `reset` after the bundle loads. That would be a library bug outside this plan.
- A verification fails twice after a reasonable fix attempt.

## Maintenance notes

- If controls ever start importing the animation engine directly (instead of delegating to subscribers), this export would pull the engine into the `/m` entry. Revisit upstream's driver split then.
- Sign-off: the maintainer drives `/tests/lazy-motion/m-controls` against upstream's `dev/react` page `?test=lazy-motion-controls` at `v15.0.3` (same three controls, same order). The dispatcher serves the twin.
