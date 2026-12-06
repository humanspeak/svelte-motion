# Plan 006: Make every exiting AnimatePresence child `inert`

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If a "STOP condition" occurs, stop and report. Do not edit the batch `README.md`.
>
> **Never use `git stash`.** **Port**: `PW_PORT=4406`. Never use or kill port 4198. Never set `PW_REUSE_SERVER`.
>
> **Drift check (run first)**: `git diff --stat 782a94da..HEAD -- src/lib/components/PresenceChild.svelte src/lib/components/AnimatePresence.svelte docs/src/routes/docs/animate-presence`
> Expected: no output. On a change, compare the excerpts below; on a mismatch, STOP.
>
> **Revision 2026-12-05**: drift baseline moved to `782a94da` (plan 001 merged: Motion 15.0.0 pinned; type-only `VisualElement<any>` change at `motionDomProjection.ts:~37` and `createMotionVisualElement`'s return type, so `motionDomProjection.ts` line numbers shift by +2). The plan-001 tree now has 0 typecheck errors and 7 known unit failures (2 SVG for plan 004, 5 Reorder for plan 007).
>
> **Revision 2026-12-05 (2)**: the first run hit the STOP: two `e2e/animate-presence` specs regress because exiting elements are now `inert`, as in Motion 15. Under the maintainer's standing rule (adopt upstream), the tests change, not the behaviour. Now in scope:
> - **`e2e/animate-presence/owned-child.spec.ts:~50`** "preserves live canvas pixels and focus while exiting": keep the canvas-pixel check. Replace the focus assertions with checks for Motion 15's behaviour: the exiting subtree has `inert` and the input is no longer focused. Rename the test to match. Update `src/routes/tests/animate-presence/owned-child/+page.svelte`'s focus-status text and any explanation or TesterPanel copy that promises focus is retained.
> - **`e2e/animate-presence/pop-layout-scroll-siblings.spec.ts:~812`** (and any other sampler in that file that hit-tests the exiting element): `elementFromPoint` skips `inert` elements, so the sampler now misses the pink item. Inside the page-side sampler, synchronously take `inert` off the exiting element, run `elementFromPoint`, and put `inert` back. This all happens in one task, with no paint in between, so what is on screen is unchanged. The test then measures what is painted again. Do not loosen any threshold.
> - **`src/lib/components/__tests__/PresenceInertHarness.svelte`** (test-only harness, already written) is accepted into scope.
>
> Keep the existing source changes. Rebuild, then rerun the full e2e command. Only the 3 `use-presence` failures owned by plan 003 may remain.

## Status

- **Priority**: P2 (accessibility guarantee upstream now makes)
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none (no motion-dom API involved; it sits in wave 2 so its lane starts from a tree with the bump)
- **Wave**: 2
- **Category**: migration / accessibility
- **Planned at**: commit `96b88888`, 2026-12-04; re-baselined at `782a94da` on 2026-12-05

## Why this matters

Motion 15.0.0 CHANGELOG: "AnimatePresence: Automatically applies `inert` attribute to exiting elements." An exiting element can't be focused, clicked or read by assistive tech, in every mode (sync, wait, popLayout). Upstream (`packages/framer-motion/src/components/AnimatePresence/PopChild.tsx:~186-197` @v15, wrapping every child via `PresenceChild.tsx:~124`):

```ts
const wasInert = element.hasAttribute("inert")
const restoreInert = () => {
    wasInert || element.removeAttribute("inert")
}
element.setAttribute("inert", "")
```

and `restoreInert` runs on re-entry and cleanup. Upstream test: `packages/framer-motion/src/components/AnimatePresence/__tests__/inert.test.tsx` @v15 (sync, wait, popLayout, keeps an existing inert, nested) — read it: `git -C ~/Github/motion show v15.0.0:packages/framer-motion/src/components/AnimatePresence/__tests__/inert.test.tsx`.

We already make the **exit clone** inert (`src/lib/utils/presence.ts:~2623` `clone.inert = true`; documented in `docs/src/routes/docs/animate-presence/+page.svx:~71`). The **real-node** exit path — `PresenceChild.svelte`, which backs `<AnimatePresence present child>` (`AnimatePresence.svelte:~222-225`) and direct `PresenceChild` use — sets nothing.

## Current state

`src/lib/components/PresenceChild.svelte:~342-381`: the exit-start branch

```ts
} else if (prevPresent && !current && currentPhase === 'idle') {
    cancelWaitEnterBlock()
    // Before the DOM update, so the element is measured in flow.
    if (animatePresence?.mode === 'popLayout') applyPop()
    phase = 'holding'
    currentSafeToRemove = mintSafeToRemove()
    completeDescendant = exitRegistry.begin(currentSafeToRemove)
    animatePresence?.notifyExitStart()
    ...
```

and the re-entry branch

```ts
} else if (!prevPresent && current && currentPhase === 'holding') {
    // Re-entry mid-hold cancels the exit accounting. ...
    cancelWaitEnterBlock()
    exitRegistry.cancel()
    removePop()
    phase = 'idle'
    ...
```

`exitRegistry.getPopElement()` (used by `applyPop`) returns the child's element; check how `applyPop` gets its element and reuse that. Also find the component's destroy/cleanup (`onDestroy` or an `$effect` teardown) for the restore-on-unmount case.

## Commands you will need

| Purpose | Command | Expected |
| --- | --- | --- |
| Unit | `pnpm vitest run src/lib/components` | pass (except known plan-007 Reorder failures) |
| e2e | `PW_PORT=4406 pnpm exec playwright test --project=chromium e2e/animate-presence e2e/utilities/use-presence.spec.ts` | no new failures (the 3 `use-presence` failures belong to plan 003) |
| Typecheck | `pnpm check` | 0 errors |
| Docs | `pnpm --dir docs check` | 0 errors |

## Scope

**In scope**: `src/lib/components/PresenceChild.svelte`, a new `src/lib/components/__tests__/presenceInert.spec.ts` (or the nearest existing PresenceChild spec), `docs/src/routes/docs/animate-presence/+page.svx` (the `:~71` note), `.changeset/inert-exits.md`.

**Also in scope (rev. 2)**: the three files named in Revision 2026-12-05 (2).

**Out of scope**: `presence.ts` (clone path already inert; plan 003 edits that file), `AnimatePresence.svelte`.

## Steps

### Step 1: Red tests

Port upstream's `inert.test.tsx` cases to a Svelte spec using `@testing-library/svelte` (pattern: an existing `src/lib/components/*.spec.ts` that renders `AnimatePresence` with a toggled child — `grep -ln "AnimatePresence" src/lib/components/*.spec.ts src/lib/components/__tests__/*`). Cover: sync mode exit → `inert` set while exiting; wait mode; popLayout; re-entry mid-exit removes it; an element that was already `inert` keeps it after re-entry; a nested exiting child. Use `<AnimatePresence>` with the real-node (`present`/child) API that goes through `PresenceChild.svelte`.

**Verify**: the "inert set while exiting" cases FAIL (`hasAttribute('inert')` false).

### Step 2: Implement

In the exit-start branch, before `applyPop()`, record `wasInert = el.hasAttribute('inert')` and `el.setAttribute('inert', '')` (`el` = the child element). In the re-entry branch and on destroy, `if (!wasInert) el.removeAttribute('inert')`. Comment cites upstream `PopChild.tsx` @ v15.0.0.

**Verify**: Step 1 tests pass; unit and e2e commands show no new failures.

### Step 3: Docs and gate

Update `animate-presence/+page.svx:~71` to say every exiting element (clone or real node) is `inert` until it is removed or re-enters. `pnpm check`, docs check, trunk. Changeset (patch): "Exiting `AnimatePresence` children are `inert`, as in Motion 15."

## Test plan

Red-first: Step 1's ported upstream cases.

## Done criteria

- [ ] New spec exists and passes; it failed before Step 2
- [ ] `grep -n "inert" src/lib/components/PresenceChild.svelte` → set and restore sites present
- [ ] Commands above pass with no new failures; only in-scope files changed

## STOP conditions

- The child element isn't reachable from `PresenceChild.svelte` at exit start without editing another component.
- Any `e2e/animate-presence` spec that passed before now fails (inert blocks pointer events: a test that clicks an exiting element is then testing removed behaviour — report it, don't change it).

## Maintenance notes

- `inert` blocks pointer and focus; demos that let users click an exiting card mid-exit will stop responding, as upstream.
