import type { IsValidProp } from '$lib/types'
import { isMotionValue } from 'motion-dom'

/**
 * Motion props with no shared prefix. Mirrors upstream's `validMotionProps`
 * (framer-motion `motion/utils/valid-prop.ts`).
 */
const validMotionProps = new Set<string>([
    'animate',
    'exit',
    'variants',
    'initial',
    'style',
    'values',
    'transition',
    'transformTemplate',
    'custom',
    'inherit',
    'onBeforeLayoutMeasure',
    'onAnimationStart',
    'onAnimationComplete',
    'onUpdate',
    'onDragStart',
    'onDrag',
    'onDragEnd',
    'onMeasureDragConstraints',
    'onDirectionLock',
    'onDragTransitionEnd',
    '_dragX',
    '_dragY',
    'onHoverStart',
    'onHoverEnd',
    'onViewportEnter',
    'onViewportLeave',
    'globalTapTarget',
    'tap',
    'propagate',
    'ignoreStrict',
    'viewport',
    'pinch'
])

/**
 * Check whether a prop name is a motion prop. A port of upstream's
 * `isValidMotionProp` (framer-motion `motion/utils/valid-prop.ts`).
 *
 * @param key The prop name to check.
 * @returns `true` when the name belongs to Motion rather than the DOM.
 *
 * @example
 * ```ts
 * isValidMotionProp('whileHover') // true
 * isValidMotionProp('draggable') // false
 * ```
 */
export const isValidMotionProp = (key: string): boolean =>
    key.startsWith('while') ||
    (key.startsWith('drag') && key !== 'draggable') ||
    key.startsWith('layout') ||
    key.startsWith('onTap') ||
    key.startsWith('onPan') ||
    key.startsWith('onLayout') ||
    validMotionProps.has(key)

/**
 * Whether a prop is forwarded to the DOM element. A port of upstream's
 * `shouldForward` (framer-motion `render/dom/utils/filter-props.ts:6-10`):
 * event listeners skip the validator, and a validator that returns `null` or
 * `undefined` falls back to "anything that is not a motion prop".
 *
 * @param key The prop name.
 * @param isValidProp The validator from `MotionConfig`, when one is set.
 * @returns `true` when the prop should reach the element.
 */
export const shouldForwardProp = (key: string, isValidProp?: IsValidProp): boolean =>
    key.startsWith('on') ? !isValidMotionProp(key) : (isValidProp?.(key) ?? !isValidMotionProp(key))

/**
 * Drop the props a `MotionConfig` validator rejects. A port of upstream's
 * `filterProps` for DOM elements (framer-motion
 * `render/dom/utils/filter-props.ts:12-55`).
 *
 * MotionValues are kept: upstream skips them before the validator runs because
 * the visual state renders them, and here the caller binds them after this
 * step. `fx` is kept too, as upstream handles it before the validator. An
 * object `values` prop is always dropped.
 *
 * @param props The props to filter.
 * @param isValidProp The validator from `MotionConfig`.
 * @returns A new object holding only the forwarded props.
 *
 * @example
 * ```ts
 * filterProps({ id: 'a', 'data-foo': 1, onclick }, (key) => key !== 'data-foo')
 * // -> { id: 'a', onclick }
 * ```
 */
export const filterProps = (
    props: Record<string, unknown>,
    isValidProp: IsValidProp
): Record<string, unknown> => {
    const filtered: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(props)) {
        if (key === 'values' && typeof value === 'object') continue
        if (key === 'fx' || isMotionValue(value) || shouldForwardProp(key, isValidProp)) {
            filtered[key] = value
        }
    }
    return filtered
}

/**
 * The motion props a `MotionConfig` validator asks to forward. Upstream runs
 * every prop through the validator, so one that returns `true` for a motion
 * prop renders it as an attribute (`shouldForward`, framer-motion
 * `render/dom/utils/filter-props.ts:6-10`).
 *
 * Only values an attribute can hold are returned: strings, numbers and
 * objects (which serialize as `[object Object]`, as in React). Booleans,
 * functions and MotionValues are left out, as React leaves them off an
 * unknown attribute. Event listeners never reach the validator.
 *
 * @param motionProps The motion props the component was handed, by name.
 * @param isValidProp The validator from `MotionConfig`.
 * @returns The motion props to render as attributes.
 *
 * @example
 * ```ts
 * filterMotionProps({ layoutId: 'card', drag: true }, () => true)
 * // -> { layoutId: 'card' }
 * ```
 */
export const filterMotionProps = (
    motionProps: Record<string, unknown>,
    isValidProp: IsValidProp
): Record<string, unknown> => {
    const forwarded: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(motionProps)) {
        if (key === 'style' || key.startsWith('on')) continue
        if (key === 'values' && typeof value === 'object') continue
        if (value === null || isMotionValue(value)) continue
        const type = typeof value
        if (type !== 'string' && type !== 'number' && type !== 'object') continue
        if (shouldForwardProp(key, isValidProp)) forwarded[key] = value
    }
    return forwarded
}
