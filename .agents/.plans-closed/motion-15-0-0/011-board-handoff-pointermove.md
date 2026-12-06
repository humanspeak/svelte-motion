# Plan 011: Reorder.Board keeps the pointermove made during a group handoff

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving on. If a "STOP condition" occurs, stop and report. Do not edit the batch `README.md`.
>
> **Never use `git stash`.** **Port**: `PW_PORT=4411`. Never use or kill port 4198. Never set `PW_REUSE_SERVER`.
>
> **Drift check (run first)**: `git diff --stat 13ba0922..HEAD -- src/lib/components/Reorder/board.ts`, then confirm `receive` still matches the description below.
>
> **Revision 2026-12-06**: drift baseline filled in as `13ba0922`, where `feat/motion-15.0.0` has plans 001, 002, 003, 004, 007 and 008 merged. On that tree `pnpm check` gives 0 errors and `pnpm test:only` passes 1835/1835. Reorder and drag work again: plan 007's root cause was the MOUNT effect tracking bound MotionValues, fixed with `untrack` in `_MotionContainer.svelte`. Plans 006 (PresenceChild `inert`) and 010 (test regexes) are still running in parallel and don't touch this plan's files.

## Status

- **Priority**: P2
- **Effort**: S–M
- **Risk**: MED (cross-group drag handoff)
- **Depends on**: 007 (it edits Reorder code and must make basic Reorder work first)
- **Wave**: 3
- **Category**: migration / bug
- **Planned at**: commit `96b88888`, 2026-12-04; re-baselined at `13ba0922` on 2026-12-06

## Why this matters

Motion 15.0.0 CHANGELOG: "`Reorder`: Drag missing a `pointermove` made during a handoff." Upstream commit `6f20d764b` "Fix Reorder.Board drag missing a pointermove made during a group handoff". When an item moves to another group mid-drag, a pointermove that arrives during the handoff was lost or applied to the item that just left: the item lags the pointer and edge auto-scroll stalls.

Upstream, `packages/framer-motion/src/components/Reorder/Board.tsx` @v15:
- ~:376: the old controls' pan session is ended (`session.end()`) before the `microtask.read` that performs the handoff;
- ~:429-433: the new controls replay the last move: `nextControls.panSession.handlePointerMove(session.lastMoveEvent)` (guarded).

`PanSession.lastMoveEvent` and `handlePointerMove` became public in motion-dom 15 (`packages/motion-dom/src/gestures/pan/PanSession.ts` @v15). Read the full commit: `git -C ~/Github/motion show 6f20d764b`.

## Current state

`src/lib/components/Reorder/board.ts:~334-420` (`receive` and the handoff around `elementDragControls.get(...)` at ~:338) does neither step. Upstream's test for this: in `git -C ~/Github/motion show 6f20d764b --stat` (Board tests and the `Reorder.Board` scrolling Playwright spec).

## Commands you will need

| Purpose | Command | Expected |
| --- | --- | --- |
| Unit | `pnpm vitest run src/lib/components/Reorder` | pass |
| e2e | `PW_PORT=4411 pnpm exec playwright test --project=chromium e2e/reorder/board.spec.ts` | pass |
| Firefox | same, `--project=firefox` | pass |

## Scope

**In scope**: `src/lib/components/Reorder/board.ts` (`receive` / handoff only), `src/lib/components/Reorder/board.component.spec.ts`, `e2e/reorder/board.spec.ts` (new test), `.changeset/board-handoff-pointermove.md`.

**Out of scope**: other Reorder files, drag controls.

## Steps

### Step 1: Red test

Port upstream's test from `6f20d764b` to `board.component.spec.ts` (and/or an e2e in `board.spec.ts`): dispatch a pointermove that lands during the handoff (between the group change and the next frame) and assert the item ends under the pointer in the new group.

**Verify**: FAILS on the plan-007 tree (item short of the pointer by the dropped move).

### Step 2: Port

End the old session before the handoff read, and replay `lastMoveEvent` on the new controls' `panSession`, as upstream. Comment cites `Board.tsx` @ v15.0.0.

**Verify**: Step 1 passes; unit and e2e commands pass in both browsers.

## Test plan

Red-first: Step 1.

## Done criteria

- [ ] `grep -n "lastMoveEvent" src/lib/components/Reorder/board.ts` → match
- [ ] Commands pass; only in-scope files changed

## STOP conditions

- `lastMoveEvent` / `handlePointerMove` aren't public on motion-dom 15's `PanSession` type.
- Plan 007 isn't merged, or `e2e/reorder/board.spec.ts` fails before your change for reasons other than this bug.

## Maintenance notes

- If upstream reworks the Board handoff again, diff `Board.tsx` against this function first.
