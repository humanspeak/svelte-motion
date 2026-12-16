/**
 * motion-dom `VisualElement` foundation (#449).
 *
 * Upstream Framer Motion routes every animation — enter, `animate` re-runs,
 * gestures, layout, drag, exit — through ONE `VisualElement` per component,
 * with `createAnimationState` arbitrating priority between variant types. This
 * module owns the pieces motion-dom deliberately does not ship (a visual-state
 * builder and the feature registry contents), so `_MotionContainer.svelte` can
 * create exactly one VisualElement per motion element.
 *
 * Ported from:
 * - `framer-motion/src/motion/utils/use-visual-state.ts` (`makeLatestValues`)
 * - `framer-motion/src/render/html/utils/create-render-state.ts`
 * - `framer-motion/src/render/svg/utils/create-render-state.ts`
 * - `framer-motion/src/motion/features/animation/index.ts` (`AnimationFeature`)
 * - `framer-motion/src/motion/features/definitions.ts:5-24` (enable-prop list)
 *
 * @remarks
 * As of plan 001 this foundation is INERT: nothing here starts an animation or
 * renders. Plans 002–005 move each existing writer onto it.
 */

import type { DragControls } from '$lib/types'
import {
    Feature,
    HTMLVisualElement,
    PanSession,
    SVGVisualElement,
    VisualElementDragControls,
    addPointerEvent,
    createAnimationState,
    frame,
    getFeatureDefinitions,
    isAnimationControls,
    isControllingVariants,
    isVariantNode,
    resolveMotionValue,
    resolveVariant,
    resolveVariantFromProps,
    scrapeHTMLMotionValuesFromProps,
    scrapeSVGMotionValuesFromProps,
    setFeatureDefinitions,
    type AnyResolvedKeyframe,
    type HTMLRenderState,
    type MotionNodeOptions,
    type PanHandler,
    type PanInfo,
    type PresenceContextProps,
    type ReducedMotionConfig,
    type ResolvedValues,
    type SVGRenderState,
    type ScrapeMotionValuesFromProps,
    type VisualElement
} from 'motion-dom'

/**
 * Variant labels inherited from the nearest motion ancestor.
 *
 * Mirrors the subset of upstream's `MotionContext` that `makeLatestValues`
 * consumes (`framer-motion/src/context/MotionContext/index.ts`).
 */
export interface MotionVariantContext {
    /** Parent's `initial` variant label(s). */
    initial?: unknown
    /** Parent's `animate` variant label(s). */
    animate?: unknown
}

/**
 * Props for the animation feature's enable check.
 *
 * Port of `framer-motion/src/motion/features/definitions.ts:5-24` — the
 * `animation` entry only.
 */
const ANIMATION_FEATURE_PROPS = [
    'animate',
    'variants',
    'whileHover',
    'whileTap',
    'exit',
    'whileInView',
    'whileFocus',
    'whileDrag',
    'whilePinch'
] as const

/**
 * The animation feature: gives a VisualElement its `animationState`.
 *
 * Port of `framer-motion/src/motion/features/animation/index.ts`. The upstream
 * `mount()` subscribes `props.animate` when it is an `AnimationControls`
 * instance; svelte-motion's `animationControls` object shape differs from
 * upstream's, so the subscription is guarded to a no-op for now.
 */
export class AnimationFeature extends Feature<unknown> {
    private unmountControls?: () => void

    /**
     * @param node VisualElement this feature is attached to.
     */
    constructor(node: VisualElement) {
        super(node)
        // We dynamically generate the AnimationState manager as it contains a
        // reference to the underlying animation library (upstream comment).
        node.animationState ||= createAnimationState(node)
    }

    private updateAnimationControlsSubscription(): void {
        const { animate } = this.node.getProps() as { animate?: unknown }
        // plan 002: svelte-motion's AnimationControlsDefinition is not
        // upstream's AnimationControls, so `subscribe` is absent and this is a
        // no-op guard. The container also excludes controls objects from the
        // `animate` prop it hands the VisualElement.
        if (isAnimationControls(animate) && typeof animate.subscribe === 'function') {
            this.unmountControls = animate.subscribe(this.node)
        }
    }

    /**
     * Subscribe any provided animation controls to this VisualElement.
     *
     * @returns Nothing.
     */
    mount(): void {
        this.updateAnimationControlsSubscription()
    }

    /**
     * Re-subscribe when the `animate` prop identity changes.
     *
     * @returns Nothing.
     */
    update(): void {
        const { animate } = this.node.getProps() as { animate?: unknown }
        const { animate: prevAnimate } = (this.node.prevProps ?? {}) as { animate?: unknown }
        if (animate !== prevAnimate) {
            this.updateAnimationControlsSubscription()
        }
    }

    /**
     * Reset the animation state and drop any controls subscription.
     *
     * @returns Nothing.
     */
    unmount(): void {
        this.node.animationState?.reset()
        this.unmountControls?.()
    }
}

/**
 * Whether the animation feature applies to a set of motion props.
 *
 * @param props Motion node props.
 * @returns `true` when any animation-driving prop is present.
 */
export const isAnimationFeatureEnabled = (props: MotionNodeOptions): boolean =>
    ANIMATION_FEATURE_PROPS.some((name) => !!props[name as keyof MotionNodeOptions])

/** Monotonic id per exit-feature instance, mirroring upstream's module counter. */
let exitFeatureId = 0

/**
 * The exit feature: turns presence changes into `setActive('exit', …)`.
 *
 * Port of `framer-motion/src/motion/features/animation/exit.ts` @ v14.9.1
 * (#4049). Exit is the HIGHEST priority entry in `variantPriorityOrder`, so
 * routing it through the animationState gives it the same protected-keys
 * semantics as every other variant type instead of a bespoke sequence.
 *
 * Three behaviours, all upstream's:
 * - `mount()` registers with the presence context, then runs `update()` so an
 *   element that mounts already exiting starts its exit straight away.
 * - leaving (`isPresent` false) → `setActive('exit', true)`, and
 *   `onExitComplete(id)` once that promise resolves.
 * - re-entering after a COMPLETED exit → jump values to the resolved `initial`,
 *   `animationState.reset()`, `animateChanges()`; re-entering mid-exit just
 *   deactivates exit.
 *
 * Presence is compared with the feature's own exit state, not the previous
 * presence context, so repeated updates while absent never restart the exit.
 */
export class ExitAnimationFeature extends Feature<unknown> {
    private id: number = exitFeatureId++

    /** The running exit animation, or `true` once it has completed. */
    private exit?: Promise<unknown> | true

    /**
     * React to a presence flip.
     *
     * @returns Nothing.
     */
    update(): void {
        const { presenceContext, animationState } = this.node

        if (!presenceContext || !animationState) return

        const { isPresent, onExitComplete } = presenceContext

        // framer-motion exit.ts @ v14.9.1 (#4049): compare presence with our
        // own exit, not the previous presence context. An element can mount
        // already exiting (e.g. first rendered inside an exiting child), and
        // then both contexts have isPresent: false.
        if (isPresent === !this.exit) return

        if (isPresent) {
            // Re-entering. If the exit already finished the element sits at the
            // exit target, so rewind to `initial` before replaying the enter —
            // otherwise the enter animates from the exited position.
            if (this.exit === true) {
                const { initial, custom } = this.node.getProps() as {
                    initial?: unknown
                    custom?: unknown
                }
                if (
                    typeof initial === 'string' ||
                    (typeof initial === 'object' && initial !== null && !Array.isArray(initial))
                ) {
                    const resolved = resolveVariant(this.node, initial as never, custom)
                    if (resolved) {
                        const target = { ...resolved } as Record<string, unknown>
                        delete target.transition
                        delete target.transitionEnd
                        for (const key of Object.keys(target)) {
                            const value = target[key] as string | number | undefined | null
                            if (value === undefined || value === null) continue
                            this.node.getValue(key)?.jump(value)
                        }
                    }
                }
                // Match upstream: a retained child re-entering after exit is
                // no longer an initial child, even when initial was false.
                this.node.blockInitialAnimation = false
                animationState.reset()
                void animationState.animateChanges()
            } else {
                void animationState.setActive('exit', false)
            }

            this.exit = undefined
            return
        }

        const exit = (this.exit = animationState.setActive('exit', true))

        if (onExitComplete) {
            void exit.then(() => {
                // An exit can resolve after the element has re-entered, e.g.
                // when its final tick lands in the stop() of the enter. Only
                // the current promise may complete this presence cycle.
                if (this.exit !== exit) return
                this.exit = true
                onExitComplete(this.id)
            })
        }
    }

    /**
     * Register with the presence context, then start the exit of an element
     * that mounts already exiting.
     *
     * @returns Nothing.
     */
    mount(): void {
        const { register } = this.node.presenceContext ?? {}
        // framer-motion motion/features/animation/exit.ts @ v14.5.0 (#2503):
        // pass the node so popLayout can find the outermost motion element.
        if (register) this.unmount = register(this.id, this.node)
        // framer-motion exit.ts @ v14.9.1 (#4049): start the exit of an
        // element that mounts already exiting.
        this.update()
    }

    /**
     * Replaced by `register`'s unregister function in {@link mount}.
     *
     * @returns Nothing.
     */
    unmount(): void {}
}

/**
 * Whether the exit feature applies to a set of motion props.
 *
 * @param props Motion node props.
 * @returns `true` when an `exit` definition is present.
 */
export const isExitFeatureEnabled = (props: MotionNodeOptions): boolean => !!props.exit

/**
 * The drag feature: drives `drag` with motion-dom's `VisualElementDragControls`.
 *
 * Port of `framer-motion/src/gestures/drag/index.ts` (v14.6.0). Registered by
 * {@link registerMotionFeatures}; enabled by {@link isDragFeatureEnabled}.
 *
 * Two documented Svelte deviations (re-check both on each Motion bump):
 *
 * 1. The feature can be instantiated by a props-sync pass before the
 *    VisualElement has an instance, in which case `addListeners()` has no
 *    element to bind. Listener attachment is retried on the next `update()`.
 * 2. React re-measures on every commit via `MeasureLayout`, which re-fires the
 *    projection `'measure'` event the controller resolves ref constraints from.
 *    Here, a `dragConstraints` change re-fires `'measure'` explicitly.
 *
 * @example
 * ```ts
 * setFeatureDefinitions({
 *     drag: { isEnabled: isDragFeatureEnabled, Feature: DragGestureFeature }
 * })
 * ```
 */
export class DragGestureFeature extends Feature<HTMLElement> {
    controls: VisualElementDragControls
    private removeGroupControls: () => void = () => {}
    private removeListeners: (() => void) | null = null

    /**
     * @param node VisualElement this feature is attached to.
     */
    constructor(node: VisualElement<HTMLElement>) {
        super(node)
        this.controls = new VisualElementDragControls(node)
    }

    /**
     * Subscribe this feature's controller to the `dragControls` prop, if any.
     *
     * @returns Nothing.
     */
    private subscribeControls(): void {
        const { dragControls } = this.node.getProps() as { dragControls?: DragControls }
        if (dragControls) {
            this.removeGroupControls = dragControls.subscribe(this.controls)
        }
    }

    /**
     * Attach the controller's pointerdown listener once the element exists
     * (Svelte deviation 1).
     *
     * @returns Nothing.
     */
    private attachListeners(): void {
        if (this.removeListeners || !this.node.current) return
        this.removeListeners = this.controls.addListeners() ?? null
    }

    /**
     * Subscribe to `dragControls` and attach the pointerdown listener.
     *
     * @returns Nothing.
     */
    mount(): void {
        this.subscribeControls()
        this.attachListeners()
    }

    /**
     * Re-subscribe on a `dragControls` identity change, retry listener
     * attachment, end a live gesture when `drag` turns off, and re-measure
     * when `dragConstraints` changes.
     *
     * @returns Nothing.
     */
    update(): void {
        // Svelte deviation 1: retry when the instance wasn't ready at mount.
        this.attachListeners()
        const { dragControls, drag } = this.node.getProps() as {
            dragControls?: unknown
            drag?: MotionNodeOptions['drag']
        }
        const { dragControls: prev, drag: prevDrag } = (this.node.prevProps ?? {}) as {
            dragControls?: unknown
            drag?: MotionNodeOptions['drag']
        }
        if (dragControls !== prev) {
            this.removeGroupControls()
            this.removeGroupControls = () => {}
            this.subscribeControls()
        }
        /**
         * If drag is disabled mid-gesture, for instance from onDrag, end the
         * gesture as if released. This must happen before this render's
         * layout change is processed, otherwise the element is still
         * animation-blocked, so it jumps to its new layout and keeps that
         * jump as a drag offset, which release wouldn't animate away as
         * drag is now disabled.
         */
        if (prevDrag && !drag) this.controls.stop(undefined, undefined, prevDrag)
        // Svelte deviation 2: React re-measures (and so re-fires the projection
        // 'measure' event the controller resolves ref constraints from) on
        // every commit via MeasureLayout. A `dragConstraints` ref bound after
        // mount would otherwise never be measured or observed here.
        const { dragConstraints } = this.node.getProps()
        const { dragConstraints: prevConstraints } = (this.node.prevProps ?? {}) as {
            dragConstraints?: unknown
        }
        const projection = this.node.projection as
            | {
                  layout?: { layoutBox: unknown }
                  notifyListeners: (name: string, ...args: unknown[]) => void
              }
            | undefined
        if (dragConstraints !== prevConstraints && projection?.layout) {
            projection.notifyListeners('measure', projection.layout.layoutBox)
        }
    }

    /**
     * Detach listeners; end the pan session unless a drag is live.
     *
     * @returns Nothing.
     */
    unmount(): void {
        this.removeGroupControls()
        this.removeListeners?.()
        this.removeListeners = null
        if (!this.controls.isDragging) this.controls.endPanSession()
    }
}

/**
 * Whether the drag feature applies (upstream `definitions.ts`: `drag`, `dragControls`).
 *
 * @param props Motion node props.
 * @returns `true` when `drag` or `dragControls` is set.
 */
export const isDragFeatureEnabled = (props: MotionNodeOptions): boolean =>
    !!(props.drag || (props as { dragControls?: unknown }).dragControls)

/** A public pan callback (`onPan`, `onPanStart`, `onPanSessionStart`, `onPanEnd`). */
type PanEventHandler = (event: PointerEvent, info: PanInfo) => void

/** `PanSession`'s `transformPagePoint` option type. */
type PanTransformPagePoint = NonNullable<
    ConstructorParameters<typeof PanSession>[2]
>['transformPagePoint']

/** The pan callbacks `PanGestureFeature` reads off the VisualElement props. */
interface PanGestureProps {
    onPanSessionStart?: PanEventHandler
    onPanStart?: PanEventHandler
    onPan?: PanEventHandler
    onPanEnd?: PanEventHandler
}

/**
 * Defer a pan callback to Motion's `update` step.
 *
 * Port of `packages/framer-motion/src/gestures/pan/index.ts:11-16 @v14.7.1`.
 * `PanSession` only ever delivers pointer events, but types its handlers with
 * `Event`, hence the narrowing cast.
 *
 * @param handler The user's callback, if any.
 * @returns A session handler that schedules `handler` with `frame.update`.
 */
const asyncPanHandler =
    (handler?: PanEventHandler): PanHandler =>
    (event, info) => {
        if (handler) {
            frame.update(() => handler(event as PointerEvent, info), false, true)
        }
    }

/**
 * The pan feature: reports `onPanSessionStart`/`onPanStart`/`onPan`/`onPanEnd`
 * from motion-dom's `PanSession`.
 *
 * Port of `framer-motion/src/gestures/pan/index.ts` (v14.7.1). Registered by
 * {@link registerMotionFeatures}; enabled by {@link isPanFeatureEnabled}. Like
 * upstream it runs alongside the drag feature when both are enabled.
 *
 * One documented Svelte deviation (re-check on each Motion bump): the feature
 * can be instantiated by a props-sync pass before the VisualElement has an
 * instance, so the pointerdown listener is attached on the first `mount()` or
 * `update()` that sees `node.current` (same as {@link DragGestureFeature}).
 *
 * @example
 * ```ts
 * setFeatureDefinitions({
 *     pan: { isEnabled: isPanFeatureEnabled, Feature: PanGestureFeature }
 * })
 * ```
 */
export class PanGestureFeature extends Feature<Element> {
    private session?: PanSession
    private removePointerDownListener: (() => void) | null = null

    /**
     * Start a pan session for a pointerdown on the element.
     *
     * @param pointerDownEvent The originating pointerdown.
     * @returns Nothing.
     */
    onPointerDown(pointerDownEvent: PointerEvent): void {
        this.session = new PanSession(pointerDownEvent, this.createPanHandlers(), {
            // motion-dom types the getter's return as `any`.
            transformPagePoint: this.node.getTransformPagePoint() as PanTransformPagePoint,
            // Fixes https://github.com/motiondivision/motion/issues/2270
            contextWindow: this.node.current?.ownerDocument.defaultView
        })
    }

    /**
     * Build the session handlers from the node's current props.
     *
     * Start/move callbacks run on `frame.update`; `onPanEnd` on
     * `frame.postRender` (upstream `pan/index.ts:35-50`).
     *
     * @returns The `PanSession` handler set.
     */
    createPanHandlers(): {
        onSessionStart: PanHandler
        onStart: PanHandler
        onMove: PanHandler
        onEnd: PanHandler
    } {
        const { onPanSessionStart, onPanStart, onPan, onPanEnd } =
            this.node.getProps() as PanGestureProps

        return {
            onSessionStart: asyncPanHandler(onPanSessionStart),
            onStart: asyncPanHandler(onPanStart),
            onMove: asyncPanHandler(onPan),
            onEnd: (event, info) => {
                delete this.session
                if (onPanEnd) {
                    frame.postRender(() => onPanEnd(event as PointerEvent, info))
                }
            }
        }
    }

    /**
     * Attach the pointerdown listener once the element exists (Svelte deviation).
     *
     * @returns Nothing.
     */
    private attachListener(): void {
        if (this.removePointerDownListener || !this.node.current) return
        this.removePointerDownListener = addPointerEvent(
            this.node.current,
            'pointerdown',
            (event: PointerEvent) => this.onPointerDown(event)
        )
    }

    /**
     * Attach the pointerdown listener.
     *
     * @returns Nothing.
     */
    mount(): void {
        this.attachListener()
    }

    /**
     * Retry listener attachment and hot-swap the live session's handlers.
     *
     * @returns Nothing.
     */
    update(): void {
        this.attachListener()
        this.session?.updateHandlers(this.createPanHandlers())
    }

    /**
     * Detach the listener and end any live session.
     *
     * @returns Nothing.
     */
    unmount(): void {
        this.removePointerDownListener?.()
        this.removePointerDownListener = null
        this.session?.end()
    }
}

/**
 * Whether the pan feature applies (upstream `definitions.ts:21`: `onPan`,
 * `onPanStart`, `onPanSessionStart`, `onPanEnd`).
 *
 * @param props Motion node props.
 * @returns `true` when any pan callback is set.
 */
export const isPanFeatureEnabled = (props: MotionNodeOptions): boolean => {
    const { onPan, onPanStart, onPanSessionStart, onPanEnd } = props as PanGestureProps
    return !!(onPan || onPanStart || onPanSessionStart || onPanEnd)
}

let featuresRegistered = false

/**
 * Register svelte-motion's motion-dom feature definitions.
 *
 * motion-dom ships the feature *registry* but zero feature implementations —
 * the consumer registers them. `setFeatureDefinitions` REPLACES the registry
 * wholesale, so this merges into whatever is already registered and is
 * idempotent: `LazyMotion` may mount many components, and the registry is
 * global, so it must never be clobbered per component.
 *
 * @returns Nothing.
 *
 * @example
 * ```ts
 * registerMotionFeatures()
 * ```
 */
export const registerMotionFeatures = (): void => {
    if (featuresRegistered) return
    featuresRegistered = true
    setFeatureDefinitions({
        ...getFeatureDefinitions(),
        animation: {
            isEnabled: isAnimationFeatureEnabled,
            Feature: AnimationFeature as never
        },
        exit: {
            isEnabled: isExitFeatureEnabled,
            Feature: ExitAnimationFeature as never
        },
        drag: {
            isEnabled: isDragFeatureEnabled,
            Feature: DragGestureFeature as never
        },
        pan: {
            isEnabled: isPanFeatureEnabled,
            Feature: PanGestureFeature as never
        }
    })
}

/**
 * Build the mutable render-state buffer a VisualElement renders through.
 *
 * Port of `framer-motion/src/render/html/utils/create-render-state.ts` and
 * `framer-motion/src/render/svg/utils/create-render-state.ts`.
 *
 * @param isSVG Whether the element is an SVG element (adds the `attrs` buffer).
 * @returns A fresh render state.
 *
 * @example
 * ```ts
 * const renderState = createRenderState(false)
 * ```
 */
export function createRenderState(isSVG: true): SVGRenderState
export function createRenderState(isSVG: false): HTMLRenderState
export function createRenderState(isSVG: boolean): HTMLRenderState | SVGRenderState
export function createRenderState(isSVG: boolean): HTMLRenderState | SVGRenderState {
    const html: HTMLRenderState = {
        style: {},
        transform: {},
        transformOrigin: {},
        vars: {}
    }
    return isSVG ? { ...html, attrs: {} } : html
}

/** Options for {@link makeLatestValues}. */
export interface MakeLatestValuesOptions {
    /**
     * Whether `style.opacity` is a MotionValue. Callers that leave `style` out
     * of `props` pass it here, so the opacity-0 → 0.001 seed rule still exempts
     * a MotionValue-driven opacity, as upstream does via the scrape.
     */
    hasStyleOpacityMotionValue?: boolean
    /**
     * Optional output map populated with the first-render values of any
     * MotionValues scraped from `props` (for example SVG attribute
     * MotionValues). Mirrors upstream's `rendered` parameter in
     * `use-visual-state.ts` (`makeLatestValues` @ v15.0.3, #4160), so a node
     * created later can tell which bound MotionValues changed before features
     * loaded.
     */
    renderedMotionValues?: ResolvedValues
}

/**
 * Resolve the values a VisualElement should start life holding.
 *
 * Port of `framer-motion/src/motion/utils/use-visual-state.ts:60-132`
 * (`makeLatestValues`): scrape MotionValues off the props, inherit variant
 * labels from the parent when this node is a non-controlling variant node,
 * pick `initial` unless the initial animation is blocked (then `animate`),
 * resolve it through `resolveVariantFromProps`, copy target keys (keyframe
 * arrays collapse to index 0, or to the LAST keyframe when the initial
 * animation is blocked), then apply `transitionEnd`.
 *
 * An opacity of exactly `0` picked from the target is seeded as `0.001`, as
 * Motion 15 does (`use-visual-state.ts` @ v15.0.0): browsers don't count
 * content at opacity 0 as painted, so FCP/LCP would otherwise wait for the
 * entrance animation to end. A blocked initial animation keeps `0` (the value
 * it rests at), so does a `transitionEnd` value, and so does an opacity a
 * MotionValue drives (from the scrape, or flagged by the caller).
 *
 * @param props Motion node props.
 * @param context Variant labels inherited from the nearest motion ancestor.
 * @param presenceContext Presence context, or `null` when not inside presence.
 * @param scrapeMotionValues Renderer-specific MotionValue scraper.
 * @param options See {@link MakeLatestValuesOptions}.
 * @returns The resolved starting values.
 *
 * @example
 * ```ts
 * const latestValues = makeLatestValues(
 *     { initial: { opacity: 0 } },
 *     {},
 *     null,
 *     scrapeHTMLMotionValuesFromProps
 * )
 * // → { opacity: 0.001 }
 * ```
 */
export const makeLatestValues = (
    props: MotionNodeOptions,
    context: MotionVariantContext,
    presenceContext: PresenceContextProps | null,
    scrapeMotionValues: ScrapeMotionValuesFromProps,
    options: MakeLatestValuesOptions = {}
): ResolvedValues => {
    const values: ResolvedValues = {}

    const motionValues = scrapeMotionValues(props, {})
    const opacityIsMotionValue = !!motionValues.opacity || !!options.hasStyleOpacityMotionValue
    for (const key of Object.keys(motionValues)) {
        const resolved = resolveMotionValue(motionValues[key])
        values[key] = resolved
        if (options.renderedMotionValues) options.renderedMotionValues[key] = resolved
    }

    let { initial, animate } = props as { initial?: unknown; animate?: unknown }
    const controllingVariants = isControllingVariants(props)
    const variantNode = isVariantNode(props)

    if (
        context &&
        variantNode &&
        !controllingVariants &&
        (props as { inherit?: boolean }).inherit !== false
    ) {
        if (initial === undefined) initial = context.initial
        if (animate === undefined) animate = context.animate
    }

    let isInitialAnimationBlocked = presenceContext ? presenceContext.initial === false : false
    isInitialAnimationBlocked = isInitialAnimationBlocked || initial === false

    const variantToSet = isInitialAnimationBlocked ? animate : initial

    if (variantToSet && typeof variantToSet !== 'boolean' && !isAnimationControls(variantToSet)) {
        const list = Array.isArray(variantToSet) ? variantToSet : [variantToSet]
        for (let i = 0; i < list.length; i++) {
            const resolved = resolveVariantFromProps(props, list[i] as never)
            if (!resolved) continue

            const { transitionEnd } = resolved
            const target: Record<string, unknown> = { ...resolved }
            delete target.transitionEnd
            delete target.transition
            for (const key of Object.keys(target)) {
                let valueTarget = target[key]

                if (Array.isArray(valueTarget)) {
                    /**
                     * Take final keyframe if the initial animation is blocked
                     * because we want to initialise at the end of that blocked
                     * animation (upstream comment).
                     */
                    const index = isInitialAnimationBlocked ? valueTarget.length - 1 : 0
                    valueTarget = valueTarget[index]
                }

                if (valueTarget !== null) {
                    /**
                     * Opacity 0 renders as 0.001 on the server and at the first
                     * mount, so the content counts as painted for FCP/LCP. A
                     * MotionValue-driven opacity keeps its own value, and a
                     * blocked initial animation keeps 0, the value it rests at
                     * (upstream use-visual-state.ts @ v15.0.0).
                     */
                    values[key] = (
                        key === 'opacity' &&
                        valueTarget === 0 &&
                        !isInitialAnimationBlocked &&
                        !opacityIsMotionValue
                            ? 0.001
                            : valueTarget
                    ) as AnyResolvedKeyframe
                }
            }
            for (const key of Object.keys(transitionEnd ?? {})) {
                values[key] = (transitionEnd as Record<string, AnyResolvedKeyframe>)[key]
            }
        }
    }

    return values
}

/** Options for {@link createMotionVisualElement}. */
export interface CreateMotionVisualElementOptions {
    /** Motion node props (the upstream `MotionProps` subset motion-dom reads). */
    props: MotionNodeOptions
    /** Parent VisualElement from the motion tree context, if any. */
    parent?: VisualElement | null
    /** Presence context, or `null` when not inside `AnimatePresence`. */
    presenceContext?: PresenceContextProps | null
    /** Reduced-motion policy from `MotionConfig`. */
    reducedMotionConfig?: ReducedMotionConfig
    /** Skip animations entirely (static rendering). */
    skipAnimations?: boolean
    /** Whether the rendered element is an SVG element. */
    isSVG?: boolean
    /** Block the initial animation (presence re-entry). */
    blockInitialAnimation?: boolean
    /** Variant labels inherited from the nearest motion ancestor. */
    context?: MotionVariantContext
    /**
     * Seed `latestValues` from the props via {@link makeLatestValues}
     * (default `true`, matching upstream).
     *
     * Pass `false` while the VisualElement is not yet the renderer: the
     * projection node holds `latestValues` BY REFERENCE
     * (`new HTMLProjectionNode(visualElement.latestValues, …)`) and treats the
     * transform keys in it as transforms currently applied to the element. A
     * node seeded with an `initial`/`animate` target it has not actually
     * rendered therefore reports a wrong box out of `measure()`/scale
     * correction. plan 002 turns seeding on together with rendering.
     */
    seedLatestValues?: boolean
    /**
     * An explicit seed for `latestValues`. When given it is used instead of
     * {@link makeLatestValues}, and `seedLatestValues` is ignored.
     *
     * For a node created after its component's first render (an `m` whose
     * LazyMotion bundle arrives late). Upstream seeds every node from the
     * constant first-render `visualState` (`motion/utils/use-visual-state.ts:134-142`,
     * `useConstant(make)`). The VisualElement constructor then keeps a style
     * MotionValue that changed since the first render (it wins over `initial`)
     * and resets an unchanged one to that seed (`motion-dom`
     * `render/VisualElement.ts` constructor @ v15.0.3, #4160).
     * Pass the values captured at the first render to match.
     */
    latestValues?: ResolvedValues
    /**
     * First-render values of MotionValues scraped from `props` when
     * `latestValues` was captured (upstream `visualState.motionValues`
     * @ v15.0.3, #4160). Forwarded to the VisualElement constructor so a late
     * node keeps any scraped MotionValue (such as an SVG attribute) that
     * changed before features loaded.
     */
    motionValues?: ResolvedValues
    /**
     * Forwarded to {@link makeLatestValues}: whether `style.opacity` is a
     * MotionValue (`props` is passed without `style` at creation).
     */
    hasStyleOpacityMotionValue?: boolean
}

/**
 * Create the single motion-dom VisualElement backing one motion component.
 *
 * There must be exactly ONE VisualElement per DOM element: motion-dom's
 * `visualElementStore` is its `nodeStore`, a `WeakMap<instance, node>`
 * populated inside `VisualElement.mount()`. It also holds the plain
 * `MotionNode`s that `animate()` and the style/SVG effects create, so two
 * VisualElements on the same element would overwrite each other's entry and
 * double-render.
 *
 * @param options Creation options; see {@link CreateMotionVisualElementOptions}.
 * @returns A new `HTMLVisualElement` or `SVGVisualElement` (projection allowed).
 *
 * @example
 * ```ts
 * const ve = createMotionVisualElement({ props: { animate: { opacity: 1 } } })
 * ve.mount(element)
 * ```
 */
export const createMotionVisualElement = (
    options: CreateMotionVisualElementOptions
    // `any`: VisualElement<T> is invariant in T (BindValue<T>), as upstream types it in create-projection-node.ts:303 @ v15.0.0
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
): VisualElement<any> => {
    registerMotionFeatures()

    const {
        props,
        parent = null,
        presenceContext = null,
        reducedMotionConfig,
        skipAnimations,
        isSVG = false,
        blockInitialAnimation,
        context = {},
        seedLatestValues = true,
        latestValues: seed,
        motionValues,
        hasStyleOpacityMotionValue
    } = options

    const scrape = isSVG ? scrapeSVGMotionValuesFromProps : scrapeHTMLMotionValuesFromProps
    const latestValues = seed
        ? { ...seed }
        : seedLatestValues
          ? makeLatestValues(props, context, presenceContext, scrape, {
                hasStyleOpacityMotionValue
            })
          : {}
    const shared = {
        parent: parent ?? undefined,
        props,
        presenceContext,
        reducedMotionConfig,
        skipAnimations,
        blockInitialAnimation
    }

    if (isSVG) {
        return new SVGVisualElement(
            {
                ...shared,
                visualState: {
                    latestValues,
                    ...(motionValues ? { motionValues } : {}),
                    renderState: createRenderState(true)
                }
            },
            { allowProjection: true }
        )
    }

    return new HTMLVisualElement(
        {
            ...shared,
            visualState: {
                latestValues,
                ...(motionValues ? { motionValues } : {}),
                renderState: createRenderState(false)
            }
        },
        { allowProjection: true }
    )
}
