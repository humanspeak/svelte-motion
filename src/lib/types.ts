import type { MotionValueChild } from '$lib/utils/motionValueChild'
import type { MotionStyle, MotionStyleValue, TransformTemplate } from '$lib/utils/style'
import type { AnimationOptions, DOMKeyframesDefinition } from 'motion'
import type {
    DragConstraintsFunction,
    DragControlOptions,
    EventInfo,
    PinchProps,
    PressOptions,
    ResolvedValues,
    TapInfo,
    ViewportEventHandler,
    VisualElementDragControls
} from 'motion-dom'
import type { Snippet } from 'svelte'

/**
 * A variant value: either a static keyframes object, or a factory function
 * that receives the consumer-provided `custom` value and returns keyframes.
 *
 * Dynamic (function-form) variants let a single variants object emit
 * per-instance keyframes — common for staggered lists where each child
 * needs its own offset or delay.
 *
 * @example
 * ```svelte
 * <motion.div
 *   custom={index}
 *   variants={{
 *     visible: (i) => ({ opacity: 1, x: i * 50 }),
 *     hidden:  { opacity: 0 }
 *   }}
 *   animate="visible"
 * />
 * ```
 */
/**
 * Keyframes returned from a variant, with optional transition timing.
 *
 * Framer Motion allows `transition` to live directly on a variant target, so
 * Svelte Motion accepts the same shape for parity.
 *
 * @example
 * ```ts
 * const visible: VariantTarget = {
 *   opacity: 1,
 *   transition: { duration: 0.2 }
 * }
 * ```
 */
export type VariantTarget = DOMKeyframesDefinition & { transition?: AnimationOptions }

export type Variant =
    | VariantTarget
    | ((
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as upstream's `TargetResolver`
          custom: any,
          current: ResolvedValues,
          velocity: ResolvedValues
      ) => VariantTarget)
    | undefined

/**
 * Variants define named animation states that can be referenced by string keys.
 *
 * Each entry can be a static keyframes object or a `(custom) => keyframes`
 * factory function (see {@link Variant}).
 *
 * @example
 * ```svelte
 * <script>
 *   const variants = {
 *     open: { opacity: 1, scale: 1 },
 *     closed: { opacity: 0, scale: 0.8 }
 *   }
 * </script>
 *
 * <motion.div variants={variants} animate="open" />
 * ```
 */
export type Variants = Record<string, Variant>

/**
 * Initial animation properties for a motion component.
 *
 * - Can be an object with animation properties
 * - Can be a string key referencing a variant
 * - Set to `false` to skip the initial animation and render directly at the animated state
 * - An object may carry an inline `transition`. Its `out` is the transition of the mount
 *   animation only (Motion 14.7, #1725): later returns to `animate` use their own
 *   transitions. The SSR optimized appear animation follows it too.
 *
 * @example
 * ```svelte
 * <!-- Animate from initial to animate state -->
 * <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
 *
 * <!-- Skip initial animation, render at animate state -->
 * <motion.div initial={false} animate={{ opacity: 1 }} />
 *
 * <!-- Use variant key -->
 * <motion.div variants={myVariants} initial="hidden" animate="visible" />
 *
 * <!-- Delay only the mount animation, not later hover ends -->
 * <motion.div
 *     initial={{ scale: 0, transition: { out: { delay: 1 } } }}
 *     animate={{ scale: 1 }}
 *     whileHover={{ scale: 1.2 }}
 * />
 * ```
 */
export type MotionInitial =
    | (DOMKeyframesDefinition & {
          transition?: AnimationOptions
          transitionEnd?: DOMKeyframesDefinition
      })
    | string
    | string[]
    | false
    | undefined

/**
 * Target animation properties for a motion component.
 *
 * - Can be an object with animation properties
 * - Can be a string key referencing a variant
 *
 * @example
 * ```svelte
 * <motion.div animate={{ opacity: 1, scale: 1 }} />
 *
 * <!-- With variants -->
 * <motion.div variants={myVariants} animate="visible" />
 * ```
 */
/**
 * A target for animation controls: keyframes that may carry their own
 * `transition` and a `transitionEnd` applied once the animation completes.
 *
 * Mirrors Motion's `TargetAndTransition` (`motion-dom/src/node/types.ts`
 * @ v15.0.3).
 *
 * @example
 * ```ts
 * const target: AnimationControlsTarget = {
 *     x: 100,
 *     transition: { duration: 0.2 },
 *     transitionEnd: { display: 'none' }
 * }
 * ```
 */
export type AnimationControlsTarget = DOMKeyframesDefinition & {
    transition?: AnimationOptions
    transitionEnd?: DOMKeyframesDefinition
}

/**
 * Definition accepted by legacy animation controls.
 *
 * Mirrors Motion's `AnimationDefinition` (`motion-dom/src/node/types.ts`
 * @ v15.0.3): a target, a variant label, an ordered list of variant labels,
 * or a resolver function. A target may carry `transition` and
 * `transitionEnd`. A resolver receives `custom`, the element's current
 * values and their velocities, and returns a target or a variant label.
 *
 * @example
 * ```ts
 * controls.start('visible')
 * controls.start(['visible', 'active'])
 * controls.start({ opacity: 1, x: 0 })
 * controls.start((custom) => ({ x: custom * 100 }))
 * controls.start({ x: 100, transition: { duration: 0.2 }, transitionEnd: { display: 'none' } })
 * controls.start((custom, current) => ({ x: (current.x as number) + custom }))
 * ```
 */
export type AnimationControlsDefinition =
    | AnimationControlsTarget
    | string
    | string[]
    | ((
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as upstream's `TargetResolver`
          custom: any,
          current: ResolvedValues,
          velocity: ResolvedValues
      ) => AnimationControlsTarget | string)

/**
 * Internal subscriber shape used by {@link AnimationControls}.
 *
 * Motion's upstream controls subscribe VisualElements. Svelte Motion
 * subscribes a lightweight adapter from each `motion.*` component.
 */
export type AnimationControlsSubscriber = {
    /** Start an animation on the subscribed component. */
    start: (
        definition: AnimationControlsDefinition,
        transitionOverride?: AnimationOptions
    ) => Promise<unknown>
    /** Synchronously set final values on the subscribed component. */
    set: (definition: AnimationControlsDefinition) => void
    /** Stop currently running animations on the subscribed component. */
    stop: () => void
}

/**
 * Legacy imperative controls returned by {@link useAnimationControls}.
 *
 * Pass the object to `animate={controls}` on one or more `motion.*`
 * components, then call `controls.start(...)`, `controls.set(...)`, or
 * `controls.stop()` from events or effects.
 *
 * @example
 * ```svelte
 * <script lang="ts">
 *   import { motion, useAnimationControls } from '@humanspeak/svelte-motion'
 *
 *   const controls = useAnimationControls()
 * </script>
 *
 * <button onclick={() => controls.start('open')}>Open</button>
 * <motion.div animate={controls} variants={{ open: { opacity: 1 } }} />
 * ```
 */
export type AnimationControls = {
    /**
     * Subscribe a motion component adapter to these controls.
     *
     * @param subscriber Component adapter to animate.
     * @returns Unsubscribe callback.
     */
    subscribe: (subscriber: AnimationControlsSubscriber) => () => void
    /**
     * Start an animation on every subscribed component.
     *
     * @param definition Target keyframes, variant label(s), or resolver.
     * @param transitionOverride Optional transition that overrides the
     *   component/default transition for this run.
     * @returns Promise resolving when all subscribed animations complete.
     */
    start: (
        definition: AnimationControlsDefinition,
        transitionOverride?: AnimationOptions
    ) => Promise<unknown[]>
    /**
     * Synchronously set every subscribed component to the target's final
     * values.
     *
     * @param definition Target keyframes, variant label(s), or resolver.
     */
    set: (definition: AnimationControlsDefinition) => void
    /** Stop animations on every subscribed component. */
    stop: () => void
    /**
     * Mark controls as mounted and return cleanup.
     *
     * Called automatically by `useAnimationControls()`.
     *
     * @returns Cleanup that marks controls unmounted and stops subscribers.
     */
    mount: () => () => void
}

/**
 * Animate target for a motion component.
 *
 * - Can be an object with animation properties; it may carry an inline `transition`
 *   (which wins over the `transition` prop, merging with it only on `inherit: true`)
 *   and `transitionEnd` (values set once the animation completes)
 * - A scalar `null` holds a value at its current state (`animate={{ x: null }}`)
 * - Can be a string key referencing a variant, or a list of variant keys
 * - Can be `AnimationControls` from `useAnimationControls()` for imperative control
 *
 * @example
 * ```svelte
 * <!-- Animate to an object target -->
 * <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
 *
 * <!-- Variant label, or a list of labels -->
 * <motion.div {variants} initial="hidden" animate={['visible', 'raised']} />
 *
 * <!-- Hold x at its current value while y animates -->
 * <motion.div animate={{ x: null, y: 100 }} />
 *
 * <!-- Inline transition for this target -->
 * <motion.div animate={{ opacity: 1, transition: { duration: 0.2 } }} />
 *
 * <!-- Imperative controls -->
 * <motion.div animate={controls} />
 * ```
 */
export type MotionAnimate =
    | (DOMKeyframesDefinition & {
          transition?: AnimationOptions
          transitionEnd?: DOMKeyframesDefinition
      })
    // Per-channel `null` wildcard scalars (`animate={{ x: null }}` = "hold the
    // current value") resolve against the live value at animation start — see
    // resolveWildcardKeyframes. DOMKeyframesDefinition only admits `null`
    // inside keyframe ARRAYS, so the documented scalar-hold idiom needs this
    // explicit widening to be legal for consumers.
    | ({ [K in keyof DOMKeyframesDefinition]: DOMKeyframesDefinition[K] | null } & {
          transition?: AnimationOptions
          transitionEnd?: DOMKeyframesDefinition
      })
    | string
    | string[]
    | AnimationControls
    | undefined

/**
 * Exit animation properties for a motion component when unmounted.
 *
 * - Can be an object with animation properties
 * - Can be a string key referencing a variant
 *
 * @example
 * ```svelte
 * <motion.div exit={{ opacity: 0, scale: 0 }} />
 *
 * <!-- With variants -->
 * <motion.div variants={myVariants} exit="hidden" />
 * ```
 */
export type MotionExit =
    | (Record<string, unknown> & { transition?: AnimationOptions })
    | DOMKeyframesDefinition
    | string
    | string[]
    | undefined

/**
 * Animation transition configuration.
 * @example
 * ```svelte
 * <motion.div
 *   transition={{
 *     duration: 0.4,
 *     scale: {
 *       type: 'spring',
 *       visualDuration: 0.4,
 *       bounce: 0.5
 *     }
 *   }}
 * />
 * ```
 */
export type MotionTransition = AnimationOptions | undefined

/**
 * Animation properties for tap/click interactions.
 *
 * Accepts inline keyframes, a variant key, or an array of variant keys
 * (later entries override earlier ones on key collisions).
 *
 * @example
 * ```svelte
 * <motion.button whileTap={{ scale: 0.95 }} />
 *
 * <!-- Variant key -->
 * <motion.button variants={{ pressed: { scale: 0.95 } }} whileTap="pressed" />
 *
 * <!-- Array — later wins on conflicts -->
 * <motion.button whileTap={["pressed", "muted"]} />
 * ```
 */
export type MotionWhileTap =
    | (Record<string, unknown> & { transition?: AnimationOptions })
    | DOMKeyframesDefinition
    | string
    | string[]
    | undefined

/**
 * Animation properties for hover interactions.
 *
 * Accepts inline keyframes, a variant key, or an array of variant keys.
 *
 * @example
 * ```svelte
 * <motion.div whileHover={{ scale: 1.05 }} />
 *
 * <!-- Variant key -->
 * <motion.div variants={{ hover: { scale: 1.05 } }} whileHover="hover" />
 * ```
 */
export type MotionWhileHover =
    | (Record<string, unknown> & { transition?: AnimationOptions })
    | DOMKeyframesDefinition
    | string
    | string[]
    | undefined

/**
 * Animation properties for focus interactions.
 *
 * Accepts inline keyframes, a variant key, or an array of variant keys.
 *
 * @example
 * ```svelte
 * <motion.button whileFocus={{ scale: 1.05 }} />
 * <motion.button variants={{ active: { outline: '2px solid blue' } }} whileFocus="active" />
 * ```
 */
export type MotionWhileFocus =
    | (Record<string, unknown> & { transition?: AnimationOptions })
    | DOMKeyframesDefinition
    | string
    | string[]
    | undefined

/**
 * Animation properties for drag interactions.
 * When a drag gesture starts, the element animates to this state; when it ends,
 * it animates back to its baseline (from animate/initial), restoring only the changed keys.
 *
 * Accepts inline keyframes, a variant key, or an array of variant keys.
 */
export type MotionWhileDrag =
    | (Record<string, unknown> & { transition?: AnimationOptions })
    | DOMKeyframesDefinition
    | string
    | string[]
    | undefined

/**
 * Animation properties for pinch interactions.
 * When a pinch gesture is recognised, the element animates to this state; when
 * it ends, it animates back to its baseline (from animate/initial), restoring
 * only the changed keys. Requires `pinchFeatures` loaded through `<LazyMotion>`.
 *
 * Accepts inline keyframes, a variant key, or an array of variant keys.
 */
export type MotionWhilePinch =
    | (Record<string, unknown> & { transition?: AnimationOptions })
    | DOMKeyframesDefinition
    | string
    | string[]
    | undefined

/**
 * Animation properties for in-view interactions.
 * When the element enters the viewport, it animates to this state; when it leaves,
 * it animates back to its baseline (from animate/initial), restoring only the changed keys.
 *
 * Accepts inline keyframes, a variant key, or an array of variant keys.
 *
 * @example
 * ```svelte
 * <motion.div whileInView={{ opacity: 1, y: 0 }} />
 * <motion.div variants={{ inView: { opacity: 1 } }} whileInView="inView" />
 * ```
 */
export type MotionWhileInView =
    | (Record<string, unknown> & { transition?: AnimationOptions })
    | DOMKeyframesDefinition
    | string
    | string[]
    | undefined

/**
 * IntersectionObserver configuration for `whileInView`. Mirrors framer-motion's
 * `viewport` prop. Same shape as `UseInViewOptions` minus `initial` (which is
 * only meaningful for the hook's pre-mount return value).
 *
 * @example
 * ```svelte
 * <motion.div
 *   whileInView={{ opacity: 1, y: 0 }}
 *   viewport={{ once: true, amount: 0.5 }}
 * />
 * ```
 */
export type MotionViewport = {
    /** When `true`, fire only once on first entry. Subsequent re-entries no-op. */
    once?: boolean
    /** Element to use as the IntersectionObserver root. Defaults to the viewport. */
    root?: Element | Document
    /** CSS margin string applied to the root bounding box (e.g. `"100px 0px"`). */
    margin?: string
    /** Fraction (0-1) or `"some"` / `"all"` of the target that must be visible. */
    amount?: 'some' | 'all' | number
}

/**
 * Animation transition configuration for hover interactions.
 * Overrides the global transition when provided.
 */

/**
 * Animation lifecycle callbacks for motion components.
 */
export type MotionAnimationStart =
    ((_definition: DOMKeyframesDefinition | undefined) => void) | undefined
export type MotionAnimationComplete =
    ((_definition: DOMKeyframesDefinition | undefined) => void) | undefined

/**
 * Called once per frame while any of the element's values change, with every
 * latest value (e.g. `{ x: 42, opacity: 0.5 }`). Mirrors Motion's `onUpdate`.
 * Having it keeps the element's transforms on the main thread.
 *
 * @param latest - Every current value on the element, keyed by value name.
 */
export type MotionOnUpdate = ((latest: ResolvedValues) => void) | undefined

/**
 * Hover lifecycle callback. Mirrors Motion's `onHoverStart`/`onHoverEnd`.
 *
 * @param event - The pointer event that started or ended the hover.
 * @param info - `info.point` is the pointer position relative to the page.
 */
export type MotionOnHoverStart = ((event: PointerEvent, info: EventInfo) => void) | undefined
/** Hover end callback. Same arguments as {@link MotionOnHoverStart}. */
export type MotionOnHoverEnd = ((event: PointerEvent, info: EventInfo) => void) | undefined

/** Focus lifecycle callbacks */
export type MotionOnFocusStart = (() => void) | undefined
export type MotionOnFocusEnd = (() => void) | undefined

/**
 * Viewport callback. Mirrors Motion's `onViewportEnter`/`onViewportLeave`.
 *
 * @param entry - The IntersectionObserver entry that reported the change.
 */
export type MotionOnViewportEnter = ViewportEventHandler | undefined
/** Viewport leave callback. Same argument as {@link MotionOnViewportEnter}. */
export type MotionOnViewportLeave = ViewportEventHandler | undefined
/** Alias of {@link MotionOnViewportEnter}, for the `onInViewStart` prop. */
export type MotionOnInViewStart = ViewportEventHandler | undefined
/** Alias of {@link MotionOnViewportLeave}, for the `onInViewEnd` prop. */
export type MotionOnInViewEnd = ViewportEventHandler | undefined

/**
 * Tap lifecycle callback. Mirrors Motion's `onTapStart`/`onTap`/`onTapCancel`.
 *
 * @param event - The originating pointer event (the press for `onTapStart`
 *   and for each `repeat`, the release otherwise).
 * @param info - `info.point` is the pointer position relative to the page.
 */
export type MotionOnTapStart =
    ((event: MouseEvent | TouchEvent | PointerEvent, info: TapInfo) => void) | undefined
/** Tap callback. Same arguments as {@link MotionOnTapStart}. */
export type MotionOnTap =
    ((event: MouseEvent | TouchEvent | PointerEvent, info: TapInfo) => void) | undefined
/** Tap cancel callback. Same arguments as {@link MotionOnTapStart}. */
export type MotionOnTapCancel =
    ((event: MouseEvent | TouchEvent | PointerEvent, info: TapInfo) => void) | undefined

/** Drag specific types */
export type DragPoint = { x: number; y: number }
export type DragInfo = {
    point: DragPoint
    delta: DragPoint
    offset: DragPoint
    velocity: DragPoint
}
export type MotionOnDragStart = ((event: PointerEvent, info: DragInfo) => void) | undefined
export type MotionOnDrag = ((event: PointerEvent, info: DragInfo) => void) | undefined
export type MotionOnDragEnd = ((event: PointerEvent, info: DragInfo) => void) | undefined
export type MotionOnDirectionLock = ((axis: 'x' | 'y') => void) | undefined
export type MotionOnDragTransitionEnd = (() => void) | undefined

/**
 * Pan-gesture callbacks. PanInfo is structurally identical to DragInfo
 * (`{ point, delta, offset, velocity }`), so we re-use the type rather
 * than ship a parallel alias.
 */
export type MotionOnPanSessionStart = ((event: PointerEvent, info: DragInfo) => void) | undefined
export type MotionOnPanStart = ((event: PointerEvent, info: DragInfo) => void) | undefined
export type MotionOnPan = ((event: PointerEvent, info: DragInfo) => void) | undefined
export type MotionOnPanEnd = ((event: PointerEvent, info: DragInfo) => void) | undefined

/**
 * Payload delivered to `onProjectionUpdate`. Re-declared structurally
 * here (rather than imported from `projection.ts`) so `types.ts`
 * stays dependency-free at the type layer. `delta.x/y.translate` is the
 * px shift the element's layout box moved between the pre-change
 * snapshot and the post-change measurement; `hasLayoutChanged` is false
 * only when the delta is within a tight float epsilon (±0.01px
 * translate), so even a sub-pixel real move is reported as a change.
 */
export type ProjectionUpdatePayload = {
    layout: { x: { min: number; max: number }; y: { min: number; max: number } }
    snapshot: { x: { min: number; max: number }; y: { min: number; max: number } }
    delta: {
        x: { translate: number; scale: number; origin: number; originPoint: number }
        y: { translate: number; scale: number; origin: number; originPoint: number }
    }
    hasLayoutChanged: boolean
}

/**
 * Fires after each layout change to a `motion.*` element that has
 * `layout` enabled, with the FLIP delta between the pre- and
 * post-change layout boxes. Wired through the element's internal
 * `ProjectionNode`.
 */
export type MotionOnProjectionUpdate = ((data: ProjectionUpdatePayload) => void) | undefined

/**
 * Layout box delivered to `onLayoutMeasure` — the element's viewport
 * position with motion-applied transforms (drag offset, in-flight FLIP)
 * stripped, i.e. its layout slot. Structurally identical to the
 * `layout`/`snapshot` halves of {@link ProjectionUpdatePayload}.
 */
export type LayoutMeasurePayload = {
    x: { min: number; max: number }
    y: { min: number; max: number }
}

/**
 * Fires every time the element's projection node (re)measures its
 * layout box: once at mount to seed the baseline, then on every
 * observed layout change. Mirrors framer-motion's `onLayoutMeasure`.
 * `Reorder.Item` uses this to keep its slot registered with the group.
 */
export type MotionOnLayoutMeasure = ((box: LayoutMeasurePayload) => void) | undefined

export type DragAxis = boolean | 'x' | 'y'
/**
 * Where a draggable element may go (motion-dom `dragConstraints` @ 14.9.1):
 * a box in pixels relative to the element's origin, an element (or a ref
 * to one) to stay inside, `false` for none, or a function called when each
 * drag starts that returns a point the drag moves itself.
 */
export type DragConstraints =
    | false
    | { top?: number; left?: number; right?: number; bottom?: number }
    | Element
    | { current: Element | null }
    | DragConstraintsFunction
/**
 * Controls how far a draggable element can stretch beyond its constraints
 * before release.
 *
 * @example
 * ```svelte
 * <motion.div drag dragElastic={0.2} />
 * <motion.div drag dragElastic={{ left: 0, right: 0.5 }} />
 * ```
 */
export type DragElastic =
    | boolean
    | number
    | {
          top?: number
          left?: number
          right?: number
          bottom?: number
      }
export type DragTransition = {
    bounceStiffness?: number
    bounceDamping?: number
    power?: number
    timeConstant?: number
    restDelta?: number
    restSpeed?: number
    modifyTarget?: (target: number) => number
    min?: number
    max?: number
}
/**
 * Imperative drag controls returned by `createDragControls`.
 *
 * Mirrors framer-motion's `DragControls` (`gestures/drag/use-drag-controls.ts` @ v14.5.0):
 * every `motion` element that receives these controls via `dragControls` subscribes its
 * drag controller, and `start`/`cancel`/`stop` fan out to all of them.
 *
 * @example
 * ```ts
 * const controls = createDragControls()
 * controls.start(pointerEvent, { snapToCursor: true })
 * ```
 */
export type DragControls = {
    /**
     * Start a drag gesture on every subscribed element.
     *
     * @param event The pointer event that starts the drag.
     * @param options `snapToCursor` centres the element on the pointer;
     *     `distanceThreshold` sets how far the pointer must travel before the drag starts;
     *     `immediate` starts the drag at once, without waiting for the pointer to move
     *     (Motion 14.10), for example to carry a drag on from another element.
     */
    start: (event: PointerEvent, options?: DragControlOptions) => void
    /** Cancel the active drag gesture on every subscribed element (no momentum). */
    cancel: () => void
    /**
     * Stop the active drag gesture on every subscribed element (momentum applies).
     * A no-op when no drag is live, as in Motion.
     */
    stop: () => void
    /**
     * Subscribe an element's internal drag controller. Called by `motion.*`
     * elements that receive these controls.
     *
     * @internal
     * @param controls The element's `VisualElementDragControls`.
     * @returns A function that unsubscribes the controller.
     */
    subscribe: (controls: VisualElementDragControls) => () => void
}

/**
 * Base motion props shared by all motion components.
 */
export type MotionProps = {
    /**
     * Unique key for AnimatePresence tracking.
     * Required when inside an AnimatePresence component.
     * Used to track enter/exit state and determine whether to animate.
     *
     * Numbers are accepted (and normalized to strings internally), so keyed
     * each-blocks can pass numeric ids — including falsy-but-valid `0`.
     *
     * @example
     * ```svelte
     * <AnimatePresence>
     *   {#if isVisible}
     *     <motion.div key="box" exit={{ opacity: 0 }} />
     *   {/if}
     * </AnimatePresence>
     * ```
     */
    key?: string | number
    /** Variants define named animation states */
    variants?: Variants
    /**
     * Set to `false` to stop this element from inheriting variant changes from its
     * parent; its descendants then follow it instead. Matches Framer Motion's `inherit`.
     */
    inherit?: boolean
    /**
     * Value passed into function-form variants. Children without their own
     * `custom` prop inherit this from the nearest motion ancestor — matching
     * framer-motion's variant-tree custom propagation.
     */
    custom?: unknown
    /** Initial state of the animation (object or variant key) */
    initial?: MotionInitial
    /** Target state of the animation (object or variant key) */
    animate?: MotionAnimate
    /** Exit animation state when component is removed (object or variant key) */
    exit?: MotionExit
    /** Animation configuration */
    transition?: MotionTransition
    /** Tap/click interaction animation */
    whileTap?: MotionWhileTap
    /** Hover interaction animation */
    whileHover?: MotionWhileHover
    /** Focus interaction animation */
    whileFocus?: MotionWhileFocus
    /** Drag interaction animation */
    whileDrag?: MotionWhileDrag
    /**
     * Scale, rotate and move the element with a pinch: two touches, a trackpad
     * pinch or Safari's gesture events. Pass options to set limits, snapping
     * and callbacks. Requires `pinchFeatures` loaded through `<LazyMotion>`.
     */
    pinch?: boolean | PinchProps
    /** Pinch interaction animation, applied while a pinch is recognised. Requires `pinchFeatures`. */
    whilePinch?: MotionWhilePinch
    /** In-view interaction animation - animates when element enters viewport */
    whileInView?: MotionWhileInView
    /** IntersectionObserver options for `whileInView` (once / root / margin / amount) */
    viewport?: MotionViewport
    /** Called right before a main animate transition starts */
    onAnimationStart?: MotionAnimationStart
    /** Called after a main animate transition completes */
    onAnimationComplete?: MotionAnimationComplete
    /** Called once per frame while any value changes, with every latest value; keeps transforms on the main thread */
    onUpdate?: MotionOnUpdate
    /**
     * Customize the CSS `transform` string generated from Motion transform
     * shortcuts.
     *
     * Receives the latest transform values with CSS units applied, plus the
     * generated transform string. Return the transform string that should be
     * written to the element.
     *
     * @example
     * ```svelte
     * <motion.div
     *   style={{ x: 10 }}
     *   transformTemplate={({ x }, generated) => `translateY(${x}) ${generated}`}
     * />
     * ```
     */
    transformTemplate?: TransformTemplate
    /**
     * Mark this element so an `<FX>` canvas layer it is inside draws it on
     * its own and can apply effects to it. Renders an empty `fx` attribute
     * and has no effect without such a layer.
     *
     * @example
     * ```svelte
     * <motion.li fx animate={{ x: 300 }} />
     * ```
     */
    fx?: boolean
    /** Called with `(event, info)` when a true hover gesture starts (not emulated by touch) */
    onHoverStart?: MotionOnHoverStart
    /** Called with `(event, info)` when a true hover gesture ends */
    onHoverEnd?: MotionOnHoverEnd
    /** Called when element receives keyboard focus */
    onFocusStart?: MotionOnFocusStart
    /** Called when element loses keyboard focus */
    onFocusEnd?: MotionOnFocusEnd
    /** Called when the element enters the viewport, with the IntersectionObserver entry. Mirrors Motion. */
    onViewportEnter?: MotionOnViewportEnter
    /** Called when the element leaves the viewport, with the IntersectionObserver entry. Mirrors Motion. */
    onViewportLeave?: MotionOnViewportLeave
    /** Alias of `onViewportEnter`, kept for existing code. Called right after it, with the same entry. */
    onInViewStart?: MotionOnInViewStart
    /** Alias of `onViewportLeave`, kept for existing code. Called right after it, with the same entry. */
    onInViewEnd?: MotionOnInViewEnd
    /** Called with `(event, info)` when a tap gesture starts (the press event) */
    onTapStart?: MotionOnTapStart
    /** Called with `(event, info)` when a tap gesture ends successfully (the release event) */
    onTap?: MotionOnTap
    /** Called with `(event, info)` when a tap gesture is cancelled (the release event) */
    onTapCancel?: MotionOnTapCancel
    /**
     * Options for the tap gesture, applied to `onTapStart`, `onTap`,
     * `onTapCancel` and `whileTap`. `onTapStart` and `whileTap` start on the
     * first press. `onTap` fires only when the gesture completes (and on each
     * repeat); otherwise `onTapCancel` fires.
     *
     * Setting `tap` alone does not enable the tap gesture: pair it with
     * `onTap`, `onTapStart`, `onTapCancel` or `whileTap`.
     *
     * - `count`: Quick, consecutive presses needed for `onTap`. Default `1`.
     * - `countTimeout`: Max seconds between presses. Default `0.3`.
     * - `hold`: Seconds a press must be held for `onTap`. Default `0`.
     * - `repeat`: While held, `onTap` fires every `repeat` seconds, and
     *   `whileTap` stays active.
     *
     * Ported from upstream `motion-dom/src/node/types.ts` at v14.10.1.
     *
     * @example
     * ```svelte
     * <!-- Double tap -->
     * <motion.div tap={{ count: 2 }} onTap={onDoubleTap} />
     *
     * <!-- Long press -->
     * <motion.div tap={{ hold: 0.5 }} whileTap={{ scale: 0.9 }} onTap={onLongPress} />
     *
     * <!-- Stepper: onTap fires every 0.1 seconds while held -->
     * <motion.button tap={{ repeat: 0.1 }} onTap={increment} />
     * ```
     */
    tap?: PressOptions
    /**
     * If `true`, the tap gesture attaches its start listener to `window`
     * instead of the element, so a press anywhere starts it.
     *
     * Note: upstream marks this as not supported publicly.
     *
     * @example
     * ```svelte
     * <motion.div globalTapTarget whileTap={{ scale: 0.9 }} />
     * ```
     */
    globalTapTarget?: boolean
    /**
     * Controls whether gesture events propagate to parent motion components.
     * By default all gestures propagate. Set `tap: false` to stop a child's
     * tap from also starting its motion ancestors' tap gestures.
     *
     * @example
     * ```svelte
     * <motion.div onTap={onParentTap}>
     *     <motion.div onTap={onChildTap} propagate={{ tap: false }} />
     * </motion.div>
     * ```
     */
    propagate?: { tap?: boolean }
    /** Called when a drag gesture starts */
    onDragStart?: MotionOnDragStart
    /** Called during a drag gesture */
    onDrag?: MotionOnDrag
    /** Called when a drag gesture ends */
    onDragEnd?: MotionOnDragEnd
    /** Called once when drag direction is locked to an axis */
    onDirectionLock?: MotionOnDirectionLock
    /** Called when the post-drag transition finishes on all axes */
    onDragTransitionEnd?: MotionOnDragTransitionEnd
    /** Pan gesture: fires once per pointerdown, before threshold */
    onPanSessionStart?: MotionOnPanSessionStart
    /** Pan gesture: fires the first frame after offset crosses threshold */
    onPanStart?: MotionOnPanStart
    /** Pan gesture: fires once per frame while panning */
    onPan?: MotionOnPan
    /** Pan gesture: fires on pointerup if onPanStart ever fired */
    onPanEnd?: MotionOnPanEnd
    /** Inline styles as a CSS string or Motion-style object with live MotionValue entries. */
    style?: string | MotionStyle
    /**
     * Renders as the SVG `x` **attribute**, distinct from the CSS `x` transform.
     * Use on SVG elements where `x` would otherwise be claimed as a transform.
     *
     * @example
     * ```svelte
     * <motion.rect attrX={xValue} attrY={yValue} />
     * ```
     */
    attrX?: MotionStyleValue
    /**
     * Renders as the SVG `y` **attribute**, distinct from the CSS `y` transform.
     * Use on SVG elements where `y` would otherwise be claimed as a transform.
     *
     * @example
     * ```svelte
     * <motion.rect attrX={xValue} attrY={yValue} />
     * ```
     */
    attrY?: MotionStyleValue
    /**
     * Renders as the SVG `scale` **attribute**, distinct from the CSS `scale`
     * transform. Only meaningful on `<feDisplacementMap>`, where it drives the
     * displacement amount; on shape elements the attribute is inert.
     *
     * @example
     * ```svelte
     * <motion.fedisplacementmap in="SourceGraphic" in2="noise" attrScale={warp} />
     * ```
     */
    attrScale?: MotionStyleValue
    /** CSS classes */
    class?: string
    /** Enable FLIP layout animations; string values select the upstream projection animation type. */
    layout?: boolean | 'position' | 'size' | 'preserve-aspect'
    /**
     * Fires after each `layout`-driven change with the FLIP delta from
     * the element's internal projection node. Requires `layout` to be
     * enabled.
     */
    onProjectionUpdate?: MotionOnProjectionUpdate
    /**
     * Fires with the element's layout box on every projection
     * (re)measure — at mount and after each observed layout change.
     * Mirrors framer-motion's `onLayoutMeasure`.
     */
    onLayoutMeasure?: MotionOnLayoutMeasure
    /**
     * Called when this element's layout animation starts, as in Motion: the
     * projection node passes it to the layout animation as `onPlay`
     * (`create-projection-node.ts:586-589, 626-628 @ v14.7.1`).
     *
     * @example
     * ```svelte
     * <motion.div layout onLayoutAnimationStart={() => (moving = true)} />
     * ```
     */
    onLayoutAnimationStart?: () => void
    /**
     * Called when this element's layout animation completes, as in Motion:
     * the projection node passes it to the layout animation as `onComplete`
     * (`create-projection-node.ts:586-589, 626-628 @ v14.7.1`).
     *
     * @example
     * ```svelte
     * <motion.div layout onLayoutAnimationComplete={() => (moving = false)} />
     * ```
     */
    onLayoutAnimationComplete?: () => void
    /** Shared layout animation identifier. Elements with matching layoutId animate between positions. */
    layoutId?: string
    /**
     * Mark this element as a scroll container so descendant `layout` animations
     * measure rects in this container's coordinate space. Without it, scrolling
     * mid-animation makes the FLIP transform fight the scroll and the layout
     * animation drifts.
     *
     * Apply on the same element as `overflow: scroll` / `overflow: auto`.
     *
     * @example
     * ```svelte
     * <motion.div layoutScroll style="overflow: auto">
     *   <motion.div layout />
     * </motion.div>
     * ```
     */
    layoutScroll?: boolean
    /**
     * Make this element a "layout root": the layout animations of its
     * descendants resolve relative to it. Since Motion 14.7.1 (#1935) that
     * includes shared `layoutId` elements, which animate within the root when
     * the previous element was also inside it. So a tab underline slides one
     * tab across its list even when the list itself jumps in the same update.
     *
     * The root's own layout change is instant. Read when the element mounts,
     * as upstream: changing it afterwards has no effect, so remount the element
     * (e.g. with `{#key}`) to toggle it.
     *
     * Mirrors framer-motion's `layoutRoot`.
     *
     * @example
     * ```svelte
     * <motion.ul layout layoutRoot>
     *   {#each tabs as tab (tab)}
     *     <li>
     *       {tab}
     *       {#if tab === selected}
     *         <motion.div layoutId="underline" class="underline" />
     *       {/if}
     *     </li>
     *   {/each}
     * </motion.ul>
     * ```
     */
    layoutRoot?: boolean
    /**
     * The anchor point for relative layout projection: the point on the
     * parent that this element's position is measured from while the parent's
     * layout animates.
     *
     * - `{ x: 0, y: 0 }` (default) anchors to the parent's top-left corner.
     * - `{ x: 0.5, y: 0.5 }` anchors to its centre, which keeps a child of a
     *   centring (e.g. flexbox) parent centred while the parent resizes.
     * - `false` turns relative projection off for this element.
     *
     * Mirrors framer-motion's `layoutAnchor`.
     *
     * @example
     * ```svelte
     * <motion.div layout style="display: flex; align-items: center; justify-content: center">
     *   <motion.div layout layoutAnchor={{ x: 0.5, y: 0.5 }} />
     * </motion.div>
     * ```
     */
    layoutAnchor?: { x: number; y: number } | false
    /**
     * Gates `layout` measurement so FLIP only recomputes when this value
     * changes, instead of on every render that touches `class`, `style`,
     * `layoutId`, or `transition`. Use it as a performance optimization when a
     * frequently-rerendering `layout` element only changes box rarely — pass a
     * value (e.g. a counter or the sorted key) that changes exactly when the
     * layout should be re-measured.
     *
     * When `undefined` (the default), measurement runs on every layout-affecting
     * render, matching framer-motion. Mirrors framer-motion's `layoutDependency`.
     *
     * While gated, **only** a change to this value (or, matching upstream, the
     * element's *own* presence flip inside an owned `AnimatePresence present
     * child`) snapshots and animates the element — upstream `MeasureLayout`
     * snapshots when `drag` is set, the dependency changed, or its own
     * `isPresent` flipped, and otherwise never marks the node layout-dirty.
     * Layout changes that arrive any other way (a sibling reorder that
     * re-slots the element, a resize, a sibling's `AnimatePresence`
     * enter/exit, an `AnimatePresence mode="wait"` child swap inside a gated
     * parent) do **not** animate a gated element and do not fire
     * `onProjectionUpdate` or `onLayoutMeasure` for it: it jumps to its new
     * slot. (Internally the element still refreshes its cached slot with one
     * silent DOM read on such a change — Svelte reconciles keyed lists before
     * a child can snapshot, so that cache is the origin its next
     * dependency-driven FLIP starts from. Unrelated renders cost nothing.)
     *
     * In a keyed `{#each}` list, that means the dependency must change for
     * every row that moves. Bind it to the row's index (or sort position) — not
     * to a field of the row's data, which only changes for the row that
     * triggered the re-sort and lets the rows it displaces jump.
     *
     * Enabling `drag` opts the element out of `layoutDependency` gating
     * entirely — a `layout` element with `drag` set re-measures like an ungated
     * one whether or not a drag is in progress, matching upstream
     * `MeasureLayout` (which keys off the `drag` prop, not active-gesture
     * state).
     *
     * @example
     * ```svelte
     * <!-- Re-measures only when `order` changes, not on every tick -->
     * <motion.div layout layoutDependency={order} />
     *
     * <!-- Keyed list: gate on the index so every moved row animates -->
     * {#each rows as row, i (row.id)}
     *   <motion.li layout="position" layoutDependency={i}>{row.label}</motion.li>
     * {/each}
     * ```
     */
    layoutDependency?: unknown
    /** Ref to the element */
    ref?: HTMLElement | null
    /** Enable drag gestures. true for both axes, or lock to 'x'/'y'. */
    drag?: DragAxis
    /** Constrain dragging either to pixel bounds or an HTMLElement's bounding box. */
    dragConstraints?: DragConstraints
    /** Elasticity when overdragging beyond constraints (0 = none, 1 = full). */
    dragElastic?: DragElastic
    /** Continue with momentum/inertia after release (default true). */
    dragMomentum?: boolean
    /** Configure inertia/bounce physics for momentum. */
    dragTransition?: DragTransition
    /** Lock to the first detected axis of movement. */
    dragDirectionLock?: boolean
    /** Allow bubbling to parent drags. If false, uses a shared lock to prevent nesting. */
    dragPropagation?: boolean
    /** On release, animate back to origin (0) on both axes, or only the specified axis. */
    dragSnapToOrigin?: boolean | 'x' | 'y'
    /** Enable the default drag listener; set false to use dragControls only. */
    dragListener?: boolean
    /** Pass controls to start drag imperatively from another element. */
    dragControls?: DragControls
}

/**
 * Configuration properties for motion/animation components.
 * These props control how animations behave and transition between states.
 *
 * @example
 * ```svelte
 * <motion.div
 *   transition={{ duration: 0.3, ease: "easeInOut" }}
 * >
 *   Content
 * </motion.div>
 * ```
 *
 * @property {MotionTransition} [transition] - Defines how the animation transitions between states.
 *   Can include properties like:
 *   - duration: Length of the animation in seconds
 *   - ease: Easing function to use (e.g., "linear", "easeIn", "easeOut")
 *   - delay: Time to wait before starting the animation
 *   - repeat: Number of times to repeat the animation
 */
/**
 * Reduced-motion policy for {@link MotionConfigProps.reducedMotion}.
 *
 * - `'never'` (default): Animations run as authored, regardless of OS preference.
 * - `'always'`: Transform and layout values (x, y, scale, rotate, skew, width,
 *   height, top, left, …) are applied instantly instead of animating. Other
 *   properties such as `opacity` and `color` still animate.
 * - `'user'`: Honors the OS-level `prefers-reduced-motion: reduce` setting —
 *   behaves like `'always'` when the user has opted in, otherwise `'never'`.
 *
 * @see https://motion.dev/docs/react-reduced-motion
 */
export type ReducedMotionConfig = 'user' | 'always' | 'never'

/**
 * Maps a browser-space point into the coordinate space used by motion gestures
 * and measurements.
 *
 * @param point The source point supplied by the pointer or DOM measurement path.
 * @returns The corresponding point in the consumer's local coordinate space.
 *
 * @example
 * ```ts
 * const transformPagePoint: MotionTransformPoint = ({ x, y }) => ({
 *   x: x / 0.5,
 *   y: y / 0.5
 * })
 * ```
 */
export type MotionTransformPoint = (point: { x: number; y: number }) => {
    x: number
    y: number
}

/**
 * Decides whether a prop is forwarded to the rendered DOM element.
 *
 * Set on {@link MotionConfigProps.isValidProp}. Event listeners (keys starting
 * with `on`) are never passed to it.
 *
 * @param key The prop name as written on the motion component.
 * @returns `false` to keep the prop off the element, `true` to forward it.
 *
 * @example
 * ```ts
 * const isValidProp: IsValidProp = (key) => !key.startsWith('$')
 * ```
 */
export type IsValidProp = (key: string) => boolean

/**
 * Configuration inherited by motion components below a {@link MotionConfig}
 * provider.
 *
 * A nested provider inherits every prop it omits. A prop passed as an explicit
 * `undefined` clears the inherited value instead.
 */
export type MotionConfigProps = {
    /** Animation configuration */
    transition?: MotionTransition
    /**
     * Reduced-motion policy applied to descendant motion elements.
     *
     * Defaults to `'never'`. See {@link ReducedMotionConfig}.
     */
    reducedMotion?: ReducedMotionConfig
    /**
     * Skip animations entirely for descendant motion elements.
     *
     * When `true`, every animation in the subtree jumps straight to its final
     * value instead of tweening — `animate`, `initial`, variants, `exit`, the
     * `whileX` gestures, `useAnimationControls()` and `useAnimate()`. Intended
     * for E2E tests and visual-regression screenshots, where a deterministic
     * settled frame matters more than the transition.
     *
     * Unlike {@link ReducedMotionConfig}, which only makes transform and layout values instant,
     * this disables the tween for every animated property.
     *
     * Defaults to `false`. Layout/FLIP projection animations and drag momentum
     * are unaffected, matching Framer Motion.
     *
     * @see https://motion.dev/docs/react-motion-config
     */
    skipAnimations?: boolean
    /**
     * Correct pointer and measurement coordinates for transformed ancestors.
     *
     * Descendants inherit an omitted value; explicitly passing `undefined`
     * clears an inherited mapping. A pointer session captures the selected
     * callback for its input samples, while mounted element measurements read
     * the current resolved config.
     *
     * @see https://motion.dev/docs/react-motion-config#transformpagepoint
     */
    transformPagePoint?: MotionTransformPoint
    /**
     * A `nonce` for the elements Motion injects, for use with a Content
     * Security Policy (CSP).
     *
     * Set on the `<style>` that `AnimatePresence mode="popLayout"` injects, as
     * in Framer Motion, and on the inline `<script>` a server-rendered motion
     * element emits to start its enter animation before hydration. An empty
     * string sets no `nonce`.
     *
     * @see https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Security-Policy/style-src#unsafe_inline_styles
     */
    nonce?: string
    /**
     * Decide whether a prop is forwarded to the DOM element of descendant
     * motion components. Useful when wrapping motion components with a
     * styling library that passes its own props through.
     *
     * Event listeners (keys starting with `on`) are always forwarded. A
     * validator that returns `true` for a motion prop such as `layoutId`
     * renders that prop as an attribute, as in Framer Motion.
     *
     * @see https://motion.dev/docs/react-motion-config#isvalidprop
     */
    isValidProp?: IsValidProp
}

/**
 * AnimatePresence mode controls how enter and exit animations are coordinated.
 *
 * - `sync` (default): Enter and exit animations happen simultaneously
 * - `wait`: Exit animations complete before enter animations start
 * - `popLayout`: Like sync, but exiting elements are removed from layout flow immediately
 *
 * @example
 * ```svelte
 * <AnimatePresence mode="wait">
 *   {#if isVisible}
 *     <motion.div key="box" exit={{ opacity: 0 }} />
 *   {/if}
 * </AnimatePresence>
 * ```
 */
export type AnimatePresenceMode = 'sync' | 'wait' | 'popLayout'

/**
 * Props for regular HTML elements that can have children
 * @example
 * ```svelte
 * <motion.div initial={{ opacity: 0 }}>
 *   Content goes here
 * </motion.div>
 * ```
 */
export type HTMLElementProps = MotionProps & {
    /**
     * Child content rendered inside the element.
     *
     * Svelte slot content arrives as a `Snippet`. For Motion parity, this
     * also accepts a `MotionValue<number | string>` via `children={value}`,
     * which renders as live text matching upstream MotionValue children.
     */
    children?: Snippet | MotionValueChild
    /** Ref to the element */
    ref?: HTMLElement | null
    /** Additional HTML attributes */
    [key: string]: unknown
}

/**
 * Props for void HTML elements that cannot have children
 * @example
 * ```svelte
 * <motion.img src="image.jpg" initial={{ scale: 0 }} animate={{ scale: 1 }} />
 * ```
 */
export type HTMLVoidElementProps = MotionProps & {
    /** Ref to the element */
    ref?: HTMLElement | null
    /** Additional HTML attributes */
    [key: string]: unknown
} & {
    /** Void elements cannot have children */
    children?: never
}
