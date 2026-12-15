# Plan 006: Browser tests pin Motion 15.0.3's drag and pan pointer fixes

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report; do not improvise. Do not edit the batch `README.md`; the dispatcher maintains it.
>
> **Never use `git stash`** (one stash is shared by every worktree of this repo).
>
> **Port rule**: this lane's Playwright port is **4446**. Prefix every Playwright command with `PW_PORT=4446`. Port 4198 belongs to the maintainer; never use or kill it. Never set `PW_REUSE_SERVER`.
>
> **Lane base (unusual, read this)**: this lane is cut from the batch's **wave-0 commit**, which still pins Motion **15.0.2**. Steps 1-3 write the pages and tests there and watch them fail. Step 4 merges `feat/motion-15.0.3` (which by then contains plan 001's bump to 15.0.3) and watches them pass. Confirm the starting point first: `grep -n '"motion' package.json` must show `15.0.2` twice. If it shows `15.0.3`, the lane was cut from the wrong commit: STOP.
>
> **Drift check (run first)**: `git diff --stat 97276f77..HEAD -- src/routes/tests/drag src/routes/tests/reorder/scrollable e2e/drag e2e/reorder src/routes/+page.svelte src/lib/components/Reorder/board.ts`
> Expected: no output.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW (tests and test pages only; no library code)
- **Depends on**: 001 (Step 4 needs `feat/motion-15.0.3` to contain the 15.0.3 pins)
- **Wave**: 2
- **Category**: tests
- **Planned at**: commit `97276f77`, 2026-12-15

## Why this matters

`@humanspeak/svelte-motion` is a Svelte 5 port of Motion. Its drag and pan gestures run on motion-dom's own `VisualElementDragControls` and `PanSession`, so fixes there reach us through the dependency bump with no code change on our side. That also means nothing in our repo fails if a later bump or refactor loses them. Motion 15.0.3 changed pointer handling in four ways; this plan adds browser tests for each.

1. **A drag ends only on the release of the pointer that started it** (upstream #4156, commit `97811f406`). Touch and mouse can each be "primary" at the same time. Before, any pointer's release ended the drag and any pointer's move dragged the element.
2. **A press by another pointer on a dragged element ends the first drag** (commit `8cc4c85be`).
3. **A mouse drag inside a scroller cancels native pointer moves**, so WebKit cannot scroll a text selection into the dragged item's growing overflow (upstream #4053, commit `b3fb5ec0f`). Touch drags and drags outside a scroller are left alone.
4. **Vanilla `drag()` releases through its own numeric driver** (new file `gestures/drag/release.ts`, commit `bd5027221`). Upstream added two browser tests with it.

## Current state

### What changed upstream (all in `~/Github/motion`, tag `v15.0.3`)

`packages/motion-dom/src/gestures/pan/PanSession.ts`:

```ts
    private pointerId?: number

    /**
     * Events without a pointerId (e.g. a MouseEvent passed to
     * dragControls.start) can't be matched, so they count as the same.
     */
    private isOtherPointer = ({ pointerId }: PointerEvent) =>
        this.pointerId != null &&
        pointerId != null &&
        pointerId !== this.pointerId
```

```ts
        // WebKit can scroll a selection into the dragged item's growing
        // overflow. Cancel native mouse moves from the first one, leaving
        // pointerdown focus and touch scrolling alone. The window is
        // always tracked for drags, so a second entry means a scroller.
        const preventSelection =
            event.pointerType === "mouse" && this.scrollPositions.size > 1
        // …
        const eventOptions = { passive: !preventSelection, capture: true }
```

```ts
    handlePointerMove = (event, info, preventSelection?) => {
        if (this.isOtherPointer(event)) return
        if (preventSelection) event.preventDefault()
        // …
    private handlePointerUp = (event, info) => {
        if (this.isOtherPointer(event)) return
```

`scrollPositions` gets one entry per ancestor whose computed `overflow-x` or `overflow-y` is `auto` or `scroll`, plus one for `window`.

`packages/motion-dom/src/gestures/drag/VisualElementDragControls.ts`, in `start()`:

```ts
        /**
         * A press by another pointer ends the current drag, as its
         * session ignores this pointer's moves and release.
         */
        this.panSession && this.stop()
        this.panSession = new PanSession(
```

Upstream's unit tests for these (read them with `git -C ~/Github/motion show v15.0.3:<path>`):
- `packages/motion-dom/src/gestures/pan/__tests__/PanSession.test.ts`, `describe("PanSession with a second pointer")`: "only prevents selection for mouse drags inside a scroller", "only ends on the release of the pointer that started it".
- `packages/motion-dom/src/gestures/drag/__tests__/drag.test.ts`: "a press by a second pointer ends the first pointer's drag".

Upstream's browser tests for the vanilla release:
- `tests/gestures/drag-animate.spec.ts`: "release and an animated rotation share the transform" (page `dev/html/public/playwright/gestures/drag-animate.html?target=160`).
- `tests/gestures/drag-basic.spec.ts`: "a press without a drag snaps a percentage offset back to zero" (page `drag-basic.html?x=200&percentage=true&return=x`).

### Our code

- Motion components attach drag through motion-dom's real controls; nothing to change.
- `src/lib/components/Reorder/board.ts:378-441` (`receive`) reaches into the controls for a cross-group hand-off: `controls.panSession!`, `session.end()`, `nextControls.start(latest.event as PointerEvent, { immediate: true })`, then `nextControls.panSession?.handlePointerMove(move, extractEventInfo(move))`. Both events come from the same real pointer, so the new pointer matching should not affect it. `e2e/reorder/board.spec.ts` covers the hand-off; this plan re-runs it and does not edit it.
- Vanilla `drag()` is re-exported through `src/lib/utils/vanillaDrag.ts` (51 lines). Existing page and spec: `src/routes/tests/drag/vanilla/+page.svelte` (446 lines), `e2e/drag/vanilla.spec.ts`.

### Exemplars to copy from

- A minimal drag page: `src/routes/tests/drag/pointer-cancel/+page.svelte` (27 lines):

```svelte
<script lang="ts">
    import { motion } from '$lib'
    let endVelocityX = $state<number | null>(null)
</script>

<div style="height: 240px; display: grid; place-items: center">
    <motion.div
        drag="x"
        dragConstraints={{ left: -100, right: 100 }}
        dragElastic={0.18}
        onDragEnd={(_event, info) => (endVelocityX = info.velocity.x)}
        data-end-velocity-x={endVelocityX}
        data-testid="drag-card"
        style="width:100px;height:100px;background:#a3e635;border-radius:8px;cursor:grab;user-select:none;"
    />
</div>
```

- Dispatching synthetic pointer events with a chosen `pointerId` inside `page.evaluate`: `e2e/drag/pointer-cancel.spec.ts:28-50`:

```ts
            const send = (type: string, x: number, y: number) =>
                el.dispatchEvent(
                    new PointerEvent(type, {
                        bubbles: true,
                        cancelable: true,
                        pointerType: 'mouse',
                        clientX: x,
                        clientY: y,
                        button: 0,
                        buttons: type === 'pointercancel' || type === 'pointerup' ? 0 : 1,
                        isPrimary: true,
                        pointerId: 1
                    })
                )
            const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))
```

- Reading a translate: `new DOMMatrixReadOnly(getComputedStyle(el).transform).m41` (as `e2e/drag/vanilla.spec.ts:5-10`).
- A Reorder list inside a scroller: `src/routes/tests/reorder/scrollable/+page.svelte`. Items have `data-testid="item-one"` … `item-eight`; the scroller is a `motion.div` with `overflow-y: scroll`.
- Tester panel for human-reviewed pages (hidden under `@isPlaywright=true`): shared component `src/routes/tests/layout/_parity/TesterPanel.svelte`, used in `src/routes/tests/reorder/keyboard-grid/+page.svelte:14-154`.
- The root layout (`src/routes/+layout.svelte`) wraps pages in `<div class="container"><main id="sandbox">` with no `overflow`, so a page has no scrollable ancestor unless it adds one.
- Test-page links: `src/routes/+page.svelte`, one `<li>` per page, `href={resolve('/tests/…') + searchParams}`.

## Commands you will need

| Purpose | Command | Expected on success |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile --config.engine-strict=false` | exit 0 |
| Typecheck | `pnpm check` | `0 ERRORS` |
| One e2e file, one browser | `PW_PORT=4446 pnpm exec playwright test <path> --project=chromium` | see each step |
| Drag and Reorder e2e | `PW_PORT=4446 pnpm exec playwright test e2e/drag e2e/reorder` | all pass |
| Format, lint | `trunk fmt <files>` then `trunk check <files>` | no new issues |

If the global `pnpm` cannot switch to 12.6.0, use `npx -y pnpm@12.6.0 …`. Each Playwright run builds the app and serves it on the port (about a minute before the first test).

## Scope

**In scope**:

- `src/routes/tests/drag/second-pointer/+page.svelte` (create)
- `src/routes/tests/drag/vanilla-release/+page.svelte` (create)
- `e2e/drag/second-pointer.spec.ts` (create)
- `e2e/drag/selection-scroll.spec.ts` (create)
- `e2e/drag/vanilla-release.spec.ts` (create)
- `src/routes/+page.svelte` — two links, next to the other `/tests/drag/…` links

**Out of scope**:

- All of `src/lib/**`. This plan changes no library code. If a test shows a library bug on 15.0.3, STOP.
- `src/routes/tests/reorder/scrollable/+page.svelte`, `e2e/reorder/**`, `e2e/drag/*.spec.ts` that already exist. Read them; do not edit them.
- `playwright.config.ts`. Do not enable the commented-out WebKit project. Upstream's own selection-scroll test (`tests/react/reorder-selection-scroll.spec.ts`) runs only in WebKit; the maintainer checks that behaviour by hand in Safari (see "Maintenance notes").
- `package.json`, `pnpm-lock.yaml` (they change only through the merge in Step 4).

## Git workflow

- Branch: `lane/1503-drag-pins`, cut from the batch's **wave-0 commit** (see the lane-base note at the top).
- Conventional commits, for example `test(drag): pin Motion 15.0.3's second-pointer handling`.
- Step 4 uses `git merge --no-edit feat/motion-15.0.3`. Do not rebase.
- Do not push or open a PR. Never add PR labels.

## Steps

### Step 1: Second pointer — page and tests (red on 15.0.2)

Create `src/routes/tests/drag/second-pointer/+page.svelte`:

- One `motion.div` with `drag`, `dragMomentum={false}`, `data-testid="drag-card"`, 100px square, `touch-action: none; user-select: none`, centred in a 320px-high block. No constraints.
- Counters in `$state`: `starts` (incremented in `onDragStart`) and `ends` (incremented in `onDragEnd`), exposed as `data-drag-starts` and `data-drag-ends` on the card.
- A paragraph of selectable text below the card (used in Step 2).
- A `TesterPanel` (hidden under `@isPlaywright=true`): what the page checks; steps for a touch screen or a trackpad plus a second mouse ("Hold the card with one finger and drag. Click anywhere else with the mouse. Keep dragging with the finger."); expected ("The card keeps following the finger; the Ends counter stays at 0 until the finger lifts"); live readouts of both counters. Say the page needs two pointers to check by hand and that the Playwright test covers it with synthetic events.

Create `e2e/drag/second-pointer.spec.ts` with a `send(target, type, pointerType, pointerId, x, y)` helper defined inside `page.evaluate` (copy the `PointerEvent` init from the exemplar; set `pointerType` and `pointerId` from the arguments; `buttons` 0 for `pointerup`, else 1) and two tests:

**Test A — `'a release by another pointer does not end the drag'`** (upstream: "only ends on the release of the pointer that started it"):
1. `send(card, 'pointerdown', 'touch', 2, cx, cy)`, then `send(card, 'pointermove', 'touch', 2, cx + 35, cy)`; wait two frames. Card translate x ≈ 35 (`toBeCloseTo(35, 0)`).
2. On `document.body`: `pointerdown` (`'mouse'`, id 1) at `cx + 220`, `pointermove` (`'mouse'`, id 1) at `cx + 230`, `pointerup` (`'mouse'`, id 1) at `cx + 230`; wait two frames.
3. Expect `data-drag-ends` is `'0'` and translate x ≈ 35.
4. `send(card, 'pointerup', 'touch', 2, cx + 35, cy)`; wait two frames. Expect `data-drag-ends` is `'1'`.

**Test B — `"a press by a second pointer ends the first pointer's drag"`**:
1. `pointerdown` (`'touch'`, id 2) on the card at its centre, `pointermove` id 2 by +30; two frames. Translate x ≈ 30.
2. `pointerdown` (`'mouse'`, id 1) on the card at its new centre; two frames. Expect `data-drag-ends` is `'1'`.
3. `pointermove` (`'touch'`, id 2) on `document.body` at `cx + 60`; two frames. Translate x is still ≈ 30.
4. `pointerup` (`'mouse'`, id 1) on `document.body`.

Add the page's link to `src/routes/+page.svelte` (text: `Drag — a second pointer (Motion 15.0.3)`).

**Verify (red)**: `PW_PORT=4446 pnpm exec playwright test e2e/drag/second-pointer.spec.ts --project=chromium` → both tests **fail**:
- Test A at step 3: `data-drag-ends` received `'1'`, expected `'0'` (or the translate has jumped to about 230).
- Test B at step 2: `data-drag-ends` received `'0'`, expected `'1'`.

If a test passes on 15.0.2, the reproduction is wrong. Check that the events reach the page (log `data-drag-starts`: it must be `'1'` after step 1). If it still passes after one fix attempt, STOP.

### Step 2: Selection prevention — tests (red on 15.0.2)

Create `e2e/drag/selection-scroll.spec.ts` with three tests. Each presses, sends one **cancelable** `pointermove`, and reads whether the page's listener cancelled it: `dispatchEvent` returns `false` when `preventDefault()` was called, so return `!target.dispatchEvent(moveEvent)` from `page.evaluate`. Always send a matching `pointerup` at the end.

1. `'a mouse drag inside a scroller cancels native pointer moves'` — page `/tests/reorder/scrollable?@isPlaywright=true`, wait for `[data-testid="item-three"]`. `pointerdown` (`'mouse'`, id 1) on the item's centre, then a cancelable `pointermove` (`'mouse'`, id 1) 10px lower, dispatched on the item. Expect cancelled `true`.
2. `'a touch drag inside a scroller leaves pointer moves alone'` — same page and item, `pointerType: 'touch'`, id 2. Expect cancelled `false`.
3. `'a mouse drag outside a scroller leaves pointer moves alone'` — page `/tests/drag/second-pointer?@isPlaywright=true`, the card, `'mouse'`, id 1. Expect cancelled `false`.

Cite upstream's unit test ("only prevents selection for mouse drags inside a scroller") and #4053 in the file's leading comment.

**Verify (red)**: `PW_PORT=4446 pnpm exec playwright test e2e/drag/selection-scroll.spec.ts --project=chromium` → test 1 **fails** (received `false`, expected `true`); tests 2 and 3 pass (they are guards).

If test 1 passes on 15.0.2, STOP.

### Step 3: Vanilla `drag()` release — page and tests

Create `src/routes/tests/drag/vanilla-release/+page.svelte`, a small port of the two upstream fixtures. Read them first: `git -C ~/Github/motion show v15.0.3:dev/html/public/playwright/gestures/drag-animate.html` and `…/drag-basic.html`. Import `drag` and `animate` from `$lib`. One 50px box, `data-testid="box"`, at the top-left of a block with no margin above it. Attach `drag()` in `onMount` and call the returned stop function on destroy. Read `page.url.searchParams` (`import { page } from '$app/state'`):

- `?case=rotate`: `drag(box, { axis: 'x', elastic: 0, momentum: false, transition: { modifyTarget: () => 160, timeConstant: 50 }, onStart, onEnd })`. Expose `window.animateBox = (target, duration = 0.2) => animate(box, target, { duration, ease: 'linear' }).then(() => events.push('animated'))`.
- `?case=percentage`: first `animate(box, { x: '200%', y: 0 }, { duration: 0 })`, then `drag(box, { snapToOrigin: 'x', elastic: 0, momentum: false, onStart, onEnd })`.
- Keep an `events: string[]` array on `window.dragEvents` (`'start'`, `'end'`, `'animated'`).
- A `TesterPanel` (hidden under `@isPlaywright=true`) with two links (one per case), the steps, and the expected result for each case in one sentence.

Create `e2e/drag/vanilla-release.spec.ts` with two tests ported from upstream:

1. `'release and an animated rotation share the transform'` (`?case=rotate`): press at the box centre, move 40px right with `page.mouse`, call `window.animateBox({ rotate: 90 }, 1)` in the page, wait two frames, `page.mouse.up()`. `expect.poll` the box's translate → `{ x: 160, y: 0 }`. `expect.poll` `window.dragEvents` → contains `'animated'`. After two more frames the translate is still `{ x: 160, y: 0 }`, and `new DOMMatrix(getComputedStyle(el).transform).b` is close to `1` (rotated 90°).
2. `'a press without a drag snaps a percentage offset back to zero'` (`?case=percentage`): the box's left edge starts 100px right of its untransformed position (200% of 50px). `page.mouse.click` on the box. `expect.poll` the box's translate x → `0`. `window.dragEvents` is `[]` (a click is not a drag).

Add the page's link to `src/routes/+page.svelte` (text: `Drag — vanilla drag() release (Motion 15.0.3)`).

**Verify**: `PW_PORT=4446 pnpm exec playwright test e2e/drag/vanilla-release.spec.ts --project=chromium`. On 15.0.2 these may pass or fail; upstream added the tests alongside a rewrite, and the 15.0.2 result is not known. **Record the result of each test** (pass or fail, with the received values) for the report. Do not stop either way.

### Step 4: Merge the bump and go green

1. `git fetch` is not needed; the branch is local. Check the bump is there: `git show feat/motion-15.0.3:package.json | grep -n '"motion'` → `15.0.3` twice. If it still shows `15.0.2`, plan 001 has not been merged yet: STOP and report.
2. Commit your work, then `git merge --no-edit feat/motion-15.0.3`. If there is a conflict in `src/routes/+page.svelte`, keep both sides' links.
3. `pnpm install --frozen-lockfile --config.engine-strict=false`, then `ls node_modules/.pnpm | grep -E '^motion-dom@'` → `motion-dom@15.0.3`.

**Verify (green)**: `PW_PORT=4446 pnpm exec playwright test e2e/drag/second-pointer.spec.ts e2e/drag/selection-scroll.spec.ts e2e/drag/vanilla-release.spec.ts` → all pass in `chromium` and `firefox`.

For any Step 3 test that already passed on 15.0.2, prove it can fail: temporarily change one expected value (for example `160` → `150`), run it, confirm it fails, restore it.

If a test fails only in Firefox: Firefox truncates synthetic pointer coordinates to whole pixels and drops synthetic events outside the viewport (see the comments in `e2e/drag/controls.spec.ts:45-60`). Keep every coordinate inside the 1280×720 viewport and use `toBeCloseTo(…, 0)` for positions. Re-run the failing test alone once before changing it.

### Step 5: Regression gate for the code that touches the session directly

`PW_PORT=4446 pnpm exec playwright test e2e/drag e2e/reorder` → all pass in both browsers. Pay attention to `e2e/reorder/board.spec.ts` (the cross-group hand-off in `board.ts` calls `panSession.handlePointerMove` itself) and `e2e/drag/controls.spec.ts` (`dragControls.start` with a synthetic event).

If a spec that existed before this plan fails, re-run it alone once. If it fails again, do **not** edit it and do not touch `src/lib`: record the spec name and the failure, and STOP. The dispatcher reviews such failures one at a time with the maintainer.

### Step 6: Format and lint

1. `pnpm check` → `0 ERRORS`
2. `trunk fmt` then `trunk check` on the six in-scope files → no new issues
3. `git diff --check` → no output

## Test plan

- Steps 1 and 2 are red-first against the real old behaviour: the lane starts on Motion 15.0.2, where the second-pointer and selection tests fail for the stated reasons, and they turn green only when the 15.0.3 pins arrive in Step 4.
- Step 3's two vanilla tests are ports of upstream's new browser tests. Their 15.0.2 result is unknown and is recorded, not required.
- Guards that pass before and after: selection tests 2 and 3.
- No unit tests: the behaviour lives in motion-dom, which has its own unit tests upstream. Ours need a browser and real listeners.
- Model: `e2e/drag/pointer-cancel.spec.ts`.

## Done criteria

- [ ] `grep -n '"motion' package.json` → `15.0.3` twice (after the merge)
- [ ] `PW_PORT=4446 pnpm exec playwright test e2e/drag/second-pointer.spec.ts e2e/drag/selection-scroll.spec.ts e2e/drag/vanilla-release.spec.ts` exits 0 (7 tests × 2 browsers)
- [ ] `PW_PORT=4446 pnpm exec playwright test e2e/drag e2e/reorder` exits 0
- [ ] `git diff --stat 97276f77..HEAD -- src/lib` shows only what the merge of `feat/motion-15.0.3` brought (compare with `git diff --stat 97276f77..feat/motion-15.0.3 -- src/lib`: identical)
- [ ] `pnpm check` reports `0 ERRORS`
- [ ] The final report states, for each of the 7 tests, its result on 15.0.2 and on 15.0.3

## STOP conditions

- The lane is not on Motion 15.0.2 at the start, or `feat/motion-15.0.3` does not have the 15.0.3 pins at Step 4.
- Test A, test B or selection test 1 passes on 15.0.2 after one fix attempt.
- Any of the 7 tests fails on 15.0.3 in Chromium after two honest attempts. That would mean our drag wiring does not get upstream's fix, which is a library finding.
- A pre-existing drag or Reorder spec fails twice on 15.0.3 (Step 5).
- Making a test pass seems to need a change under `src/lib`.

## Maintenance notes

- These tests are the only thing in this repo that fails if a future motion-dom bump regresses pointer matching. Keep them when refactoring the drag tests.
- **Manual check for the maintainer (Safari)**: upstream's #4053 test is WebKit-only and our Playwright config has no WebKit project. On `/tests/reorder/scrollable` in Safari, press on an item's text, drag it below the list and hold: the scroller's height must not grow and no text may become selected. Upstream twin: `dev/react` `?test=reorder-selection-scroll` at `v15.0.3`.
- Mouse drags inside a scroller now cancel `pointermove`. If a user reports that text selection no longer starts from a draggable element inside a scroller, that is upstream's intended behaviour as of 15.0.3.
- Sign-off: `/tests/drag/second-pointer` needs two real pointers (a touch screen plus a mouse); `/tests/drag/vanilla-release` twins are upstream's `drag-animate.html?target=160` and `drag-basic.html?x=200&percentage=true&return=x`.
