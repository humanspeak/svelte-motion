import { domAnimation } from './domAnimation'
import type { FeatureBundle } from './index'

/**
 * DOM drag feature bundle: animations, gestures, pan, and drag, without
 * layout animations. Use `domMax` when combining `drag` with `layout`,
 * `layoutId`, `layoutScroll`, or `Reorder`.
 */
export const domDrag: FeatureBundle = {
    ...domAnimation,
    drag: true
}
