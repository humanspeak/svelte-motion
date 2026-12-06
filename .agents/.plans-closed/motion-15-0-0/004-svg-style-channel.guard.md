# Guard log: plan 004 (SVG style channel)

## 2026-12-06: final, PASS (with recorded deviations)
Executor: opus, lane `lane/1500-svg`, snapshot `ed2a6f28`.

### Reproduced by the guard
- Unit (`svg.spec.ts`, `visualElementCore.spec.ts`, `src/lib/html`): 254/254 passed, including the 2 previously red SVG tests.
- `pnpm check`: 0 errors.
- Plan e2e command (Chromium, port 4404): 50 passed, 1 skipped.
- Diff read in `_MotionContainer.svelte`:
  - The style slot keeps style-routed keys and reads the new ones `untrack`ed.
  - First render and SSR go through `buildSVGFirstRenderProps` (`buildVisualProps(getSVGRender…)`), built once as upstream memoises it.
  - The removed helpers are gone.

### Deviations (accepted)
- **Step 1 never went red.** The node rewrites every key on each props change, so Svelte's `cssText` erase is repaired before paint. The plan's predicted failure mode did not exist. The tests stay as regression guards, and the change is upstream parity.
- **SSR `x="10"` → `x="10px"`.** This is upstream's rule (`x` has a px value type). The one assertion was widened.
- **Firefox (via a scratch config, since `main` has none):** 6 failures, 4 of them already failing on the baseline. Motion 15 writes a unitless `style.cx`, which Firefox rejects; this is an upstream Motion 15 bug (`numberValueTypes` has no `cx`). Two of the new tests fail in Firefox for the same reason. **Follow-up:** decide whether to report this upstream or skip those tests in Firefox once #521 adds the Firefox project.
