# Guard log: plan 009 (layout velocity from the last two frames)

## 2026-12-06: final, PASS (pending the full-suite flake check)
Executor: opus, lane `lane/1500-velocity`, snapshot `a3610530`.

### Reproduced by the guard
- Diff read. `progress = (current - prevFrameValue) / (updatedAt - prevUpdatedAt) || 0`, with `/1000` dropped, matching upstream `create-projection-node.ts` @ v15.0.0. The citations now point at v15.0.0 lines. The executor used `!` instead of upstream's `as any`; the NaN → 0 behaviour is the same.
- Merged tree: `pnpm test:only` 1862/1862, `pnpm check` 0 errors.

### Open item
- In the lane, each of the 2 e2e runs had 1 different failure, both timing tests of an uninterrupted layout animation where `edges` is false and the new formula doesn't run. The machine was at load 10–15 from other lanes, and `--repeat-each=5` passed 60/60. The full Chromium run on the merged tree, with no other lanes running, settles this.
