# Plan 001: Pin `motion` and `motion-dom` to 15.0.3, with pins for the fixes that arrive free

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report; do not improvise. Do not edit the batch `README.md`; the dispatcher maintains it.
>
> **Never use `git stash`** (one stash is shared by every worktree of this repo).
>
> **Port rule**: this lane's Playwright port is **4441**. Prefix every Playwright command with `PW_PORT=4441`. Port 4198 belongs to the maintainer; never use or kill it. Never set `PW_REUSE_SERVER`.
>
> **Drift check (run first)**: `git diff --stat 97276f77..HEAD -- package.json pnpm-lock.yaml src/lib/__tests__/motionExportAllowlist.ts src/lib/utils/timelineFixes.spec.ts src/lib/index.spec.ts`
> Expected: no output. If any listed file changed, compare the "Current state" excerpts against the live code. On a mismatch, STOP.

## Status

- **Priority**: P0 (every other plan in the batch needs this tree)
- **Effort**: S to write, M to verify (the full e2e run takes about two hours)
- **Risk**: MEDIUM (one behaviour change inside the dependency: grouped WAAPI animations)
- **Depends on**: none
- **Wave**: 1
- **Category**: dependencies & migrations
- **Planned at**: commit `97276f77`, 2026-12-15

## Why this matters

`@humanspeak/svelte-motion` is a Svelte 5 port of Motion. It depends on `motion` and `motion-dom`, pinned to the same exact version (15.0.2 today). Upstream released 15.0.3 on 2026-12-11. From 15.0.0 on, our package's major.minor follows upstream and the patch is ours, so landing this batch publishes our 15.0.3.

Most of 15.0.3 reaches us through the dependency with no code change here. This plan moves the pins, keeps the public-export tripwire honest, and adds two regression tests for fixes that arrive free, so a later bump can't lose them without a red test.

What arrives through the pin (upstream `CHANGELOG.md`, `## [15.0.3] 2026-12-11`):

| Upstream entry | Upstream source | What this plan does |
| --- | --- | --- |
| `animate`: WAAPI animations are grouped where possible | `packages/motion-dom/src/animation/waapi/transforms/{TransformAnimation,groups,registry}.ts` | Full e2e run on Chromium and Firefox is the gate (Step 6) |
| `animate`: Stop playTo callbacks at the target when a timeline frame overshoots (#4175, `4d544bcac`) | `packages/framer-motion/src/animation/timeline/index.ts` | Pin tests (Step 1) |
| `frame`: Protect animation loop from thrown errors | `packages/motion-dom/src/frameloop/render-step.ts` | Pin test (Step 1) |
| `animate`: Unitless SVG values in Firefox now animate as `px` (#4159) | motion-dom style writer | Nothing here. Plan 003 removes our workaround. |
| `drag`, `layout` (×2), `Resize` entries | motion-dom drag / projection | Nothing here. Plans 006 and 007 add e2e pins. |

## Current state

Measured on a scratch checkout of `97276f77` on 2026-12-15.

### Pins

`package.json:150-155`:

```json
    "dependencies": {
        "acorn": "^8.18.0",
        "esm-env": "^1.2.2",
        "motion": "15.0.2",
        "motion-dom": "15.0.2"
    },
```

`package.json:3` is `"version": "15.0.2"`. **Do not change it.** The release workflow bumps the patch on merge, which publishes 15.0.3.

pnpm 12 ignores `--save-exact`, so edit the two pins by hand and run `pnpm install`. If your global `pnpm` can't switch to the pinned 12.6.0 (an `@pnpm/exe` verify error), use `npx -y pnpm@12.6.0` in place of `pnpm` for every command in this plan.

With the pins at 15.0.3, `git diff --stat` shows exactly:

```text
 package.json   |  4 ++--
 pnpm-lock.yaml | 30 +++++++++++++++---------------
```

The lockfile change covers `motion`, `motion-dom` and `framer-motion` (all three move to 15.0.3). `motion-utils` stays at 15.0.0; that is correct.

### What a bare 15.0.3 pin does to the checks

| Check | Result on bare 15.0.3 |
| --- | --- |
| `pnpm check` | 0 errors |
| `pnpm test:only` | 1 failed, 1882 passed. The one failure is the export tripwire below. |
| Full e2e | Stopped part-way: 601 passed, 1 skipped, 3 failed, out of about 2040 (Chromium only, through `e2e/motion/`; Firefox never ran). The 3 failures are machine-load noise (see "Known noise"). |

### The export tripwire

`src/lib/index.spec.ts:97-113` fails when `motion` exports a name that we neither re-export nor list in `MOTION_EXPORTS_NOT_REEXPORTED` (`src/lib/__tests__/motionExportAllowlist.ts`). It also fails on a stale allowlist entry.

15.0.3 adds two runtime exports and removes none:

- `createKeyframes` (`packages/motion-dom/src/animation/generators/keyframes.ts`)
- `createNumberMixer` (`packages/motion-dom/src/utils/mix/number.ts`)

Neither is in the CHANGELOG, in `packages/framer-motion/src/dom.ts`, or in any upstream doc. They leak through `motion` → `framer-motion/dom` → `export * from "motion-dom"`. **Allowlist both; re-export neither.**

The allowlist is grouped by bucket comments, alphabetical inside each group:

```ts
    // [c] Animation engine classes and helpers (JS/WAAPI animations, generators, transitions)
    'acceleratedValues',
    'adoptElement',
    …
    'calcGeneratorDuration',
    'colorProperties',
    'createGeneratorEasing',
```

`createKeyframes` goes in this group (~line 163), after `createGeneratorEasing`.

```ts
    // [c] Colour, mix, array and number utilities not yet re-exported
    'addUniqueItem',
    'getMixer',
```

`createNumberMixer` goes in this group (~line 332), between `addUniqueItem` and `getMixer`.

### Where the pin tests go

`src/lib/utils/timelineFixes.spec.ts` (142 lines) already pins timeline fixes that arrived with an earlier bump. Its header comment lists each fix with the upstream commit and test. Its imports:

```ts
import { motionValue } from 'motion'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MotionGlobalConfig, animate, processFrame } from '../index.js'
import { useAnimate } from './animate.svelte.js'
```

Each `describe` there starts with this `beforeEach` (the repo's Vitest setup uses fake timers, and jsdom has no `requestAnimationFrame` that advances):

```ts
    beforeEach(() => {
        vi.useRealTimers()
        ;(globalThis as never as { requestAnimationFrame: unknown }).requestAnimationFrame = (
            callback: FrameRequestCallback
        ) => setTimeout(() => callback(performance.now()), 16) as unknown as number
        ;(globalThis as never as { cancelAnimationFrame: unknown }).cancelAnimationFrame = (
            id: number
        ) => clearTimeout(id)
    })
```

There is no frameloop spec yet. Create `src/lib/utils/frameloopError.spec.ts`.

### Known noise

`e2e/layout/default-transition.spec.ts` asserts wall-clock durations (for example 420–530 ms). On a loaded machine (load average above ~15) it fails on **both** 15.0.2 and 15.0.3 with the same numbers (537–552 ms against a 530 ms bound; 400–422 ms against 380 ms). That was measured side by side on 2026-12-15, six repeats each. It is not a 15.0.3 regression. `e2e/layout/velocity.spec.ts:230` ("A layout spring with a duration ends on time") failed once in the same loaded run and passed 3 of 3 alone on 15.0.3. If either fails for you, rerun it alone on a quiet machine before treating it as real:

`PW_PORT=4441 pnpm exec playwright test e2e/layout/default-transition.spec.ts --project=chromium --repeat-each=3`

## Commands you will need

| Purpose | Command | Expected on success |
| --- | --- | --- |
| Install | `pnpm install` | exit 0 |
| Typecheck | `pnpm check` | 0 errors (warnings are pre-existing) |
| Unit, no coverage | `pnpm test:only` | all pass |
| One spec | `pnpm vitest run <path>` | pass |
| Full e2e | `PW_PORT=4441 pnpm exec playwright test --reporter=list` | 0 failed (about 2040 tests, Chromium then Firefox, about two hours) |
| Lint/format | `trunk fmt <files>` then `trunk check <files>` | no new issues |

Never run `bun test`. Never run prettier or eslint directly; Trunk is the authority.

## Scope

**In scope**:

- `package.json` (the two pins only), `pnpm-lock.yaml`
- `src/lib/__tests__/motionExportAllowlist.ts` (two added lines)
- `src/lib/utils/timelineFixes.spec.ts` (header comment, one import, one new `describe`)
- `src/lib/utils/frameloopError.spec.ts` (create)
- `.changeset/motion-15-0-3.md` (create)

**Out of scope** (other plans own them; do not touch even if you think they are related):

- `"version"` in `package.json`
- `src/lib/utils/svg.ts`, `visualElementCore.ts`, `animateValue.ts`, `effects.ts` (plan 003)
- `src/lib/html/_MotionContainer.svelte` (plans 002, 005)
- `src/lib/m.ts` (plan 004)
- anything under `src/routes/`, `e2e/`, `docs/`
- `src/lib/index.ts`: do not re-export `createKeyframes` or `createNumberMixer`

## Git workflow

- Branch: `lane/1503-bump`, cut from the batch's wave-0 SHA (see the batch README).
- Conventional commits, in this order: `test: pin the 15.0.3 playTo and frameloop fixes` (red), then `chore(deps): pin motion and motion-dom to 15.0.3`.
- Do not push or open a PR.

## Steps

### Step 1: Write the pin tests and watch them fail on 15.0.2

Do this **before** touching `package.json`.

**1a.** In `src/lib/utils/timelineFixes.spec.ts`:

- Add `import { frame } from 'motion-dom'` above the `vitest` import.
- Append this entry to the header comment's list, and change the comment's first sentence so it no longer says the file is only about 14.10.1 (for example "Regression pins for timeline fixes that arrive with a Motion bump"):

```text
 * - `4d544bcac` (15.0.3, #4175): `playTo()` stops dispatching markers at its
 *   target when a frame overshoots it. Upstream tests:
 *   `packages/framer-motion/src/animation/timeline/__tests__/timeline.test.ts`
 *   "playTo() only fires markers up to its target from %f" and
 *   "playTo() respects an earlier pause and stops at its target on resume".
```

- Append this `describe` at the end of the file:

```ts
describe('Motion 15.0.3 timeline playTo stops at its target', () => {
    const nextFrame = () => new Promise<void>((resolve) => frame.postRender(() => resolve()))
    const paused = { defaultTransition: { ease: 'linear' as const }, autoplay: false }

    beforeEach(() => {
        vi.useRealTimers()
        ;(globalThis as never as { requestAnimationFrame: unknown }).requestAnimationFrame = (
            callback: FrameRequestCallback
        ) => setTimeout(() => callback(performance.now()), 16) as unknown as number
        ;(globalThis as never as { cancelAnimationFrame: unknown }).cancelAnimationFrame = (
            id: number
        ) => clearTimeout(id)
    })

    it.each([0.498, 0.502])('only fires markers up to its target from %f', async (start) => {
        const tl = animate([[motionValue(0), 1, { duration: 1 }]], paused)
        const hits: number[] = []
        for (const time of [0.499, 0.5, 0.501]) tl.call(() => hits.push(time), time)
        tl.seek(start)
        tl.speed = 4
        tl.playTo(0.5)
        await nextFrame()
        await nextFrame()
        expect(hits).toEqual(start < 0.5 ? [0.499, 0.5] : [0.501, 0.5])
        expect(tl.state).toBe('paused')
        expect(tl.time).toBe(0.5)
    })

    it('respects an earlier pause and stops at its target on resume', async () => {
        const tl = animate([[motionValue(0), 1, { duration: 1 }]], paused)
        const later = vi.fn()
        tl.addPause(0.499)
        tl.call(later, 0.501)
        tl.seek(0.498)
        tl.speed = 4
        tl.playTo(0.5)
        await nextFrame()
        await nextFrame()
        expect(tl.time).toBeCloseTo(0.499, 5)
        tl.play()
        await nextFrame()
        await nextFrame()
        expect(tl.time).toBe(0.5)
        expect(later).not.toHaveBeenCalled()
    })
})
```

**1b.** Create `src/lib/utils/frameloopError.spec.ts`:

```ts
/**
 * Regression pin for a frameloop fix that arrives with Motion 15.0.3: a frame
 * callback that throws no longer leaves the loop marked as processing, so
 * later frames still run. The error is rethrown in a microtask.
 *
 * Upstream: `packages/motion-dom/src/frameloop/render-step.ts`. Upstream test:
 * `packages/motion-dom/src/frameloop/__tests__/throwing-callback.test.ts`
 * "isn't left processing, so the next frame runs".
 */
import { frame, frameData } from 'motion-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { processFrame } from '../index.js'

describe('Motion 15.0.3 frameloop survives a throwing callback', () => {
    beforeEach(() => vi.useRealTimers())
    afterEach(() => vi.restoreAllMocks())

    it("isn't left processing, so the next frame runs", async () => {
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0)
        const errors: unknown[] = []
        const original = globalThis.queueMicrotask
        globalThis.queueMicrotask = (callback) =>
            original(() => {
                try {
                    callback()
                } catch (error) {
                    errors.push(error)
                }
            })
        try {
            frame.update(() => {
                throw new Error('boom')
            })
            processFrame()
            expect(frameData.isProcessing).toBe(false)
            let hasRun = false
            frame.update(() => (hasRun = true))
            processFrame()
            expect(hasRun).toBe(true)
            await new Promise((resolve) => setTimeout(resolve))
            expect(errors).toHaveLength(1)
        } finally {
            globalThis.queueMicrotask = original
        }
    })
})
```

The `queueMicrotask` wrapper catches the rethrown error so it doesn't surface as an unhandled error in the Vitest run. The `try`/`finally` restores it even when an assertion fails.

**Verify (red, on 15.0.2)**: `pnpm vitest run src/lib/utils/timelineFixes.spec.ts src/lib/utils/frameloopError.spec.ts`

Expected: exactly **3 failed**, the rest pass. These were measured on 15.0.2:

- `only fires markers up to its target from 0.498` → `expected [ 0.499, 0.5, 0.501 ] to deeply equal [ 0.499, 0.5 ]`
- `respects an earlier pause and stops at its target on resume` → `expected "vi.fn()" to not be called at all, but actually been called 1 times`
- `isn't left processing, so the next frame runs` → `Error: boom` (thrown out of `processFrame()`)

`only fires markers up to its target from 0.502` passes on both versions. It guards the backward direction; keep it.

If a different set fails, STOP.

Commit: `test: pin the 15.0.3 playTo and frameloop fixes`.

### Step 2: Move the pins

Edit `package.json` by hand: `"motion": "15.0.3"`, `"motion-dom": "15.0.3"`. Run `pnpm install`.

**Verify**:

- `ls node_modules/.pnpm | grep -E '^(motion|motion-dom|framer-motion)@15'` → three lines, all `@15.0.3`.
- `git diff --stat -- package.json pnpm-lock.yaml` → `package.json | 4 ++--` and `pnpm-lock.yaml | 30 +++++++++++++++---------------`.
- `git diff pnpm-lock.yaml | grep '^[+-]' | grep -v '^[+-][+-]' | grep -vE 'motion|15\.0\.[23]|integrity|resolution'` → no output.

If the lockfile changes any package other than `motion`, `motion-dom` and `framer-motion`, STOP.

### Step 3: Confirm the pin tests are green

**Verify**: `pnpm vitest run src/lib/utils/timelineFixes.spec.ts src/lib/utils/frameloopError.spec.ts` → all pass.

### Step 4: Allowlist the two new exports

**Verify first (red)**: `pnpm vitest run src/lib/index.spec.ts` → 1 failed, with `motion exports that are neither re-exported nor allowlisted` and the array `[ 'createKeyframes', 'createNumberMixer' ]`. If the array holds any other name, STOP.

Add `'createKeyframes',` and `'createNumberMixer',` to `src/lib/__tests__/motionExportAllowlist.ts` at the places named in "Current state".

**Verify**: `pnpm vitest run src/lib/index.spec.ts` → all pass.

### Step 5: Changeset

Create `.changeset/motion-15-0-3.md`. Match the existing `.changeset/motion-15-0-2.md`:

```md
---
'@humanspeak/svelte-motion': patch
---

Upgrade `motion` and `motion-dom` to 15.0.3. Hardware-accelerated animations are grouped where possible. A timeline's `playTo()` no longer fires callbacks past its target when a frame overshoots it, and a frame callback that throws no longer stops every later animation frame.
```

### Step 6: Full gate

Run in this order. Each must pass before the next.

1. `pnpm check` → 0 errors.
2. `pnpm test:only` → 0 failed.
3. `trunk fmt` then `trunk check` on the files you changed → no new issues.
4. `git diff --check` → no output.
5. `PW_PORT=4441 pnpm exec playwright test --reporter=list` → 0 failed.

The e2e run is the gate for grouped WAAPI animations. That change alters how motion-dom builds the browser animations for transforms, so a regression would show as a transform ending at the wrong value, a wrong duration, or a wrong computed `transform` mid-animation.

For each e2e failure:

1. Rerun that one spec alone: `PW_PORT=4441 pnpm exec playwright test <spec> --project=<project> --repeat-each=3`.
2. If it passes alone, it was load noise (see "Known noise"). Record it in your report and move on.
3. If it still fails, check it against 15.0.2: `git stash` is forbidden, so use `git worktree add --detach ../svelte-motion-1503-compare <wave-0 SHA>`, `pnpm install` there, and run the same spec with `PW_PORT=4451`. Remove the worktree afterwards (`git worktree remove --force ../svelte-motion-1503-compare`).
4. If it fails on 15.0.3 and passes on 15.0.2, it is a real regression. STOP and report the spec, the assertion, both results, and the page under `src/routes/tests/` it drives. Do not loosen the test and do not patch library code.

Commit: `chore(deps): pin motion and motion-dom to 15.0.3`.

## Test plan

- New: one `describe` with three cases in `src/lib/utils/timelineFixes.spec.ts`; one new spec `src/lib/utils/frameloopError.spec.ts` with one case. Both are ports of upstream tests, named after them.
- Red first: Step 1 runs them against 15.0.2 and expects the three named failures.
- No new e2e. The existing suite covers grouped WAAPI animations; plans 006 and 007 add e2e pins for the drag and layout fixes.

## Done criteria

- [ ] `grep -n '"motion": "15.0.3"\|"motion-dom": "15.0.3"' package.json` → two lines.
- [ ] `grep -n '"version"' package.json` → `"version": "15.0.2"` (unchanged).
- [ ] `pnpm check` → 0 errors.
- [ ] `pnpm test:only` → 0 failed.
- [ ] `grep -c "createKeyframes\|createNumberMixer" src/lib/__tests__/motionExportAllowlist.ts` → `2`.
- [ ] `grep -c "createKeyframes\|createNumberMixer" src/lib/index.ts` → `0`.
- [ ] `test -f .changeset/motion-15-0-3.md && test -f src/lib/utils/frameloopError.spec.ts` → exit 0.
- [ ] Full e2e, Chromium and Firefox → 0 failed, or every failure shown to be load noise by a passing solo rerun, each one named in the report.
- [ ] `git status --short` shows only the in-scope files.

## STOP conditions

- The drift check prints anything and the excerpts no longer match.
- Step 1 fails with a different set of tests than the three named.
- `pnpm install` changes a lockfile entry outside `motion`, `motion-dom`, `framer-motion`.
- The export tripwire names anything besides `createKeyframes` and `createNumberMixer`.
- `pnpm check` reports any error after the pin.
- A unit test other than the export tripwire fails after the pin.
- An e2e spec fails on 15.0.3 and passes on 15.0.2 (Step 6, item 4).
- You find yourself wanting to edit a file under "Out of scope".

## Maintenance notes

- Upstream `main` already carries an unreleased follow-up to grouped WAAPI animations (the groups share a `WeakMap`). Expect a 15.0.4 soon; this plan's e2e gate is the template for it.
- The CHANGELOG lists an `AnimatePresence` fix ("Finish exits when the last pending consumer unmounts", #4176), but its commit `8547b940d` is on branch `codex/4176-presence-cleanup` and is **not** in the `v15.0.3` tag. Plan 005 pins our equivalent behaviour. Don't look for it in the dependency.
- `createKeyframes` and `createNumberMixer` are internal today. If upstream documents either, move it from the allowlist to a re-export; the tripwire's stale-entry check will tell you.
