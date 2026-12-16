# Plan 008: Animation controls accept upstream's full definition (`transition`, `transitionEnd`, resolver arguments)

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report; do not improvise. Do not edit the batch `README.md`; the dispatcher maintains it.
>
> **Never use `git stash`** (one stash is shared by every worktree of this repo).
>
> **Port rule**: this lane's Playwright port is **4448**. Prefix every Playwright command with `PW_PORT=4448`. Port 4198 belongs to the maintainer; never use or kill it. Never set `PW_REUSE_SERVER`.
>
> **Drift check (run first)**: `git diff --stat 5a0472b1..HEAD -- src/lib/types.ts src/lib/html/_MotionContainer.svelte src/lib/components/lazyControls.component.spec.ts src/lib/utils/animationControls.svelte.ts docs/src/routes/docs/use-animation-controls/+page.svx`
> Expected: no output. If any listed file changed, compare the "Current state" excerpts against the live code. On a mismatch, STOP.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW (a type widening, plus two extra arguments passed to a resolver in `controls.set()`)
- **Depends on**: 004 (it simplifies a test 004 added). All of 001–007 are already merged in the lane's base.
- **Wave**: 3
- **Category**: correctness (upstream type and behaviour parity)
- **Planned at**: commit `5a0472b1`, 2026-12-15

## Why this matters

`@humanspeak/svelte-motion` is a Svelte 5 port of Motion and follows upstream wherever the two differ. Plan 004's executor found that this does not typecheck:

```ts
controls.start({ x: 20, transition: { duration: 60 } })
```

Upstream's controls take an `AnimationDefinition` (`~/Github/motion` @ `v15.0.3`, `packages/motion-dom/src/node/types.ts:29-63`):

```ts
export type AnimationDefinition =
    | VariantLabels
    | TargetAndTransition
    | TargetResolver

export type TargetAndTransition = Target & {
    transition?: Transition
    transitionEnd?: ResolvedValues
}

export type TargetResolver = (
    custom: any,
    current: ResolvedValues,
    velocity: ResolvedValues
) => TargetAndTransition | string
```

Ours (`src/lib/types.ts`) leaves out `transition`, `transitionEnd` and the resolver's `current` and `velocity` arguments. Measured on the base commit:

- **Types**: an inline `transition` or `transitionEnd` in `controls.start()` / `controls.set()` is a `pnpm check` error, and so is a resolver that declares `current` and `velocity`.
- **Runtime, `start()`**: already correct. It hands the definition to motion-dom's `animateVisualElement`, which honours `transition` and `transitionEnd` and calls a resolver with all three arguments.
- **Runtime, `set()`**: honours `transitionEnd`, but calls a resolver with `custom` only. `controls.set((custom, current) => ({ x: current.x + 1 }))` throws `TypeError: Cannot read properties of undefined (reading 'x')`. Upstream's `set` goes through `setTarget` → `resolveVariant`, which passes current values and velocities.

This plan widens the type to upstream's shape and fixes the `set()` resolver call. The sketch of exactly these changes was run: the five tests below went from 1 failed (plus 11 `pnpm check` errors) to all green with 0 errors.

## Current state

### The type

`src/lib/types.ts` imports (top of file):

```ts
import type { AnimationOptions, DOMKeyframesDefinition } from 'motion'
import type {
    DragConstraintsFunction,
    …
    ResolvedValues,
    …
} from 'motion-dom'
```

`:128-147`:

```ts
/**
 * Definition accepted by legacy animation controls.
 *
 * Mirrors Motion's `AnimationDefinition`: a keyframes object, a variant
 * label, an ordered list of variant labels, or a resolver function that
 * receives `custom` data.
 *
 * @example
 * ```ts
 * controls.start('visible')
 * controls.start(['visible', 'active'])
 * controls.start({ opacity: 1, x: 0 })
 * controls.start((custom) => ({ x: custom * 100 }))
 * ```
 */
export type AnimationControlsDefinition =
    | DOMKeyframesDefinition
    | string
    | string[]
    | ((custom: unknown) => DOMKeyframesDefinition | string)
```

The same file already spells the target-with-orchestration shape inline, twice, in `MotionInitial` (~:104-108) and `MotionAnimate` (~:254-257):

```ts
    | (DOMKeyframesDefinition & {
          transition?: AnimationOptions
          transitionEnd?: DOMKeyframesDefinition
      })
```

### The `set()` resolver call

`src/lib/html/_MotionContainer.svelte`, find with `grep -n "resolveAnimationControlsDefinition" src/lib/html/_MotionContainer.svelte` (a definition ~:1759 and one call ~:3903, plus mentions in comments):

```ts
    const resolveAnimationControlsDefinition = (
        definition: AnimationControlsDefinition
    ): DOMKeyframesDefinition | undefined => {
        const resolvedDefinition =
            typeof definition === 'function' ? definition(effectiveCustom) : definition
        if (typeof resolvedDefinition === 'string' || Array.isArray(resolvedDefinition)) {
            return resolveVariantList(variantsProp, resolvedDefinition, effectiveCustom)
        }
        return resolvedDefinition
    }
```

The call, inside the controls subscriber's `set` (a `$effect` where `const node = visualElement` is in scope and non-null):

```ts
            set: (definition) => {
                const resolved = resolveAnimationControlsDefinition(definition)
                if (!resolved) return
```

The file's `motion-dom` import list (~:30-52) has type imports in this form: `type AnyResolvedKeyframe,`, `type MotionNodeOptions,`, `type PointerEventOptions,`, `type PresenceContextProps,`, `type TargetAndTransition,`, `type Transition`. `visualElement` is declared ~:1328 as `let visualElement = $state.raw<ReturnType<typeof createMotionVisualElement> | null>(null)`.

How upstream builds the two arguments (`packages/motion-dom/src/render/utils/resolve-variants.ts` @ v15.0.3, `getValueState`): for every value on the visual element, `current[key] = value.get()` and `velocity[key] = value.getVelocity()`.

### The workaround plan 004 had to write

`src/lib/components/lazyControls.component.spec.ts:76-82`:

```ts
        // The override must win over the definition's own `transition`, as in
        // upstream. `AnimationControlsDefinition` does not list `transition`,
        // so the definition is built outside the call to skip the
        // excess-property check.
        const slowTarget = { x: 20, transition: { duration: 60 } }
        let settled = false
        void controls!.start(slowTarget, { duration: 0.01 }).then(() => {
```

### Conventions

- Arrow functions; Google-style JSDoc on exported types and functions.
- Comments cite upstream as `` `path` @ vX.Y.Z ``.
- Component tests: a probe under `src/lib/components/__tests__/`, a `*.component.spec.ts` beside it, `render` from `@testing-library/svelte`, fake timers, `flushTimers` from `$lib/__tests__/flushTimers`. `lazyControls.component.spec.ts` is the exemplar.
- Changesets: `.changeset/<name>.md`, front matter `'@humanspeak/svelte-motion': patch`, one paragraph.

## Commands you will need

| Purpose | Command | Expected on success |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` then `pnpm exec svelte-kit sync` | exit 0 |
| Typecheck | `pnpm check` | `0 ERRORS` (35 warnings are pre-existing) |
| One unit file | `pnpm exec vitest run <path>` | all pass |
| All unit tests | `pnpm test:only` | all pass |
| Controls e2e | `PW_PORT=4448 pnpm exec playwright test e2e/lazy-motion/m-controls.spec.ts -g controls` | pass in both browsers |
| Format, lint | `trunk fmt <files>` then `trunk check <files>` | no new issues |

Never run `bun test`. If the global `pnpm` cannot switch to 12.6.0, use `npx -y pnpm@12.6.0 …`.

## Scope

**In scope**:

- `src/lib/types.ts` — the `AnimationControlsDefinition` block only (a new non-exported helper type beside it is allowed, see Step 2)
- `src/lib/html/_MotionContainer.svelte` — only `resolveAnimationControlsDefinition`, its one call, and one added type import
- `src/lib/components/__tests__/ControlsDefinitionProbe.svelte` (create)
- `src/lib/components/controlsDefinition.component.spec.ts` (create)
- `src/lib/components/lazyControls.component.spec.ts` — only the lines shown in "The workaround plan 004 had to write"
- `docs/src/routes/docs/use-animation-controls/+page.svx`
- `.changeset/animation-controls-definition.md` (create)

**Out of scope**:

- `src/lib/utils/animationControls.svelte.ts` (it only forwards the definition), `src/lib/index.ts` (no new export), `MotionInitial` / `MotionAnimate` / `VariantTarget` in `types.ts`.
- The `start` branch of the controls subscriber, `resolveControlsRelatives`, and everything else in `_MotionContainer.svelte`.
- `package.json`, `e2e/**`, `src/routes/**`.

## Git workflow

- Branch: `lane/1503-controls-def`, already cut from `feat/motion-15.0.3`.
- Conventional commits: `test(controls): …` for Step 1 (it cannot pass the pre-commit svelte-check by design; `--no-verify` is allowed for that one commit only), then `fix(controls): …`, then docs.
- Do not push or open a PR. Never add PR labels.

## Steps

### Step 1: Write the failing tests

Create `src/lib/components/__tests__/ControlsDefinitionProbe.svelte`:

```svelte
<script lang="ts">
    import { motion, useAnimationControls, useMotionValue, type AnimationControls } from '$lib'

    type Props = {
        /** Receives the controls once the probe has mounted. */
        onReady: (controls: AnimationControls) => void
    }

    let { onReady }: Props = $props()

    const x = useMotionValue(0)
    /** Reads the box's style MotionValue `x`. */
    export const getX = () => x.get()

    const controls = useAnimationControls()

    $effect(() => {
        onReady(controls)
    })
</script>

<motion.div data-testid="box" animate={controls} style={{ x }} />
```

Create `src/lib/components/controlsDefinition.component.spec.ts`. Add a leading comment that names this plan's upstream source (`packages/motion-dom/src/node/types.ts` `AnimationDefinition` @ v15.0.3):

```ts
import type { AnimationControls } from '$lib'
import { flushTimers } from '$lib/__tests__/flushTimers'
import { render } from '@testing-library/svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ControlsDefinitionProbe from './__tests__/ControlsDefinitionProbe.svelte'

beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
        setTimeout(() => cb(0), 0)
        return 0 as unknown as number
    })
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
    )
})

afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

const mount = async () => {
    let controls: AnimationControls | undefined
    const { component } = render(ControlsDefinitionProbe, {
        props: { onReady: (next: AnimationControls) => (controls = next) }
    })
    await flushTimers()
    await flushTimers()
    return { controls: controls!, getX: (component as unknown as { getX: () => number }).getX }
}

const settle = async (promise: Promise<unknown>) => {
    let settled = false
    void promise.then(() => (settled = true))
    for (let i = 0; i < 20 && !settled; i++) await vi.advanceTimersByTimeAsync(50)
    return settled
}

describe('animation controls definitions', () => {
    it('start() takes a transition inside the definition', async () => {
        const { controls, getX } = await mount()
        expect(await settle(controls.start({ x: 20, transition: { duration: 0.01 } }))).toBe(true)
        expect(getX()).toBe(20)
    })

    it('start() applies transitionEnd once the animation completes', async () => {
        const { controls, getX } = await mount()
        expect(
            await settle(
                controls.start({ x: 20, transition: { duration: 0.01 }, transitionEnd: { x: 5 } })
            )
        ).toBe(true)
        expect(getX()).toBe(5)
    })

    it('set() applies transitionEnd on top of the target', async () => {
        const { controls, getX } = await mount()
        controls.set({ x: 20, transitionEnd: { x: 5 } })
        expect(getX()).toBe(5)
    })

    it('start() gives a resolver the current values and velocity', async () => {
        const { controls, getX } = await mount()
        controls.set({ x: 10 })
        const seen: unknown[] = []
        expect(
            await settle(
                controls.start((custom, current, velocity) => {
                    seen.push(current.x, velocity.x)
                    return { x: (current.x as number) + 1, transition: { duration: 0.01 } }
                })
            )
        ).toBe(true)
        expect(seen).toEqual([10, 0])
        expect(getX()).toBe(11)
    })

    it('set() gives a resolver the current values and velocity', async () => {
        const { controls, getX } = await mount()
        controls.set({ x: 10 })
        const seen: unknown[] = []
        controls.set((custom, current, velocity) => {
            seen.push(current.x, velocity.x)
            return { x: (current.x as number) + 1 }
        })
        expect(seen).toEqual([10, 0])
        expect(getX()).toBe(11)
    })
})
```

If the linter rejects the unused `custom` parameters, rename them `_custom`.

**Verify (red)**:

- `pnpm exec vitest run src/lib/components/controlsDefinition.component.spec.ts` → **1 failed, 4 passed**. The failure is `set() gives a resolver the current values and velocity` with `TypeError: Cannot read properties of undefined (reading 'x')`.
- `pnpm check` → **11 errors**, all in `controlsDefinition.component.spec.ts`: `'transition' does not exist in type …` (two), `'transitionEnd' does not exist in type …` (one), and for each of the two resolver tests one "not assignable to parameter of type 'AnimationControlsDefinition'" plus three "implicitly has an 'any' type".

If the unit result or the error list differs, STOP.

### Step 2: Widen the type

In `src/lib/types.ts`, replace the `AnimationControlsDefinition` block with a helper type and the widened definition. Write real JSDoc for the helper (what it is, upstream's `TargetAndTransition` as the source, an `@example`); do not export it from `src/lib/index.ts`.

```ts
export type AnimationControlsTarget = DOMKeyframesDefinition & {
    transition?: AnimationOptions
    transitionEnd?: DOMKeyframesDefinition
}

export type AnimationControlsDefinition =
    | AnimationControlsTarget
    | string
    | string[]
    | ((
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as upstream's `TargetResolver`
          custom: any,
          current: ResolvedValues,
          velocity: ResolvedValues
      ) => AnimationControlsTarget | string)
```

Update the JSDoc above `AnimationControlsDefinition`: it mirrors Motion's `AnimationDefinition` (`motion-dom/src/node/types.ts` @ v15.0.3); a target may carry `transition` and `transitionEnd`; a resolver receives `custom`, the element's current values and their velocities. Extend its `@example` with:

```ts
controls.start({ x: 100, transition: { duration: 0.2 }, transitionEnd: { display: 'none' } })
controls.start((custom, current) => ({ x: (current.x as number) + custom }))
```

`ResolvedValues` and `AnimationOptions` are already imported in this file.

**Verify**: `pnpm check` → errors remain only where the container calls the resolver with one argument (`_MotionContainer.svelte`, `Expected 3 arguments, but got 1`). The 11 spec errors are gone.

### Step 3: Give `set()`'s resolver the current values and velocity

In `src/lib/html/_MotionContainer.svelte`:

1. Add `type ResolvedValues,` to the `motion-dom` import list, after `type PresenceContextProps,`.
2. Replace `resolveAnimationControlsDefinition` with:

```ts
    /**
     * Resolves a controls definition for `controls.set()`. A resolver gets
     * `custom`, the node's current values and their velocities, as upstream's
     * `resolveVariant` passes them (`motion-dom`
     * `render/utils/resolve-variants.ts` `getValueState` @ v15.0.3).
     *
     * @param definition - The definition passed to `controls.set()`.
     * @param node - The component's VisualElement.
     * @returns The target to jump to, or `undefined` for an unknown label.
     */
    const resolveAnimationControlsDefinition = (
        definition: AnimationControlsDefinition,
        node: NonNullable<typeof visualElement>
    ): DOMKeyframesDefinition | undefined => {
        let resolvedDefinition: Exclude<AnimationControlsDefinition, (...args: never[]) => unknown>
        if (typeof definition === 'function') {
            const current: ResolvedValues = {}
            const velocity: ResolvedValues = {}
            node.values.forEach((value, key) => {
                current[key] = value.get()
                velocity[key] = value.getVelocity()
            })
            resolvedDefinition = definition(effectiveCustom, current, velocity)
        } else resolvedDefinition = definition
        if (typeof resolvedDefinition === 'string' || Array.isArray(resolvedDefinition)) {
            return resolveVariantList(variantsProp, resolvedDefinition, effectiveCustom)
        }
        return resolvedDefinition
    }
```

3. At the one call, pass the node: `const resolved = resolveAnimationControlsDefinition(definition, node)`.

**Verify**:

- `pnpm check` → `0 ERRORS`.
- `pnpm exec vitest run src/lib/components/controlsDefinition.component.spec.ts` → 5 passed.

If `pnpm check` reports an error anywhere else that this type change caused, and the fix is not in an in-scope file, STOP.

### Step 4: Remove plan 004's workaround

In `src/lib/components/lazyControls.component.spec.ts`, write the definition inline and shorten the comment to its first sentence:

```ts
        // The override must win over the definition's own `transition`, as in
        // upstream.
        let settled = false
        void controls!.start({ x: 20, transition: { duration: 60 } }, { duration: 0.01 }).then(() => {
            settled = true
        })
```

(let `trunk fmt` wrap the line.)

**Verify**: `pnpm exec vitest run src/lib/components/lazyControls.component.spec.ts` → 1 passed. `pnpm check` → `0 ERRORS`.

### Step 5: Docs and changeset

In `docs/src/routes/docs/use-animation-controls/+page.svx`:

- In "start vs set vs stop" (or directly after it), add a short subsection showing a definition with its own `transition` and `transitionEnd`, and one resolver that reads `current`. State that the second argument of `start()` overrides the definition's `transition`. Match the page's existing code-fence style.
- In "API Reference", extend the `start` and `set` bullets: a definition is a target (optionally with `transition` and `transitionEnd`), a variant label, a list of labels, or a function `(custom, current, velocity)` returning a target or a label.

Create `.changeset/animation-controls-definition.md` (patch): one paragraph — `controls.start()` and `controls.set()` now accept `transition` and `transitionEnd` inside the definition in TypeScript (they already worked at runtime), and a function definition receives the current values and velocities as its second and third arguments, in `set()` as well as `start()`, as in Motion.

### Step 6: Full gate

1. `pnpm check` → `0 ERRORS`
2. `pnpm test:only` → all pass
3. `PW_PORT=4448 pnpm exec playwright test e2e/lazy-motion/m-controls.spec.ts` → pass in both browsers
4. `pnpm build`, then `pnpm --dir docs build`, revert `docs/static/r/animated-tabs.json` (`git checkout -- docs/static/r/animated-tabs.json`), then `pnpm --dir docs check` → `0 ERRORS`
5. `trunk fmt` then `trunk check` on the changed files → no new issues
6. `git diff --check` → no output

## Test plan

- **Red first**: Step 1. One runtime failure (`set()` resolver) and 11 typecheck errors, both measured on the base commit.
- Four of the five tests pass at runtime before the fix; they pin behaviour `start()` and `set()` already have and are red only in `pnpm check`. That is expected: the gap for those is the type.
- Simplified: one call in `lazyControls.component.spec.ts`.

## Done criteria

- [ ] `pnpm check` reports `0 ERRORS`; `pnpm test:only` exits 0
- [ ] `pnpm exec vitest run src/lib/components/controlsDefinition.component.spec.ts` → 5 passed
- [ ] `grep -c "slowTarget" src/lib/components/lazyControls.component.spec.ts` → `0`
- [ ] `grep -c "definition(effectiveCustom, current, velocity)" src/lib/html/_MotionContainer.svelte` → `1`
- [ ] `grep -c "AnimationControlsTarget" src/lib/index.ts` → `0`
- [ ] `.changeset/animation-controls-definition.md` exists
- [ ] Only in-scope files are modified

## STOP conditions

- The drift check prints anything and the excerpts no longer match.
- Step 1's red results differ from the ones stated.
- The type change causes a `pnpm check` error in a file that is not in scope.
- Any existing unit test fails after Step 3.
- You find yourself wanting to change the `start` branch of the subscriber or `animationControls.svelte.ts`.

## Maintenance notes

- `AnimationControlsTarget` repeats a shape `MotionInitial` and `MotionAnimate` spell inline. Folding those onto it is a reasonable later cleanup; it is left out here to keep the diff to the controls.
- `transitionEnd` is typed `DOMKeyframesDefinition`, as on our `animate` prop, where upstream uses `ResolvedValues`.
- Reviewers: `start()` was not changed. The four tests that were green at runtime before the fix must still be green.
