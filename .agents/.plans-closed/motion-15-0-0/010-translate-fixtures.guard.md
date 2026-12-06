# Guard log: plan 010 (translate fixtures)

## 2026-12-05: PLAN AMENDED (with the maintainer)
- wrap-axis-x was dropped: it is a drag-output check, the same one upstream's issue-2255 makes.
- Step 1 was replaced with "log real projection output the old regex misses, then show the widened regex catches it". The executor's regexes were adopted.

## 2026-12-06: final, PASS
Executor: opus, lane `lane/1500-translate`, snapshot `4fd62387`.

### Reproduced by the guard
- Diff: 3 files, regexes and comments only, plus one copy word on a tester page. `projectionY` does not accept `translateY(`.
- `e2e/independent-transforms` plus `wrap-axis-x` (port 4410): 42/42 passed.

### Taken from the executor
- The blind spot, logged: the ancestor pack wrote `translate(-59.82px, 0px)` on 61 of 61 frames, and the old regex matched none of them. The sibling page's `translate3d` (z -80) wasn't blind, so it was left alone.
- With injected projection, the widened checks fail and the old ones pass.
