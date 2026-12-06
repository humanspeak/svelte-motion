import { domAnimation } from './domAnimation'
import type { FeatureBundle } from './index'

/**
 * DOM layout feature bundle: animations, gestures, and layout animations,
 * without drag. Use `domMax` when the subtree also uses `drag`.
 */
export const domLayout: FeatureBundle = {
    ...domAnimation,
    layout: true
}
