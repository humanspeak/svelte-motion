# Guard log: plan 002 (useScroll `bind: bindAccelerate`)

## 2026-12-06: final, PASS
Executor: opus, lane `lane/1500-scroll`, snapshot `a4c402b9`, merged into `feat/motion-15.0.0` with a merge commit.

### Reproduced by the guard
- Diff: 3 files, all in scope. The runtime change is one property plus the import (`scroll.svelte.ts:~150`), matching upstream `use-scroll.ts`.
- `vitest run scroll.svelte.spec.ts`: 33/33 passed. The new test asserts `accelerate.bind === bindAccelerate` on both axes.
- Plan e2e command (4 spec files, port 4402): 17/17 passed.

### Taken from the executor
- The red runs: unit 1 failed, e2e 3 failed at lines 24, 32 and 62.
