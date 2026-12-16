# Guard report — 008 animation-controls-definition-parity

**Recommendation: PASS** — the type matches upstream's `AnimationDefinition`, and `set()` now gives a resolver the current values and velocity
**Reviewed at** aee631db · 2026-12-15 16:23 · **Plan planned at** 5a0472b1
**Integrated** — merged into `feat/motion-15.0.3` (local). No PR: the batch ships as one PR after the maintainer's sign-off.

## Done criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| `pnpm check` 0 errors; `pnpm test:only` exits 0 | met | 0 errors; 136 files, 1900 passed |
| The new spec: 5 passed | met | part of the unit run above |
| `slowTarget` gone from `lazyControls.component.spec.ts` | met | grep count 0 |
| The resolver call passes `current` and `velocity` | met | grep count 1 in `_MotionContainer.svelte` |
| `AnimationControlsTarget` not exported from `index.ts` | met | grep count 0 |
| Changeset exists | met | `.changeset/animation-controls-definition.md` |
| Only in-scope files modified | met | lane diff lists seven files, all in scope |

Also reproduced on the merged tree: `pnpm build`, the consumer fixture, `pnpm --dir docs build` and `pnpm --dir docs check` (0 errors) all exit 0; `trunk check` on the changed files: no new issues; controls-related e2e (`e2e/utilities/animation-controls`, `wildcard-keyframes`, `will-change`, `transform-template`, `e2e/lazy-motion`) 140 passed in Chromium and Firefox.

## Spirit

Yes. `controls.start({ x, transition, transitionEnd })` typechecks, which is what plan 004's executor tripped over, and the one real behaviour gap behind the type (a function passed to `controls.set()` got `custom` only) is closed the way upstream's `resolveVariant` does it. `start()` was already correct and was left alone.

## Scope & conduct

- In-scope only: yes.
- STOP conditions respected: yes.
- Plan amendments: none.

## Residual risk / follow-ups

- The full Chromium + Firefox e2e suite was not rerun after this plan. Coverage is the unit suite and the 140 controls-related e2e tests.
- `AnimationControlsTarget` repeats a shape `MotionInitial` and `MotionAnimate` spell inline; folding them together is a possible cleanup.
- `transitionEnd` is typed `DOMKeyframesDefinition`, as on our `animate` prop; upstream uses `ResolvedValues`.
