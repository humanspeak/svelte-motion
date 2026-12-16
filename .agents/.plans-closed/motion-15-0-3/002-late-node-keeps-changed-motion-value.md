# Plan 002: A lazily created `m` node keeps a style motion value that changed before its features loaded

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report; do not improvise. Do not edit the batch `README.md`; the dispatcher maintains it.
>
> **Never use `git stash`** (one stash is shared by every worktree of this repo).
>
> **Port rule**: this lane's Playwright port is **4442**. Prefix every Playwright command with `PW_PORT=4442`. Port 4198 belongs to the maintainer; never use or kill it. Never set `PW_REUSE_SERVER`.
>
> **Drift check (run first)**: `git diff --stat 97276f77..HEAD -- src/lib/html/_MotionContainer.svelte src/lib/utils/visualElementCore.ts src/lib/components/featurelessM.spec.ts src/lib/components/__tests__/FeaturelessStyleProbe.svelte src/routes/+page.svelte docs/src/routes/docs/lazy-motion/+page.svx`
> Expected: only the changes plan 001 made (none of these files). If any listed file changed, compare the "Current state" excerpts against the live code. On a mismatch, STOP.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: MED (changes shipped behaviour of `m` components under an async `LazyMotion`)
- **Depends on**: none in code. It is scheduled in wave 2 so its lane starts from a tree that already has Motion 15.0.3 (plan 001).
- **Wave**: 2
- **Category**: bug
- **Planned at**: commit `97276f77`, 2026-12-15

## Why this matters

`@humanspeak/svelte-motion` is a Svelte 5 port of Motion (React `framer-motion`). An `m.div` inside `<LazyMotion features={asyncLoader}>` renders without an animation runtime until the loader resolves. When it resolves, the component creates its motion-dom `VisualElement` late.

Today, if the app changes a motion value bound through `style` (for example `x.set(200)`) while the loader is still pending, the late node **throws that change away** and resets the value to what it was at the first render. Upstream fixed this in Motion 15.0.3 (issue #4160, commit `61c3ef28e`): a value that changed since the first render is kept, and it wins over `initial`. We copied the old reset by hand, so the bump alone does not fix us.

## Current state

### Upstream's rule (Motion 15.0.3)

`~/Github/motion` at tag `v15.0.3`, `packages/motion-dom/src/render/VisualElement.ts`, in the constructor:

```ts
const { latestValues, motionValues } = visualState
// ...
for (const key in initialMotionValues) {
    const value = initialMotionValues[key]
    if (latestValues[key] !== undefined && isMotionValue(value)) {
        /**
         * A node made after the first render (features loaded
         * lazily) keeps a value that has changed since (#4160).
         */
        motionValues && value.get() !== motionValues[key]
            ? (latestValues[key] = value.get())
            : value.set(latestValues[key])
    }
}
```

`motionValues` is "the values of motion values given as props when latestValues was made" (`packages/motion-dom/src/render/types.ts`, `VisualState.motionValues`). React fills it in `packages/framer-motion/src/motion/utils/use-visual-state.ts` (`makeLatestValues`: `values[key] = rendered[key] = resolveMotionValue(motionValues[key])`).

Note the order upstream: `this.baseTarget = { ...latestValues }` runs at the top of the constructor, **before** this loop. So the kept value is written to `latestValues` only, not to `baseTarget`.

Upstream's tests, which this plan ports (`packages/framer-motion/src/motion/__tests__/lazy.test.tsx` @ v15.0.3, `describe("Lazy feature loading with a bound motion value")`):

1. "keeps a value changed before the features load": `style={{ x }}`, `x.set(200)` before the loader resolves → afterwards `x.get()` is `200` and the element's transform is `translateX(200px)`.
2. "still starts from initial when the value hasn't changed": `initial={{ x: 100 }} style={{ x }}`, no change → afterwards `x.get()` is `100`.
3. "a value changed before the features load wins over initial": `initial={{ x: 100 }} style={{ x }}`, `x.set(200)` before load → afterwards `x.get()` is `200`.

### Our code

We do **not** rely on motion-dom's constructor loop for style motion values, because we create the node without `style`. We mirror the loop by hand.

`src/lib/html/_MotionContainer.svelte` (about 4250 lines; read only around the cited lines):

- `:418-425` — `featurelessStyleValues`: the first-render snapshot of every style motion value (and forced key) of a component that started without features. It is `Record<string, string | number> | undefined`, made by `captureMotionStyleValues` (`src/lib/utils/style.ts:229`), which stores `value.get()` for each motion value. **This is our equivalent of upstream's `visualState.motionValues`.**
- `:1362-1376` — `featurelessLatestValues`: what `initial` / `animate` seed at the first render (no style keys).
- `:1415-1420` — inside `createNodes(late)`:

```ts
    const createNodes = (late: boolean) => {
        // Upstream order: the scraped style values first, then the `initial` /
        // `animate` targets over them (use-visual-state.ts:66-71 and on).
        const lateSeed = late
            ? { ...featurelessStyleValues, ...featurelessLatestValues }
            : undefined
```

- `:1491-1509` — the hand-written reset (this is the bug site):

```ts
        // The node is created without `style` (see above), so motion-dom's own
        // constructor reset never sees the style MotionValues. Mirror it here
        // (`render/VisualElement.ts:437-446`): each style MotionValue goes back
        // to its first-render value, and the first `node.update()` then binds it
        // and writes that value into `latestValues`. A `set()` made while the
        // `m` was featureless is lost, as upstream. `willChange` is left out,
        // as upstream does (`const { willChange, ...initialMotionValues }`).
        if (lateSeed) {
            const style = untrack(() => styleProp)
            if (style && typeof style === 'object') {
                for (const [key, value] of Object.entries(style)) {
                    if (key === 'willChange') continue
                    const first = lateSeed[key]
                    if (first !== undefined && isMotionValue(value)) value.set(first)
                }
            }
        }
```

- `:1408-1413` — the JSDoc of `createNodes` says a late node's "style MotionValues are reset to it, as upstream (`motion-dom` `render/VisualElement.ts:437-446`)".

`src/lib/utils/visualElementCore.ts:825-835` — the JSDoc of the `latestValues` option of `createMotionVisualElement` says "the VisualElement constructor resets each style MotionValue to that seed".

`src/lib/components/featurelessM.spec.ts:214-239` — the test that pins the old behaviour:

```ts
    // U8. Upstream `VisualElement.ts:437-446`: a node created late resets each
    // style MotionValue to the first-render `visualState` value.
    it('a late node starts style MotionValues from the first render, then follows them', async () => {
        const features = createDeferred<typeof domMax>()
        const { component } = render(FeaturelessStyleProbe, {
            props: { wrap: 'async', loader: async () => features.promise }
        })
        await flushTimers()
        const probe = component as unknown as StyleProbe
        probe.setX(50)
        await flushTimers()

        features.resolve(domMax)
        await flushTimers()
        await flushTimers()
        await flushTimers()

        const box = screen.getByTestId('box')
        expect(probe.getX()).toBe(0)
        expect(box.style.transform).not.toContain('50px')

        probe.setX(80)
        await flushTimers()

        expect(box.style.transform).toContain('80px')
    })
```

`src/lib/components/__tests__/FeaturelessStyleProbe.svelte` — the probe. It renders, inside an optional `LazyMotion`:

```svelte
{#snippet boxes()}
    <m.div data-testid="box" style={{ x, width }} />
    <m.div data-testid="forced" style={{ x: rawX }} />
    <m.div data-testid="will-change" style={{ willChange }} />
{/snippet}
```

and exports `setX`, `getX`, `setWillChange`, `getWillChange`. It has no way to pass `initial`.

`docs/src/routes/docs/lazy-motion/+page.svx:55-57` — the "Async loading" section. It does not mention motion values.

### Conventions

- TypeScript and Svelte 5 (runes). Arrow functions, not `function` declarations. Google-style JSDoc on exported functions.
- Comments cite upstream as `` `path` @ vX.Y.Z `` and say what upstream does. Match the existing comment style in the excerpts above.
- Human-reviewed test pages under `src/routes/tests/**` have a tester panel that renders only when the URL lacks `@isPlaywright=true`. Use the shared component `src/routes/tests/layout/_parity/TesterPanel.svelte`; see `src/routes/tests/reorder/keyboard-grid/+page.svelte:14-154` for how a page imports it, builds `steps: TesterStep[]`, and gates the live readout on `isTester`.
- e2e specs open pages with `?@isPlaywright=true` (see `e2e/lazy-motion/basic.spec.ts`).
- Changesets: one new markdown file in `.changeset/`, front matter `'@humanspeak/svelte-motion': patch`, then one short paragraph for users (see `.changeset/board-handoff-pointermove.md`).

## Commands you will need

| Purpose | Command | Expected on success |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile --config.engine-strict=false` | exit 0 |
| Typecheck | `pnpm check` | `0 ERRORS` (35 warnings are pre-existing) |
| One unit file | `pnpm exec vitest run src/lib/components/featurelessM.spec.ts` | all pass |
| All unit tests | `pnpm test:only` | all pass |
| One e2e file | `PW_PORT=4442 pnpm exec playwright test e2e/lazy-motion/async-motion-value.spec.ts` | all pass (Chromium and Firefox) |
| Format, lint | `trunk fmt <files>` then `trunk check <files>` | no new issues |

If the global `pnpm` cannot switch to 12.6.0, run every pnpm command as `npx -y pnpm@12.6.0 …`. Run `pnpm check` once before the first Vitest run on a fresh worktree (it generates `.svelte-kit/tsconfig.json`).

## Scope

**In scope** (the only files you may modify):

- `src/lib/html/_MotionContainer.svelte` — only the `if (lateSeed) { … }` block (~:1491-1509) and the `createNodes` JSDoc (~:1408-1413)
- `src/lib/utils/visualElementCore.ts` — only the JSDoc of the `latestValues` option (~:825-835)
- `src/lib/components/featurelessM.spec.ts`
- `src/lib/components/__tests__/FeaturelessStyleProbe.svelte`
- `src/routes/tests/lazy-motion/async-motion-value/+page.svelte` (create)
- `e2e/lazy-motion/async-motion-value.spec.ts` (create)
- `src/routes/+page.svelte` — one new link after the `/tests/lazy-motion/async` link
- `docs/src/routes/docs/lazy-motion/+page.svx` — one sentence in "Async loading"
- `.changeset/lazy-motion-value-kept.md` (create)

**Out of scope** (do NOT touch):

- The strict-mode block at `_MotionContainer.svelte:312-323`. Plan 005 owns it.
- The base-target seeding block right after the reset (`const { baseTarget } = node …`, ~:1510-1532). Upstream copies `latestValues` into `baseTarget` before its loop runs, so the kept value must not be written there.
- `src/lib/utils/style.ts` (`captureMotionStyleValues`, `freezeMotionStyle`). The snapshot is already correct.
- The `willChange` exemption. It stays.
- `package.json` (`"version"` and the Motion pins).

## Git workflow

- Branch: `lane/1503-lazy-value`, cut from `feat/motion-15.0.3` after plan 001 is merged.
- Conventional commits, for example `test(lazy-motion): pin the late-node motion value rule of Motion 15.0.3`, then `fix(lazy-motion): keep a style motion value changed before features load`.
- Do not push or open a PR. Never add PR labels.

## Steps

### Step 1: Write the failing tests

In `src/lib/components/__tests__/FeaturelessStyleProbe.svelte`:

- Add an optional prop `initialX?: number` with the JSDoc `/** An \`initial\` x for the first box. */`.
- Change the first box to `<m.div data-testid="box" initial={initialX === undefined ? undefined : { x: initialX }} style={{ x, width }} />`.

In `src/lib/components/featurelessM.spec.ts`, replace the U8 test (`:214-239`) with these three tests. Keep the helper names already used in the file (`createDeferred`, `flushTimers`, `StyleProbe`).

1. `'a late node keeps a style MotionValue changed before its bundle arrives'` — same body as the old U8 up to the assertions, then:
   - `expect(probe.getX()).toBe(50)`
   - `expect(box.style.transform).toContain('50px')`
   - then `probe.setX(80)`, flush, `expect(box.style.transform).toContain('80px')`.
2. `'a late node still starts from initial when the MotionValue has not changed'` — render with `initialX: 100`, do not call `setX`, resolve the features, flush three times, then `expect(probe.getX()).toBe(100)`.
3. `'a MotionValue changed before the bundle arrives wins over initial'` — render with `initialX: 100`, `probe.setX(200)`, resolve, flush three times, then `expect(probe.getX()).toBe(200)`.

Replace the `// U8.` comment with one that cites `` `packages/motion-dom/src/render/VisualElement.ts` constructor @ v15.0.3 (#4160) `` and upstream's test file `` `packages/framer-motion/src/motion/__tests__/lazy.test.tsx` ``.

**Verify**: `pnpm exec vitest run src/lib/components/featurelessM.spec.ts` → exactly **two** tests fail:
- test 1 with `expected +0 to be 50` (or equivalent: received `0`, expected `50`)
- test 3 with received `100`, expected `200`

Test 2 passes (it pins behaviour that must not change). If test 1 or 3 passes, or test 2 fails, STOP.

### Step 2: Apply upstream's rule

In `src/lib/html/_MotionContainer.svelte`, change the loop body inside `if (lateSeed) { … }` to upstream's rule. Target shape:

```ts
                for (const [key, value] of Object.entries(style)) {
                    if (key === 'willChange') continue
                    const first = lateSeed[key]
                    if (first === undefined || !isMotionValue(value)) continue
                    const current = value.get() as AnyResolvedKeyframe
                    // Changed since the first render: keep it (#4160).
                    if (current !== featurelessStyleValues?.[key]) node.latestValues[key] = current
                    else value.set(first)
                }
```

Notes:
- `featurelessStyleValues[key]` is the motion value's first-render value (upstream's `motionValues[key]`). `lateSeed[key]` may be the `initial` value instead (upstream's `latestValues[key]`). Compare against the first, reset to the second. Do not swap them.
- `node` is the VisualElement created a few lines above; `node.latestValues` is the object it renders from. `AnyResolvedKeyframe` is already imported in this file (it is used a few lines below).
- Rewrite the comment above the block: say a value that changed since the first render is kept and wins over `initial`, an unchanged one is reset to the seed, and cite `` `render/VisualElement.ts` constructor @ v15.0.3 (#4160) ``. Remove the sentence "A `set()` made while the `m` was featureless is lost, as upstream."
- Update the `createNodes` JSDoc (~:1408-1413) and the `latestValues` option JSDoc in `src/lib/utils/visualElementCore.ts` (~:825-835) the same way. Comments only in `visualElementCore.ts`.

**Verify**: `pnpm exec vitest run src/lib/components/featurelessM.spec.ts` → all pass, including the three tests from Step 1 and the existing `'a late node does not reset a willChange MotionValue'`.

### Step 3: Sign-off page and e2e

Create `src/routes/tests/lazy-motion/async-motion-value/+page.svelte`:

- An async `LazyMotion` whose loader waits `?delay=<ms>` (default 600), like `src/routes/tests/lazy-motion/async/+page.svelte`.
- Three `m.div` boxes, each 80px square, each with its own motion value from `useMotionValue(0)`:
  - `data-testid="kept"`: `style={{ x: a }}`. On mount (in `onMount`), call `a.set(200)`.
  - `data-testid="initial"`: `initial={{ x: 100 }} style={{ x: b }}`. Never set.
  - `data-testid="wins"`: `initial={{ x: 100 }} style={{ x: c }}`. On mount, call `c.set(200)`.
- A hidden readout the spec reads: `data-testid="values"` whose text is `` `${a.get()},${b.get()},${c.get()}` ``, refreshed from a `setInterval` every 50 ms (store the three numbers in `$state`). Add `data-testid="loaded"` that reads `true` once the loader has resolved (set a `$state` flag inside the loader, after the delay).
- A `TesterPanel` (hidden under `@isPlaywright=true`) with: what the page checks (two sentences), the steps ("Reload the page and wait about a second"), the expected result ("Boxes end at 200px, 100px, 200px"), and a live verdict per box: `KEPT` or `RESET` for the first, `INITIAL` or `WRONG` for the second, `WINS` or `RESET TO INITIAL` for the third. State in the panel that the current build is expected to pass.

Add a link in `src/routes/+page.svelte` directly after the `/tests/lazy-motion/async` list item, copying that item's markup, with the text `LazyMotion — a motion value changed before features load`.

Create `e2e/lazy-motion/async-motion-value.spec.ts`, modelled on `e2e/lazy-motion/basic.spec.ts`:

- `await page.goto('/tests/lazy-motion/async-motion-value?@isPlaywright=true')`
- wait for `data-testid="loaded"` to read `true`, then `expect.poll` the `values` text → `'200,100,200'`.
- Read each box's computed `transform` (`new DOMMatrixReadOnly(getComputedStyle(el).transform).m41`) → `200`, `100`, `200` (use `toBeCloseTo(…, 0)`).

**Verify**: `PW_PORT=4442 pnpm exec playwright test e2e/lazy-motion/async-motion-value.spec.ts` → passes in `chromium` and `firefox`.

### Step 4: Docs and changeset

- In `docs/src/routes/docs/lazy-motion/+page.svx`, section "Async loading", add one sentence after the existing paragraph: a motion value passed through `style` that changes while the bundle is loading keeps its new value once the bundle arrives, and it takes priority over `initial`.
- Create `.changeset/lazy-motion-value-kept.md` (patch) with one paragraph for users: an `m` component under an async `LazyMotion` no longer resets a `style` motion value that changed while the features were loading; matches Motion 15.0.3.

**Verify**: `git status --short` lists only in-scope files.

### Step 5: Full gate

Run, in order:

1. `pnpm check` → `0 ERRORS`
2. `pnpm test:only` → all pass
3. `PW_PORT=4442 pnpm exec playwright test e2e/lazy-motion` → all pass in both browsers
4. `git diff --name-only 97276f77..HEAD | xargs trunk fmt` then `git diff --name-only 97276f77..HEAD | xargs trunk check` → no new issues
5. `git diff --check` → no output

## Test plan

- **Red first**: Step 1's tests 1 and 3 fail on the current code with received `0` / `100` (the value was reset). They pass after Step 2.
- Test 2 and the existing `willChange` test are guards: they pass before and after.
- New e2e: `e2e/lazy-motion/async-motion-value.spec.ts` (one test, both browsers).
- Structural patterns: `src/lib/components/featurelessM.spec.ts` (unit), `e2e/lazy-motion/basic.spec.ts` (e2e).

## Done criteria

- [ ] `pnpm check` reports `0 ERRORS`
- [ ] `pnpm test:only` exits 0
- [ ] `src/lib/components/featurelessM.spec.ts` has the three tests of Step 1 and they pass; the old assertion `expect(probe.getX()).toBe(0)` is gone (`grep -n "getX()).toBe(0)" src/lib/components/featurelessM.spec.ts` → no match)
- [ ] `PW_PORT=4442 pnpm exec playwright test e2e/lazy-motion` exits 0
- [ ] `grep -n "is lost, as upstream" src/lib/html/_MotionContainer.svelte` → no match
- [ ] `git diff --name-only 97276f77..HEAD` lists only in-scope files (plus plan 001's files already on the branch)
- [ ] `.changeset/lazy-motion-value-kept.md` exists

## STOP conditions

Stop and report (do not improvise) if:

- The `if (lateSeed)` block or the U8 test does not match the excerpts above.
- Step 1 does not fail exactly as described (two red, one green).
- After Step 2, the first box's transform does not show the kept value, or any other test in `featurelessM.spec.ts` turns red. In particular `'a late node follows a raw forced key after its bundle arrives'` must stay green.
- Making the tests pass seems to need a change to `visualElementCore.ts` code (not comments), `style.ts`, or the base-target block.
- A verification fails twice after a reasonable fix attempt.

## Maintenance notes

- If a later change makes `createNodes` pass `style` to the VisualElement at creation, delete this hand-written loop and pass `motionValues: featurelessStyleValues` in `visualState` instead; motion-dom's constructor then applies the same rule.
- Reviewers: check that the comparison uses the first-render motion value (`featurelessStyleValues`), not the merged seed, and that `baseTarget` is untouched.
- Sign-off: the maintainer drives `/tests/lazy-motion/async-motion-value` against an upstream twin (React, Motion 15.0.3, same three boxes) before the PR. The dispatcher builds the twin.
