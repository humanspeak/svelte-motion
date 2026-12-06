# Plan 003: Exit clones keep animating under Motion 15, and plain MotionNodes are left alone

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If a "STOP condition" occurs, stop and report. Do not edit the batch `README.md`.
>
> **Never use `git stash`.** **Port**: `PW_PORT=4403`. Never use or kill port 4198. Never set `PW_REUSE_SERVER`.
>
> **Drift check (run first)**: `git diff --stat 782a94da..HEAD -- src/lib/utils/presence.ts src/lib/utils/motionDomProjection.ts e2e/utilities/use-presence.spec.ts src/routes/tests/use-presence`
> Expected: no output. On a change, compare the excerpts below; on a mismatch, STOP.
>
> **Revision 2026-12-05**: drift baseline moved to `782a94da` (plan 001 merged: Motion 15.0.0 pinned; type-only `VisualElement<any>` change at `motionDomProjection.ts:~37` and `createMotionVisualElement`'s return type, so `motionDomProjection.ts` line numbers shift by +2). The plan-001 tree now has 0 typecheck errors and 7 known unit failures (2 SVG for plan 004, 5 Reorder for plan 007).

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: MED (exit hand-off code is subtle and heavily tested)
- **Depends on**: 001
- **Wave**: 2
- **Category**: migration / bug
- **Planned at**: commit `96b88888`, 2026-12-04; re-baselined at `782a94da` on 2026-12-05

## Why this matters

When an element inside `AnimatePresence` exits, svelte-motion may move its VisualElement onto a DOM **clone** (the original node is already gone from Svelte's tree) and animate the clone out. Today we move it by setting `visualElement.current = clone` and swapping the `visualElementStore` entry.

In Motion 14 that was enough: `renderInstance(this.current, …)` read `current` on every frame. **In Motion 15 each value's write function captures the element when the value is bound.** `HTMLVisualElement.bind = addStyleValue` (`packages/motion-dom/src/render/html/HTMLVisualElement.ts:91` @v15), and `packages/motion-dom/src/effects/style/index.ts` @v15:

```ts
export const addStyleValue = (
    element: HTMLElement | SVGElement,
    node: MotionNode,
    key: string,
    value?: MotionValue
) => node.set(key, value, getStyleRender(element, node, key))
```

`getStyleRender(element, …)` returns a closure that writes `setStyle(element, key, …)`; shared renders (`transform`, `transformOrigin`) are cached per node in `node.shared` (`sharedRender`, same file ~:51-57). So after our swap, opacity/x/scale/etc. writes still go to the **detached original**; the visible clone only receives projection styles. The exit looks frozen or skipped.

Second problem: in 15.0.0 `visualElementStore` is motion-dom's `nodeStore` (`render/store.ts`: `visualElementStore = nodeStore as WeakMap<any, any>`), which also holds plain `MotionNode`s created by `animate(el)`, `styleEffect` and `svgEffect`. A `MotionNode` has no `unmount`, `update` or `animationState`. Our presence walk treats any store hit as a VisualElement and can call `visualElement.unmount()` on one → `TypeError`.

## Current state

### The two rehoming sites

`src/lib/utils/motionDomProjection.ts:~1185-1197`:
```ts
/** Re-point the node, its renderer and this adapter at `clone`; defer `unmount()`. */
private rehome(original: HTMLElement, clone: HTMLElement): void {
    this.projection.instance = clone
    this.visualElement.current = clone
    visualElementStore.delete(original)
    visualElementStore.set(clone, this.visualElement)
    ...
    this.element = clone
    this.handOff = { original, unmountRequested: false }
}
```

`src/lib/utils/presence.ts:~1313-1340` (inside the descendant walk of the exit clone):
```ts
const visualElement = visualElementStore.get(o) as
    (VisualElementLike & { animationState?: ExitAnimationState }) | undefined
if (visualElement && o instanceof HTMLElement) {
    const propagating = underPropagate && inScope
    const adapter = MotionDomProjectionAdapter.adapterFor(visualElement.projection)
    if (held || propagating) {
        if (adapter?.isMounted) {
            ... adapter.handOffToExitClone(c, () => settle?.(), { exiting })
        } else if (visualElement.current === o) {
            visualElement.current = c
            visualElementStore.delete(o)
            visualElementStore.set(c, visualElement as never)
            join({
                hold: {
                    cancel: () => visualElement.unmount(),
                    finish: () => visualElement.unmount()
                }
            })
        }
    }
    if (propagating && visualElement.animationState) {
        const exit = visualElement.animationState.setActive('exit', true)
```

Also `presence.ts:~1173-1185` calls `.update()` on a store entry (reached only for `data-layout-id` elements), and `presence.ts:~1208-1258` (`continueAnimationsOnClone`) references `track._animation?.tick`, which is always undefined in 15 (`ValueTrack.complete()` at `packages/motion-dom/src/animation/MultiValueAnimation.ts:~309` does the final write).

### How Motion 15 binds and unbinds

Read before coding (all @v15.0.0, `git -C ~/Github/motion show v15.0.0:<path>`):
- `packages/motion-dom/src/node/MotionNode.ts` — `set(key, value, render)`, `bindings`, `shared`, `unbind(key)`, `values`, `render()`.
- `packages/motion-dom/src/render/VisualElement.ts` — `bindValue(key, value)` (~:510), `mount`, `unmount`, and how `transformGroups` / group demotion is torn down.
- `packages/motion-dom/src/animation/animate/element.ts` — `adoptElement` (~:117): upstream's own helper that hands an element's node values to a new owner (used by `animateLayout`). Check whether it already does "move a node to a new element"; if it does, prefer it.

### Red e2e on a 15.0.0 scratch copy (Chromium)

`e2e/utilities/use-presence.spec.ts`:
- `:4` "owned group retains both descendants after the fast exit and removes once after the slow exit" — `group-slow-state` expected `"exiting"`, received `"finished"`.
- `:32` "owned group cancels an exit, starts another, and resets its real lifecycle metrics".
- `:53` "owned group restores both retained cards when shown after the fast exit finishes".

These are the only presence failures in the full Chromium run. **Step 1 must confirm they are caused by this bug** (they may not be).

## Commands you will need

| Purpose | Command | Expected |
| --- | --- | --- |
| Unit | `pnpm vitest run src/lib/utils/presence src/lib/utils/motionDomProjection src/lib/components` | pass |
| Typecheck | `pnpm check` | 0 errors |
| e2e presence | `PW_PORT=4403 pnpm exec playwright test --project=chromium e2e/utilities/use-presence.spec.ts e2e/animate-presence` | pass |
| Lint | `trunk fmt` / `trunk check` on changed files | clean |

## Scope

**In scope**: `src/lib/utils/presence.ts`, `src/lib/utils/motionDomProjection.ts` (the `rehome` method and a new private/exported helper next to it only), a new or existing presence unit spec (find with `ls src/lib/utils/presence*.spec.ts`), `.changeset/exit-clone-rebind.md`.

**Out of scope**: every other function in `motionDomProjection.ts` (plans 007 and 009 edit other functions in this file — keep your diff inside `rehome` and the helper), `PresenceChild.svelte` (plan 006), `_MotionContainer.svelte` (plan 004).

## Steps

### Step 1: Red tests

1. Unit (jsdom), in the presence spec: mount a `motion.div` (or build a VisualElement with `createMotionVisualElement` from `src/lib/utils/visualElementCore.ts` and `mount(el)`) whose `opacity` is bound; clone the element; run the same rehome sequence the code uses (call the real code path if a function is reachable; otherwise call `MotionDomProjectionAdapter`'s public `handOffToExitClone` on a mounted adapter); then `visualElement.getValue('opacity').set(0.3)` and flush a frame (`frame` / `flushFrame` pattern used in other specs: `grep -rn "flushFrame\|frameloop" src/lib/utils/*.spec.ts | head`). Assert `clone.style.opacity === '0.3'`. **Expected red**: the clone's style is unchanged and the original's is `0.3`.
2. Unit: a plain element animated with `animate(el, { opacity: 0.5 })` (from `motion`) inside an exiting propagated subtree, so `visualElementStore.get(el)` returns a plain MotionNode; drive the walk; assert no throw when the exit finishes. **Expected red**: `TypeError: visualElement.unmount is not a function` (or `.update`). If you cannot reach the walk from a unit test in ≤ 1 hour, write this one as an e2e test on a new case of an existing presence test page instead and say so.
3. Run the three `use-presence.spec.ts` tests. Record whether they fail.

**Verify**: both unit tests FAIL as described. If test 1 passes on the current code, STOP (the mechanism is not what this plan says).

### Step 2: Rebind on rehome

Write one helper (e.g. `moveVisualElementTo(visualElement, from, to)`) used by both sites. Target behaviour, in this order:
1. Tear down the element-bound writers on the old element: for every key in the node's bindings, unbind (use the public/protected API you found in Step-1 reading; if only protected, use a narrow typed cast with a comment citing `MotionNode.ts`), and clear `shared` so cached shared renders are rebuilt for the new element. Also undo transform-group (WAAPI) demotion state if `VisualElement` keeps one per element.
2. Set `current = to` (and `projection.instance = to` at the adapter site) and swap the store entry.
3. Re-bind every value in `visualElement.values` (`bindValue(key, value)`), so new write functions capture `to`.
4. `visualElement.render()`.

If upstream's `adoptElement` does steps 1–3, call it instead and say so in a comment.

**Verify**: Step 1 test 1 passes.

### Step 3: Only treat VisualElements as VisualElements

At the presence walk (`~1313`) and the `.update()` site (`~1173`), skip store entries that are not VisualElements. Use `instanceof VisualElement` (import from `motion-dom`) if that works across our bundle; otherwise check `typeof entry.unmount === 'function' && 'animationState' in entry`. Leave plain MotionNodes on the original element (they belong to `animate()`/effects, which are torn down with it).

Also remove the dead `track._animation?.tick` branch in `continueAnimationsOnClone` and fix its comment to say `ValueTrack.complete()` writes the final value (keep behaviour; it was a no-op).

**Verify**: Step 1 test 2 passes; `pnpm vitest run src/lib/utils src/lib/components` → no new failures versus the plan-001 baseline (the 7 known failures remain).

### Step 4: Browser gate

Run the e2e command in "Commands".

**Verify**: all pass, including the three `use-presence.spec.ts` tests. If those three still fail but everything else passes, STOP and report their errors (they then belong to a different cause).

### Step 5: Gate

`pnpm check` 0 errors; trunk clean; changeset (patch): "Exit animations on elements moved to an exit clone keep animating under Motion 15."

## Test plan

Red-first unit tests 1 and 2 (Step 1), plus the three red `use-presence` e2e tests. Model unit setup on existing specs that mount VisualElements: `grep -ln "createMotionVisualElement" src/lib/**/*.spec.ts`.

## Done criteria

- [ ] Both new unit tests pass; they failed before Step 2/3
- [ ] `PW_PORT=4403 pnpm exec playwright test --project=chromium e2e/utilities/use-presence.spec.ts e2e/animate-presence` → pass
- [ ] `grep -n "_animation?.tick" src/lib/utils/presence.ts` → no match
- [ ] `git diff 96b88888 -- src/lib/utils/motionDomProjection.ts` touches only `rehome` and the new helper
- [ ] `pnpm check` 0 errors

## STOP conditions

- Step 1 test 1 passes on the current code.
- Rebinding needs a change inside motion-dom (patching `node_modules`) — never do that.
- Fixing this requires editing `motionDomProjection.ts` outside `rehome`.
- An `e2e/animate-presence` spec that passed on the 15.0.0 baseline now fails.

## Maintenance notes

- Any future code that changes `visualElement.current` must go through the helper. `grep -rn "\.current = " src/lib/utils/presence.ts src/lib/utils/motionDomProjection.ts` after this lands should show only the helper.
- `visualElementStore` can hold non-VisualElements from 15.0.0 on; every read should type-guard.
