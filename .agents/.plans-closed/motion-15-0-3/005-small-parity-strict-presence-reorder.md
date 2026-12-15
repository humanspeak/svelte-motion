# Plan 005: Small Motion 15.0.3 parity items — strict-mode error text, a presence pin, a Reorder z-index pin

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report; do not improvise. Do not edit the batch `README.md`; the dispatcher maintains it.
>
> **Never use `git stash`** (one stash is shared by every worktree of this repo).
>
> This plan has no Playwright step. Never use or kill port 4198.
>
> **Drift check (run first)**: `git diff --stat 97276f77..HEAD -- src/lib/utils/motionKind.ts src/lib/utils/motionKind.spec.ts src/lib/components/LazyMotion.spec.ts src/lib/html/_MotionContainer.svelte src/lib/utils/usePresence.spec.ts src/lib/components/__tests__/PresenceHarness.svelte src/lib/components/Reorder/itemMotionValue.component.spec.ts src/lib/components/Reorder/__tests__/ItemMotionValueProbe.svelte`
> Expected: no output, or only plan 002's change to `_MotionContainer.svelte` around lines 1400-1510. If anything else changed, compare the "Current state" excerpts against the live code. On a mismatch, STOP.

## Status

- **Priority**: P3
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none in code. Scheduled in wave 2 so its lane has Motion 15.0.3 (plan 001). It shares `_MotionContainer.svelte` with plan 002 in a different region (line ~322 here, lines ~1400-1510 there); merge 002 first.
- **Wave**: 2
- **Category**: migration (upstream parity) and tests
- **Planned at**: commit `97276f77`, 2026-12-15

## Why this matters

`@humanspeak/svelte-motion` is a Svelte 5 port of Motion and follows upstream wherever the two differ. Motion 15.0.3 made three small changes in its React layer that touch code we wrote ourselves. One changes text a user sees; two are already true of our code and only need a test so a later change cannot lose them.

- **A. Strict-mode error text** (upstream #4177, commit `a8ca0bbcc`). A `motion` component inside `<LazyMotion strict>` throws in development. Upstream now throws a plain `Error` whose message ends `. See https://motion.dev/troubleshooting/lazy-strict-mode`. We already throw a plain `Error`, but with the older, longer ending.
- **B. An exit finishes when its last pending `usePresence` consumer unmounts** (upstream #4176, commit `8547b940d`). Our exit registry already does this; there is a registry-level test but no component-level one.
- **C. A `Reorder.Item` stays raised until both `x` and `y` are back at zero** (upstream commit `bd5027221`, new test in `Reorder/__tests__/index.test.tsx`). Our code already does this; our test covers only `x`.

## Current state

### A. Strict mode

Upstream, `packages/framer-motion/src/motion/index.tsx` @ v15.0.3, `useStrictMode`:

```ts
        if (configAndProps.ignoreStrict) {
            warnOnce(
                false,
                strictMessage + '. For Reorder, import it from "motion/react-m"',
                "lazy-strict-mode"
            )
        } else {
            // This check is already dev-only. Vite replaces NODE_ENV but
            // doesn't provide the process global that invariant checks.
            throw new Error(
                strictMessage +
                    ". See https://motion.dev/troubleshooting/lazy-strict-mode"
            )
        }
```

The warning path is unchanged upstream: `warnOnce(..., "lazy-strict-mode")` still appends `. For more information and steps for solving, visit https://motion.dev/troubleshooting/lazy-strict-mode` (`packages/motion-utils/src/format-error-message.ts`).

Ours, `src/lib/utils/motionKind.ts:76-97`:

```ts
/**
 * Upstream's strict-mode message, verbatim (`motion/index.tsx` `useStrictMode`).
 */
export const LAZY_STRICT_MESSAGE =
    'You have rendered a `motion` component within a `LazyMotion` component. This will break tree shaking. Import and render a `m` component instead'

/**
 * Appended to {@link LAZY_STRICT_MESSAGE} for the main `Reorder`, which renders
 * `motion` components (upstream: `'. For Reorder, import it from "motion/react-m"'`).
 */
export const REORDER_STRICT_HINT = '. For Reorder, import it from "@humanspeak/svelte-motion/m"'

/**
 * Appends upstream's troubleshooting link for the `lazy-strict-mode` code
 * (motion-utils `format-error-message.ts`).
 *
 * @param message - The strict-mode message.
 * @returns The message with the troubleshooting link appended.
 */
export function formatLazyStrictMessage(message: string): string {
    return `${message}. For more information and steps for solving, visit https://motion.dev/troubleshooting/lazy-strict-mode`
}
```

`src/lib/html/_MotionContainer.svelte:312-323`:

```ts
    // `<LazyMotion strict>`: a `motion` component inside defeats LazyMotion, so
    // in development it throws; the main `Reorder` (`ignoreStrict`) warns once
    // and names the `m` entry instead (Motion 14.7.1 `motion/index.tsx`
    // `useStrictMode`, #2094). Client-only like upstream. Upstream re-checks
    // every render; this runs once at component init, so a `strict` flip
    // after mount is not re-checked.
    // svelte-ignore state_referenced_locally
    if (DEV && BROWSER && motionKindProp === 'motion' && lazyMotion?.strict) {
        if (ignoreStrictProp)
            warnOnce(formatLazyStrictMessage(LAZY_STRICT_MESSAGE + REORDER_STRICT_HINT))
        else throw new Error(formatLazyStrictMessage(LAZY_STRICT_MESSAGE))
    }
```

The imports for these names are at `_MotionContainer.svelte:10-13`.

Tests today:
- `src/lib/utils/motionKind.spec.ts:103-112` (`describe('strict-mode messages')`) asserts the exact long text from `formatLazyStrictMessage`.
- `src/lib/components/LazyMotion.spec.ts:171-191` (`'throws when a motion component renders inside LazyMotion strict'`) asserts the thrown message contains the first sentence and that `message.split('\n')[0]` ends with `https://motion.dev/troubleshooting/lazy-strict-mode`. Svelte's dev build appends a component stack after a blank line, which is why the test looks at the first line only.

### B. Presence

Upstream, `packages/framer-motion/src/components/AnimatePresence/PresenceChild.tsx` on branch `codex/4176-presence-cleanup` (commit `8547b940d`; listed in the 15.0.3 CHANGELOG):

```ts
                return () => {
                    const pending = presenceChildren.get(childId) === false
                    presenceChildren.delete(childId)
                    pending &&
                        !isPresentRef.current &&
                        allComplete(presenceChildren) &&
                        onExitCompleteRef.current?.()
                }
```

Upstream's test (`AnimatePresence/__tests__/use-presence.test.tsx`, "Releases the child when the last pending consumer unmounts"): a page has one consumer that calls `safeToRemove()` as soon as it is not present, and two consumers that never call it. The page exits. Unmounting one pending consumer leaves the page mounted and `onExitComplete` not called. Unmounting the second releases the page and calls `onExitComplete` once.

Ours, `src/lib/utils/presenceExitRegistry.ts:50-64` — the unregister function already re-checks completion every time a participant leaves:

```ts
        return () => {
            if (node && popNode === node) popNode = undefined
            if (participants.get(id) !== participant) return
            participants.delete(id)
            checkComplete()
        }
```

`src/lib/utils/presenceExitRegistry.spec.ts:101-110` (`'releases when the final pending participant is disposed'`) covers the registry. Nothing covers it through real components.

Test harness to reuse — `src/lib/components/__tests__/PresenceHarness.svelte` renders `count` probes inside one `<PresenceChild {present}>`:

```svelte
<PresenceChild {present}>
    {#each { length: count }, index (index)}
        {#if shape}
            <PresenceShapeProbe />
        {:else if legacy}
            <LegacyPresenceProbe />
        {:else}
            <PresenceProbe />
        {/if}
    {/each}
</PresenceChild>
```

Each `PresenceProbe` (`src/lib/components/__tests__/PresenceProbe.svelte`) calls `usePresence()` once and renders `<div data-testid="probe" … onclick={() => safeToRemove?.()}>`. Clicking a probe completes that one participant. The spec that uses them is `src/lib/utils/usePresence.spec.ts` (`describe('inside PresenceChild')` starts at `:67`).

### C. Reorder z-index

Upstream's new test (`packages/framer-motion/src/components/Reorder/__tests__/index.test.tsx` @ v15.0.3, "raises an item until both supplied motion values return to zero"): `style={{ x, y }}`; z-index is `unset`; `x.set(-5)` → `1`; `y.set(8)` then `x.set(0)` → still `1`; `y.set(0)` → `unset`.

Ours, `src/lib/components/Reorder/Item.svelte:97-101`:

```ts
    const x = isMotionValue(initialStyle.x) ? initialStyle.x : useMotionValue(0)
    const y = isMotionValue(initialStyle.y) ? initialStyle.y : useMotionValue(0)
    const point = { x, y }

    const zIndex = useTransform([x, y], ([latestX, latestY]) => (latestX || latestY ? 1 : 'unset'))
```

`src/lib/components/Reorder/__tests__/ItemMotionValueProbe.svelte` takes only `x`:

```svelte
    let { x }: { x: RawMotionValue<number> } = $props()
…
    <Reorder.Item value={0} style={{ x }} data-testid="probe-item">zero</Reorder.Item>
```

`src/lib/components/Reorder/itemMotionValue.component.spec.ts` has one test, which sets `x` to 50 and back and checks `item.style.zIndex`. It waits with `await vi.advanceTimersByTimeAsync(…)`.

Upstream also replaced `useTransform` with `useCombineMotionValues` in `Reorder/Item.tsx` to shrink the lazy `Reorder` bundle. That is **not** ported: the behaviour is identical, and we have no `useCombineMotionValues`.

### Conventions

- Arrow functions for new code. Google-style JSDoc on exports, with `@param` / `@returns`.
- Comments cite upstream as `` `path` @ vX.Y.Z `` with the issue number.
- Changesets: `.changeset/<name>.md`, front matter `'@humanspeak/svelte-motion': patch`, one paragraph.

## Commands you will need

| Purpose | Command | Expected on success |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile --config.engine-strict=false` | exit 0 |
| Typecheck | `pnpm check` | `0 ERRORS` |
| One unit file | `pnpm exec vitest run <path>` | all pass |
| All unit tests | `pnpm test:only` | all pass |
| Format, lint | `trunk fmt <files>` then `trunk check <files>` | no new issues |

If the global `pnpm` cannot switch to 12.6.0, use `npx -y pnpm@12.6.0 …`. Run `pnpm check` once before the first Vitest run on a fresh worktree.

## Scope

**In scope**:

- `src/lib/utils/motionKind.ts`, `src/lib/utils/motionKind.spec.ts`
- `src/lib/html/_MotionContainer.svelte` — only the import list at `:10-13` and the strict block at `:312-323`
- `src/lib/components/LazyMotion.spec.ts` — only the test at `:171-191`
- `src/lib/utils/usePresence.spec.ts` — one new test
- `src/lib/components/Reorder/__tests__/ItemMotionValueProbe.svelte`, `src/lib/components/Reorder/itemMotionValue.component.spec.ts`
- `.changeset/lazy-strict-error-text.md` (create)

**Out of scope**:

- `src/lib/utils/presenceExitRegistry.ts`, `src/lib/components/PresenceChild.svelte`, `src/lib/utils/usePresence.svelte.ts`. Part B adds a test only. If the test fails, that is a finding: STOP.
- `src/lib/components/Reorder/Item.svelte`. Part C adds a test only.
- The warning path (`warnOnce(formatLazyStrictMessage(…))`) and `formatLazyStrictMessage` itself. Upstream's warning text did not change.
- `_MotionContainer.svelte` lines ~1400-1510 (plan 002).
- `docs/src/routes/docs/lazy-motion/+page.svx:85` quotes only the first sentence of the message, which does not change.

## Git workflow

- Branch: `lane/1503-parity`, cut from `feat/motion-15.0.3` after plan 001 is merged.
- Conventional commits, one per part, for example `fix(lazy-motion): match Motion 15.0.3's strict-mode error text`, `test(presence): pin exit release when the last pending consumer unmounts`, `test(reorder): pin z-index until both x and y return to zero`.
- Do not push or open a PR. Never add PR labels.

## Steps

### Step 1 (A): Failing tests for the error text

In `src/lib/utils/motionKind.spec.ts`, inside `describe('strict-mode messages')`, add a test `'the thrown error ends with the short link, as Motion 15.0.3'`:

```ts
        expect(formatLazyStrictError(LAZY_STRICT_MESSAGE)).toBe(
            'You have rendered a `motion` component within a `LazyMotion` component. This will break tree shaking. Import and render a `m` component instead. See https://motion.dev/troubleshooting/lazy-strict-mode'
        )
```

and import `formatLazyStrictError` from `./motionKind`. Leave the existing test for `formatLazyStrictMessage` as it is (the warning path still uses it).

In `src/lib/components/LazyMotion.spec.ts`, in `'throws when a motion component renders inside LazyMotion strict'`, add after the existing `endsWith` assertion:

```ts
        expect(message.split('\n')[0]).toBe(
            'You have rendered a `motion` component within a `LazyMotion` component. This will break tree shaking. Import and render a `m` component instead. See https://motion.dev/troubleshooting/lazy-strict-mode'
        )
```

Update that test's leading comment to cite `` `motion/index.tsx` `useStrictMode` @ v15.0.3 (#4177): a plain `Error` ``.

**Verify**: `pnpm exec vitest run src/lib/utils/motionKind.spec.ts src/lib/components/LazyMotion.spec.ts` → the new `motionKind.spec.ts` test fails (`formatLazyStrictError is not a function`), and the `LazyMotion.spec.ts` test fails with the received message ending `For more information and steps for solving, visit https://motion.dev/troubleshooting/lazy-strict-mode`.

### Step 2 (A): Change the thrown text

In `src/lib/utils/motionKind.ts`, add after `formatLazyStrictMessage`:

```ts
/**
 * The message of the error thrown for a `motion` component inside
 * `<LazyMotion strict>` (`motion/index.tsx` `useStrictMode` @ v15.0.3, #4177).
 * Upstream throws a plain `Error` here, so the link has its own short form.
 *
 * @param message - The strict-mode message.
 * @returns The message with the short troubleshooting link appended.
 */
export const formatLazyStrictError = (message: string): string =>
    `${message}. See https://motion.dev/troubleshooting/lazy-strict-mode`
```

In `src/lib/html/_MotionContainer.svelte`: add `formatLazyStrictError` to the import from `$lib/utils/motionKind` (keep the list alphabetical), and change the throw to `else throw new Error(formatLazyStrictError(LAZY_STRICT_MESSAGE))`. In the comment above the block, change `(Motion 14.7.1 … #2094)` to also cite `@ v15.0.3, #4177` for the thrown text. Change nothing else in the file.

**Verify**: `pnpm exec vitest run src/lib/utils/motionKind.spec.ts src/lib/components/LazyMotion.spec.ts` → all pass.

### Step 3 (B): Pin the presence release

In `src/lib/utils/usePresence.spec.ts`, inside `describe('inside PresenceChild')`, add a test `'releases the wrapper when the last pending consumer unmounts (Motion 15.0.3, #4176)'`:

1. `const { rerender } = render(PresenceHarness, { props: { present: true, count: 3 } })`.
2. `await rerender({ present: false, count: 3 })`, `await tick()`. Three probes are still rendered (`screen.getAllByTestId('probe')` has length 3).
3. Click the first probe (`screen.getAllByTestId('probe')[0].click()`), `await tick()`. It has completed; two are pending. Still 3 probes.
4. `await rerender({ present: false, count: 2 })`, `await tick()`. One pending consumer unmounted, one is left. `screen.getAllByTestId('probe')` has length 2 (the wrapper is still held).
5. `await rerender({ present: false, count: 1 })`, `await tick()`. The last pending consumer unmounted. `screen.queryAllByTestId('probe')` has length 0 (the wrapper left).

Add a comment citing upstream's test name and file from "Current state".

**Verify**: `pnpm exec vitest run src/lib/utils/usePresence.spec.ts` → all pass, including the new test.

This test is expected to pass on the first run: it pins behaviour our registry already has. **If it fails, do not change library code. STOP and report** which step's assertion failed and the received value.

To prove the test can fail, temporarily change step 5's expected length from `0` to `1`, run it, confirm it fails, and restore `0`.

### Step 4 (C): Pin the Reorder z-index rule

In `src/lib/components/Reorder/__tests__/ItemMotionValueProbe.svelte`, add an optional `y` prop of the same type and pass it only when given:

```svelte
    let { x, y }: { x: RawMotionValue<number>; y?: RawMotionValue<number> } = $props()
…
    <Reorder.Item value={0} style={y ? { x, y } : { x }} data-testid="probe-item">zero</Reorder.Item>
```

In `src/lib/components/Reorder/itemMotionValue.component.spec.ts`, add a second test `'stays raised until both x and y return to zero'`, using the same waits as the existing test:

1. `x = motionValue(0)`, `y = motionValue(0)`; render with both; `await vi.advanceTimersByTimeAsync(1000)`; z-index is `'unset'`.
2. `x.set(-5)`; advance 500 ms; z-index is `'1'`.
3. `y.set(8)`; `x.set(0)`; advance 500 ms; z-index is still `'1'`.
4. `y.set(0)`; advance 500 ms; z-index is `'unset'`.

Cite upstream's test ("raises an item until both supplied motion values return to zero", `Reorder/__tests__/index.test.tsx` @ v15.0.3) in a comment.

**Verify**: `pnpm exec vitest run src/lib/components/Reorder/itemMotionValue.component.spec.ts` → both tests pass.

Expected to pass on the first run. **If it fails, do not change `Item.svelte`. STOP and report.** Prove the test can fail by temporarily changing step 3's expectation to `'unset'`, then restore it.

### Step 5: Changeset and full gate

Create `.changeset/lazy-strict-error-text.md` (patch): one sentence — the development error for a `motion` component inside `<LazyMotion strict>` now ends with the short link `See https://motion.dev/troubleshooting/lazy-strict-mode`, as in Motion 15.0.3.

Then:

1. `pnpm check` → `0 ERRORS`
2. `pnpm test:only` → all pass
3. `git diff --name-only 97276f77..HEAD | xargs trunk fmt`, then the same list through `xargs trunk check` → no new issues
4. `git diff --check` → no output

## Test plan

- **A** is a behaviour change with a red-first test: Step 1's two assertions fail on the current code (old long ending) and pass after Step 2.
- **B** and **C** are pins of behaviour that already holds, so they cannot be red against current code. Each is proven able to fail by a temporary wrong expectation (Steps 3 and 4). If either is red on the first run, it has found a real divergence and the plan stops.
- No e2e: none of the three has a browser-only surface. The strict error is already covered in a browser by `e2e/lazy-motion/reorder-strict.spec.ts`, which this plan does not change.

## Done criteria

- [ ] `grep -n "formatLazyStrictError" src/lib/utils/motionKind.ts src/lib/html/_MotionContainer.svelte` → the export, the import and the throw
- [ ] `grep -n "throw new Error(formatLazyStrictMessage" src/lib/html/_MotionContainer.svelte` → no match
- [ ] `grep -n "warnOnce(formatLazyStrictMessage" src/lib/html/_MotionContainer.svelte` → one match (the warning path is unchanged)
- [ ] `pnpm check` reports `0 ERRORS`; `pnpm test:only` exits 0
- [ ] `git diff --stat 97276f77..HEAD -- src/lib/utils/presenceExitRegistry.ts src/lib/components/PresenceChild.svelte src/lib/components/Reorder/Item.svelte` → no output
- [ ] `.changeset/lazy-strict-error-text.md` exists
- [ ] Only in-scope files are modified

## STOP conditions

- The strict block or `motionKind.ts` does not match the excerpts.
- The presence test (Step 3) or the Reorder test (Step 4) fails on its first honest run.
- `e2e/lazy-motion/reorder-strict.spec.ts` or any other spec asserts the old long ending for the **thrown** error (`grep -rn "For more information and steps" e2e src` should show only `motionKind.ts`, `motionKind.spec.ts`). If another file asserts it for the throw, STOP.
- A verification fails twice after a reasonable fix attempt.

## Maintenance notes

- The thrown error and the warning now end differently on purpose; that is upstream's state at v15.0.3. Do not "unify" them.
- Upstream's #4176 fix is in the 15.0.3 CHANGELOG, but its commit is not an ancestor of the `v15.0.3` tag. If a later upstream release changes `PresenceChild.tsx` again, re-read it against `presenceExitRegistry.ts`.
- Deferred: porting `useCombineMotionValues` for `Reorder.Item`'s z-index (bundle size only, identical behaviour).
