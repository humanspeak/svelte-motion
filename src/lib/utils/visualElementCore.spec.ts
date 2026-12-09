import {
    HTMLVisualElement,
    PanSession,
    SVGVisualElement,
    VisualElementDragControls,
    createAnimationState,
    getFeatureDefinitions,
    motionValue,
    scrapeHTMLMotionValuesFromProps,
    visualElementStore,
    type MotionNodeOptions
} from 'motion-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDragControls } from './dragControls.js'
import { MotionDomProjectionAdapter } from './motionDomProjection.js'
import {
    DragGestureFeature,
    ExitAnimationFeature,
    PanGestureFeature,
    createMotionVisualElement,
    createRenderState,
    isAnimationFeatureEnabled,
    isDragFeatureEnabled,
    isExitFeatureEnabled,
    isPanFeatureEnabled,
    makeLatestValues,
    registerMotionFeatures
} from './visualElementCore.js'

/**
 * motion-dom VisualElement foundation (#449, plan 001).
 *
 * `makeLatestValues` is the port of framer-motion's
 * `use-visual-state.ts:60-132` — the values a VisualElement starts life
 * holding. `createMotionVisualElement` is the single-VisualElement-per-element
 * factory; the store-identity tests below are the invariant that keeps two
 * VisualElements from ever fighting over one DOM node.
 */

/** `makeLatestValues` with the HTML scraper and no presence/variant context. */
const latest = (props: MotionNodeOptions, context = {}) =>
    makeLatestValues(props, context, null, scrapeHTMLMotionValuesFromProps)

describe('makeLatestValues', () => {
    it('copies an object `initial` target', () => {
        // Motion 15 renders initial opacity 0 as 0.001
        expect(latest({ initial: { opacity: 0, x: -20 } })).toEqual({ opacity: 0.001, x: -20 })
    })

    it('takes keyframe index 0 from an `initial` keyframe array', () => {
        expect(latest({ initial: { opacity: [0.2, 0.6, 1] } })).toEqual({ opacity: 0.2 })
    })

    it('takes the LAST keyframe of `animate` when `initial` is false', () => {
        // initial === false blocks the initial animation, so we initialise at
        // the END of that blocked animation (upstream use-visual-state.ts:110).
        expect(latest({ initial: false, animate: { opacity: [0, 0.5, 1] } })).toEqual({
            opacity: 1
        })
    })

    it('resolves from `animate` when `initial` is false', () => {
        expect(latest({ initial: false, animate: { opacity: 1, scale: 2 } })).toEqual({
            opacity: 1,
            scale: 2
        })
    })

    it('resolves a variant-label `initial` against the `variants` map', () => {
        expect(
            latest({
                initial: 'hidden',
                variants: { hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }
            })
            // Motion 15 renders initial opacity 0 as 0.001
        ).toEqual({ opacity: 0.001, y: 10 })
    })

    it('applies `transitionEnd` over the resolved target', () => {
        expect(
            latest({
                initial: 'hidden',
                variants: { hidden: { opacity: 0, transitionEnd: { display: 'none' } } }
            })
            // Motion 15 renders initial opacity 0 as 0.001
        ).toEqual({ opacity: 0.001, display: 'none' })
    })

    it('resolves a list of `initial` labels in order', () => {
        expect(
            latest({
                initial: ['a', 'b'],
                variants: { a: { opacity: 0, x: 5 }, b: { x: 50 } }
            })
            // Motion 15 renders initial opacity 0 as 0.001
        ).toEqual({ opacity: 0.001, x: 50 })
    })

    it('skips a null keyframe value (wildcard) rather than writing null', () => {
        // `null` is svelte-motion's wildcard channel ("keep the current
        // value"); it must never be written into latestValues as a literal.
        // Upstream MotionNodeOptions has no null channel; svelte-motion's own
        // public types legalize it (#453), hence the cast here.
        expect(latest({ initial: false, animate: { opacity: 1, x: null } as never })).toEqual({
            opacity: 1
        })
    })

    it('inherits the parent `initial` label for a non-controlling variant node', () => {
        // `variants` present but no variant label of its own → isVariantNode
        // true, isControllingVariants false (motion-dom
        // is-controlling-variants.mjs), so the parent's label applies.
        expect(
            latest(
                { variants: { hidden: { opacity: 0 }, visible: { opacity: 1 } } },
                {
                    initial: 'hidden'
                }
            )
            // Motion 15 renders initial opacity 0 as 0.001
        ).toEqual({ opacity: 0.001 })
    })

    it('does NOT inherit the parent label when the node controls its own variants', () => {
        expect(
            latest(
                { animate: 'visible', variants: { hidden: { opacity: 0 } } },
                {
                    initial: 'hidden'
                }
            )
        ).toEqual({})
    })

    it('honours a blocked initial animation from the presence context', () => {
        // presenceContext.initial === false blocks the initial animation the
        // same way `initial: false` does.
        expect(
            makeLatestValues(
                { initial: { opacity: 0 }, animate: { opacity: [0, 1] } },
                {},
                { initial: false } as never,
                scrapeHTMLMotionValuesFromProps
            )
        ).toEqual({ opacity: 1 })
    })

    // Motion 15 renders initial opacity 0 as 0.001 (framer-motion
    // `motion/utils/use-visual-state.ts` @ v15.0.0): browsers don't count
    // content at opacity 0 as painted, so FCP/LCP would wait for the entrance.
    describe('initial opacity 0 renders as 0.001 (Motion 15)', () => {
        it('maps an `initial` opacity 0 with an `animate` to 0.001', () => {
            expect(latest({ initial: { opacity: 0 }, animate: { opacity: 1 } })).toEqual({
                opacity: 0.001
            })
        })

        it('maps an `initial` opacity 0 with no `animate` to 0.001', () => {
            expect(latest({ initial: { opacity: 0 } })).toEqual({ opacity: 0.001 })
        })

        it('maps a first keyframe of 0 to 0.001', () => {
            expect(latest({ initial: { opacity: [0, 1] } })).toEqual({ opacity: 0.001 })
        })

        it('keeps 0 when `initial` is false (the blocked animation rests at 0)', () => {
            expect(latest({ initial: false, animate: { opacity: 0 } })).toEqual({ opacity: 0 })
        })

        it('keeps 0 when the presence context blocks the initial animation', () => {
            expect(
                makeLatestValues(
                    { animate: { opacity: 0 } },
                    {},
                    { initial: false } as never,
                    scrapeHTMLMotionValuesFromProps
                )
            ).toEqual({ opacity: 0 })
        })

        it('keeps a non-zero opacity', () => {
            expect(latest({ initial: { opacity: 0.5 } })).toEqual({ opacity: 0.5 })
        })

        it("keeps a string '0' (upstream checks `=== 0`)", () => {
            expect(latest({ initial: { opacity: '0' } })).toEqual({ opacity: '0' })
        })

        it('keeps a `transitionEnd` opacity 0', () => {
            expect(latest({ initial: { opacity: 0, transitionEnd: { opacity: 0 } } })).toEqual({
                opacity: 0
            })
        })

        it('maps only opacity, not other zero values', () => {
            expect(latest({ initial: { opacity: 0, x: 0, scale: 0 } })).toEqual({
                opacity: 0.001,
                x: 0,
                scale: 0
            })
        })

        it('keeps 0 when a scraped style MotionValue drives opacity', () => {
            expect(
                latest({
                    style: { opacity: motionValue(0) },
                    initial: { opacity: 0 },
                    animate: { opacity: 1 }
                } as never)
            ).toEqual({ opacity: 0 })
        })

        it('keeps 0 when the caller flags a style opacity MotionValue', () => {
            // The component creates its node without `style`, so the scrape
            // cannot see the MotionValue; the caller passes the fact in.
            expect(
                makeLatestValues(
                    { initial: { opacity: 0 }, animate: { opacity: 1 } },
                    {},
                    null,
                    scrapeHTMLMotionValuesFromProps,
                    { hasStyleOpacityMotionValue: true }
                )
            ).toEqual({ opacity: 0 })
        })
    })
})

describe('createRenderState', () => {
    it('builds the HTML render-state buffers', () => {
        expect(createRenderState(false)).toEqual({
            style: {},
            transform: {},
            transformOrigin: {},
            vars: {}
        })
    })

    it('adds the `attrs` buffer for SVG', () => {
        expect(createRenderState(true)).toEqual({
            style: {},
            transform: {},
            transformOrigin: {},
            vars: {},
            attrs: {}
        })
    })
})

describe('isAnimationFeatureEnabled', () => {
    it('is false with no animation props', () => {
        expect(isAnimationFeatureEnabled({})).toBe(false)
        expect(isAnimationFeatureEnabled({ layout: true })).toBe(false)
    })

    it.each(['animate', 'variants', 'whileHover', 'whileTap', 'exit', 'whileInView', 'whileFocus'])(
        'is true for `%s`',
        (prop) => {
            expect(isAnimationFeatureEnabled({ [prop]: {} })).toBe(true)
        }
    )
})

describe('registerMotionFeatures', () => {
    it('registers the animation feature exactly once across repeat calls', () => {
        registerMotionFeatures()
        const first = getFeatureDefinitions().animation
        expect(first).toBeDefined()
        expect(first!.Feature).toBeDefined()

        registerMotionFeatures()
        // Identity, not just presence: a second registration must not clobber
        // the global registry (LazyMotion mounts many components).
        expect(getFeatureDefinitions().animation).toBe(first)
    })
})

describe('isExitFeatureEnabled', () => {
    it('is true only when an `exit` definition is present', () => {
        expect(isExitFeatureEnabled({})).toBe(false)
        expect(isExitFeatureEnabled({ animate: {} })).toBe(false)
        expect(isExitFeatureEnabled({ exit: { opacity: 0 } })).toBe(true)
    })
})

describe('ExitAnimationFeature', () => {
    /** A mounted VE with an `exit` prop and a spied animationState. */
    const mountWithExit = (presence: Record<string, unknown> | null) => {
        const element = document.createElement('div')
        const ve = createMotionVisualElement({
            props: { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } },
            presenceContext: presence as never
        })
        ve.mount(element)
        ve.updateFeatures()
        const setActive = vi
            .spyOn(ve.animationState!, 'setActive')
            .mockImplementation(() => Promise.resolve())
        const animateChanges = vi
            .spyOn(ve.animationState!, 'animateChanges')
            .mockImplementation(() => Promise.resolve())
        const reset = vi.spyOn(ve.animationState!, 'reset')
        return { element, ve, setActive, animateChanges, reset }
    }

    it('registers with the presence context on mount without reporting completion', () => {
        const onExitComplete = vi.fn()
        const unregister = vi.fn()
        const register = vi.fn(() => unregister)
        const { ve, element } = mountWithExit({
            id: 'p1',
            isPresent: true,
            register,
            onExitComplete
        })

        // Upstream `exit.ts` @ v14.9.1 (#4049): register and keep the
        // unregister as the feature's unmount; no completion on mount.
        expect(onExitComplete).not.toHaveBeenCalled()
        expect(register).toHaveBeenCalledTimes(1)
        // Upstream `exit.ts:81` @ v14.5.0 (#2503): the node rides along so
        // popLayout can find the outermost motion element.
        expect((register.mock.calls[0] as unknown[])[1]).toBe(ve)
        expect(typeof register.mock.results[0].value).toBe('function')

        ve.unmount()
        expect(unregister).toHaveBeenCalledTimes(1)
        visualElementStore.delete(element)
    })

    it('drives setActive("exit", true) when presence flips to absent, then reports completion', async () => {
        const onExitComplete = vi.fn()
        const { ve, element, setActive } = mountWithExit({
            id: 'p1',
            isPresent: true,
            register: () => () => {},
            onExitComplete
        })
        onExitComplete.mockClear()

        ve.update(ve.getProps(), {
            id: 'p1',
            isPresent: false,
            register: () => () => {},
            onExitComplete
        })
        ve.updateFeatures()

        expect(setActive).toHaveBeenCalledWith('exit', true)
        // Completion is reported only after the exit animation resolves.
        await Promise.resolve()
        await Promise.resolve()
        expect(onExitComplete).toHaveBeenCalledTimes(1)

        ve.unmount()
        visualElementStore.delete(element)
    })

    /**
     * A VE whose animationState is spied BEFORE the first `updateFeatures()`,
     * so the exit feature's `mount()` is observable. `AnimationFeature` keeps
     * a pre-existing animationState (`node.animationState ||= …`).
     */
    const createWithSpiedExit = (presence: Record<string, unknown>) => {
        const element = document.createElement('div')
        const ve = createMotionVisualElement({
            props: { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } },
            presenceContext: presence as never
        })
        ve.animationState = createAnimationState(ve)
        const setActive = vi
            .spyOn(ve.animationState, 'setActive')
            .mockImplementation(() => Promise.resolve())
        vi.spyOn(ve.animationState, 'animateChanges').mockImplementation(() => Promise.resolve())
        ve.mount(element)
        return { element, ve, setActive }
    }

    // framer-motion exit.ts @ v14.9.1 (#4049): `mount()` registers and then
    // calls `update()`; it no longer reports completion straight away.
    it("doesn't report completion when it mounts", () => {
        const onExitComplete = vi.fn()
        const register = vi.fn(() => () => {})
        const { ve, element } = createWithSpiedExit({
            id: 'p1',
            isPresent: true,
            register,
            onExitComplete
        })
        ve.updateFeatures()

        expect(onExitComplete).not.toHaveBeenCalled()
        expect(register).toHaveBeenCalledTimes(1)

        ve.unmount()
        visualElementStore.delete(element)
    })

    it('starts the exit when it mounts already exiting, without a further update', async () => {
        const onExitComplete = vi.fn()
        // The feature registers under its own id; capture it from `register`.
        const register = vi.fn<(id: number) => () => void>(() => () => {})
        const { ve, element, setActive } = createWithSpiedExit({
            id: 'p1',
            isPresent: false,
            register,
            onExitComplete
        })
        // The feature's mount runs inside this single call.
        ve.updateFeatures()

        expect(setActive).toHaveBeenCalledExactlyOnceWith('exit', true)
        await Promise.resolve()
        await Promise.resolve()
        expect(onExitComplete).toHaveBeenCalledExactlyOnceWith(register.mock.calls[0][0])

        ve.unmount()
        visualElementStore.delete(element)
    })

    it('starts the exit once when presence stays false across updates', () => {
        const absent = {
            id: 'p1',
            isPresent: false,
            register: () => () => {},
            onExitComplete: vi.fn()
        }
        const { ve, element, setActive } = createWithSpiedExit(absent)
        ve.updateFeatures()
        ve.update(ve.getProps(), absent)
        ve.updateFeatures()

        expect(setActive).toHaveBeenCalledExactlyOnceWith('exit', true)

        ve.unmount()
        visualElementStore.delete(element)
    })

    it('starts one exit for a descendant mounted into an already absent context', async () => {
        const onExitComplete = vi.fn()
        const absent = { id: 'late', isPresent: false, register: () => () => {}, onExitComplete }
        const { ve, element, setActive } = createWithSpiedExit(absent)
        const pending = Promise.withResolvers<void>()
        setActive.mockReturnValue(pending.promise)
        // The exit starts from mount(); later updates must not restart it.
        ve.updateFeatures()
        ve.update(ve.getProps(), absent)
        ve.updateFeatures()
        ve.updateFeatures()
        expect(setActive).toHaveBeenCalledExactlyOnceWith('exit', true)
        expect(onExitComplete).not.toHaveBeenCalled()
        pending.resolve()
        await pending.promise
        expect(onExitComplete).toHaveBeenCalledTimes(1)
        ve.updateFeatures()
        expect(setActive).toHaveBeenCalledTimes(1)
        ve.unmount()
        visualElementStore.delete(element)
    })

    it('resets and replays the enter when re-entering after a COMPLETED exit', async () => {
        const onExitComplete = vi.fn()
        const present = {
            id: 'p1',
            isPresent: true,
            register: () => () => {},
            onExitComplete
        }
        const { ve, element, setActive, animateChanges, reset } = mountWithExit(present)

        // Give `opacity` a live MotionValue sitting at the EXIT target, which is
        // where a completed exit leaves it. `animateChanges` is mocked here, so
        // nothing else would create one, and upstream only rewinds values that
        // already exist (`getValue(key)?.jump(...)`).
        ve.getValue('opacity', 0)?.jump(0.87)
        expect(ve.getValue('opacity')?.get()).toBe(0.87)

        // Leave, and let the exit promise settle so `isExitComplete` is set.
        ve.update(ve.getProps(), { ...present, isPresent: false })
        ve.updateFeatures()
        await Promise.resolve()
        await Promise.resolve()

        setActive.mockClear()
        animateChanges.mockClear()

        // Initial animation suppression must not suppress a retained child's
        // re-entry after its exit has already completed.
        ve.blockInitialAnimation = true
        reset.mockImplementationOnce(() => {
            expect(ve.blockInitialAnimation).toBe(false)
        })
        animateChanges.mockImplementationOnce(() => {
            expect(ve.blockInitialAnimation).toBe(false)
            return Promise.resolve()
        })

        // Re-enter.
        ve.update(ve.getProps(), { ...present, isPresent: true })
        ve.updateFeatures()

        // Values rewound to the resolved `initial`, state reset, enter replayed
        // (upstream `exit.ts:19-56`).
        expect(ve.getValue('opacity')?.get()).toBe(0)
        expect(reset).toHaveBeenCalled()
        expect(animateChanges).toHaveBeenCalled()

        ve.unmount()
        visualElementStore.delete(element)
    })

    it('only deactivates exit when re-entering MID-exit (no reset, no replay)', () => {
        const present = {
            id: 'p1',
            isPresent: true,
            register: () => () => {},
            onExitComplete: undefined
        }
        const { ve, element, setActive, animateChanges, reset } = mountWithExit(present)

        // Leave, but do NOT let the exit complete (no onExitComplete wired, so
        // `isExitComplete` never flips).
        ve.update(ve.getProps(), { ...present, isPresent: false })
        ve.updateFeatures()
        setActive.mockClear()
        reset.mockClear()
        animateChanges.mockClear()

        ve.update(ve.getProps(), { ...present, isPresent: true })
        ve.updateFeatures()

        expect(setActive).toHaveBeenCalledWith('exit', false)
        expect(reset).not.toHaveBeenCalled()
        expect(animateChanges).not.toHaveBeenCalled()

        ve.unmount()
        visualElementStore.delete(element)
    })

    it('ignores a superseded exit promise while the next exit is pending', async () => {
        const onExitComplete = vi.fn()
        const present = { id: 'p1', isPresent: true, register: () => () => {}, onExitComplete }
        const { ve, element, setActive } = mountWithExit(present)
        const first = Promise.withResolvers<void>()
        const second = Promise.withResolvers<void>()
        setActive
            .mockImplementationOnce(() => first.promise)
            .mockImplementationOnce(() => Promise.resolve())
            .mockImplementationOnce(() => second.promise)
        onExitComplete.mockClear()

        for (const isPresent of [false, true, false]) {
            ve.update(ve.getProps(), { ...present, isPresent })
            ve.updateFeatures()
        }
        expect(setActive.mock.calls).toEqual([
            ['exit', true],
            ['exit', false],
            ['exit', true]
        ])
        first.resolve()
        await first.promise
        expect(onExitComplete).not.toHaveBeenCalled()

        second.resolve()
        await second.promise
        expect(onExitComplete).toHaveBeenCalledTimes(1)
        ve.unmount()
        visualElementStore.delete(element)
    })

    it('does not mark a superseded exit complete when its promise resolves while present', async () => {
        const onExitComplete = vi.fn()
        const present = { id: 'p1', isPresent: true, register: () => () => {}, onExitComplete }
        const { ve, element, setActive, reset, animateChanges } = mountWithExit(present)
        const first = Promise.withResolvers<void>()
        const second = Promise.withResolvers<void>()
        setActive
            .mockImplementationOnce(() => first.promise)
            .mockImplementationOnce(() => Promise.resolve())
            .mockImplementationOnce(() => second.promise)
        onExitComplete.mockClear()

        for (const isPresent of [false, true]) {
            ve.update(ve.getProps(), { ...present, isPresent })
            ve.updateFeatures()
        }
        first.resolve()
        await first.promise
        expect(onExitComplete).not.toHaveBeenCalled()

        for (const isPresent of [false, true]) {
            ve.update(ve.getProps(), { ...present, isPresent })
            ve.updateFeatures()
        }
        expect(reset).not.toHaveBeenCalled()
        expect(animateChanges).not.toHaveBeenCalled()
        expect(setActive).toHaveBeenLastCalledWith('exit', false)
        second.resolve()
        await second.promise
        expect(onExitComplete).not.toHaveBeenCalled()
        ve.unmount()
        visualElementStore.delete(element)
    })

    it('is inert without a presence context', () => {
        const { ve, element, setActive } = mountWithExit(null)
        ve.update(ve.getProps(), null)
        ve.updateFeatures()
        expect(setActive).not.toHaveBeenCalled()
        ve.unmount()
        visualElementStore.delete(element)
    })

    it('is registered in the feature registry under `exit`', () => {
        registerMotionFeatures()
        const definitions = getFeatureDefinitions()
        expect(definitions.exit).toBeDefined()
        expect(definitions.exit!.Feature).toBe(ExitAnimationFeature)
        expect(definitions.exit!.isEnabled({ exit: {} })).toBe(true)
    })
})

describe('createMotionVisualElement latestValues', () => {
    // Upstream seeds every node from the constant first-render `visualState`
    // (`use-visual-state.ts:134-142`); the option lets a late node do the same.
    it('replaces makeLatestValues when given', () => {
        const props: MotionNodeOptions = { initial: { opacity: 0 } }

        const seeded = createMotionVisualElement({ props, latestValues: { opacity: 0.3 } })
        const derived = createMotionVisualElement({ props })

        expect(seeded.latestValues.opacity).toBe(0.3)
        // Motion 15 renders initial opacity 0 as 0.001
        expect(derived.latestValues.opacity).toBe(0.001)
    })
})

describe('animation state (motion-dom)', () => {
    it("doesn't re-animate animate's labels when a type with no prop is deactivated (#1831)", () => {
        // Port of framer-motion animation-state.test.ts "Deactivating a type
        // with no prop doesn't re-animate variants" @ v14.7.1 (a280595ea).
        const element = document.createElement('div')
        const ve = createMotionVisualElement({
            props: { animate: ['a', 'b'], variants: { a: { x: 1 }, b: { opacity: 1 } } }
        })
        ve.mount(element)
        ve.updateFeatures()
        const state = ve.animationState!
        // svelte-motion's AnimationFeature.mount()/update() never call
        // animateChanges() (visualElementCore.ts:94-136), so run the initial
        // pass here with a no-op animator, mirroring upstream's first
        // state.update(). Otherwise setActive('whileDrag', true) would be the
        // first animateChanges and animate every label on any version.
        state.setAnimateFunction(() => () => Promise.resolve())
        void state.animateChanges()
        const mockAnimate = () => {
            const mocked = vi.fn()
            state.setAnimateFunction(() => (animations: { animation: unknown }[]) => {
                mocked(animations.map(({ animation }) => animation))
            })
            return mocked
        }
        let animate = mockAnimate()
        void state.setActive('whileDrag', true)
        expect(animate).not.toHaveBeenCalled()
        animate = mockAnimate()
        void state.setActive('whileDrag', false)
        expect(animate).not.toHaveBeenCalled()
        ve.unmount()
        visualElementStore.delete(element)
    })
})

describe('DragGestureFeature', () => {
    // Port of framer-motion `gestures/drag/index.ts` @ v14.6.0. The controller's
    // `addListeners()` needs a projection node; stub it so this exercises only
    // the feature's lifecycle (subscribe, re-subscribe, teardown).
    const mountWithDrag = (props: Record<string, unknown>) => {
        const removeListeners = vi.fn()
        const addListeners = vi
            .spyOn(VisualElementDragControls.prototype, 'addListeners')
            .mockReturnValue(removeListeners)
        const element = document.createElement('div')
        const ve = createMotionVisualElement({ props })
        ve.mount(element)
        ve.updateFeatures()
        const feature = (ve as unknown as { features: Record<string, unknown> }).features
            .drag as DragGestureFeature
        return { element, ve, feature, addListeners, removeListeners }
    }

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('is enabled by `drag` or `dragControls` and registered under `drag`', () => {
        expect(isDragFeatureEnabled({})).toBe(false)
        expect(isDragFeatureEnabled({ drag: 'x' })).toBe(true)
        expect(isDragFeatureEnabled({ dragControls: createDragControls() })).toBe(true)
        registerMotionFeatures()
        expect(getFeatureDefinitions().drag!.Feature).toBe(DragGestureFeature)
    })

    it('subscribes its controller to `dragControls` and attaches listeners on mount', () => {
        const dragControls = createDragControls()
        const subscribe = vi.spyOn(dragControls, 'subscribe')
        const { element, ve, feature, addListeners } = mountWithDrag({
            drag: 'x',
            dragControls
        })

        expect(feature).toBeInstanceOf(DragGestureFeature)
        expect(subscribe).toHaveBeenCalledExactlyOnceWith(feature.controls)
        expect(addListeners).toHaveBeenCalledOnce()

        ve.unmount()
        visualElementStore.delete(element)
    })

    it('re-subscribes when the `dragControls` identity changes', () => {
        const first = createDragControls()
        const second = createDragControls()
        const firstUnsubscribe = vi.fn()
        vi.spyOn(first, 'subscribe').mockReturnValue(firstUnsubscribe)
        const secondSubscribe = vi.spyOn(second, 'subscribe')
        const { element, ve, feature } = mountWithDrag({ drag: true, dragControls: first })

        ve.update({ drag: true, dragControls: second }, null)
        ve.updateFeatures()

        expect(firstUnsubscribe).toHaveBeenCalledOnce()
        expect(secondSubscribe).toHaveBeenCalledExactlyOnceWith(feature.controls)

        // Same identity on a later update: no churn.
        ve.update({ drag: true, dragControls: second }, null)
        ve.updateFeatures()
        expect(secondSubscribe).toHaveBeenCalledOnce()

        ve.unmount()
        visualElementStore.delete(element)
    })

    // Upstream #2248 (`b0060fd42`, Motion 14.6.0): turning `drag` off mid-gesture
    // (e.g. from `onDrag`) ends the gesture as if released, on the axes it was
    // dragging. The feature stays mounted when disabled, so `update()` still runs.
    it('ends the gesture with the previous drag axes when drag turns off', () => {
        const { element, ve, feature } = mountWithDrag({ drag: 'y' })
        const stop = vi.spyOn(feature.controls, 'stop')

        ve.update({ drag: false }, null)
        ve.updateFeatures()

        expect(stop).toHaveBeenCalledExactlyOnceWith(undefined, undefined, 'y')

        ve.unmount()
        visualElementStore.delete(element)
    })

    it('does not end the gesture when drag stays on across an update', () => {
        const { element, ve, feature } = mountWithDrag({ drag: 'y' })
        const stop = vi.spyOn(feature.controls, 'stop')

        ve.update({ drag: 'y' }, null)
        ve.updateFeatures()

        expect(stop).not.toHaveBeenCalled()

        ve.unmount()
        visualElementStore.delete(element)
    })

    it('unsubscribes, removes listeners and ends the pan session on unmount', () => {
        const dragControls = createDragControls()
        const unsubscribe = vi.fn()
        vi.spyOn(dragControls, 'subscribe').mockReturnValue(unsubscribe)
        const endPanSession = vi.spyOn(VisualElementDragControls.prototype, 'endPanSession')
        const { element, ve, removeListeners } = mountWithDrag({ drag: 'y', dragControls })

        ve.unmount()

        expect(unsubscribe).toHaveBeenCalledOnce()
        expect(removeListeners).toHaveBeenCalledOnce()
        expect(endPanSession).toHaveBeenCalledOnce()
        visualElementStore.delete(element)
    })
})

describe('isPanFeatureEnabled', () => {
    // Upstream `motion/features/definitions.ts:21` @ v14.5.0: any `onPan*`
    // callback enables pan, regardless of `drag` (the two gestures co-attach).
    const noop = () => {}
    it.each(['onPan', 'onPanStart', 'onPanSessionStart', 'onPanEnd'])(
        'is enabled by `%s`, with and without `drag`',
        (key) => {
            expect(isPanFeatureEnabled({ [key]: noop })).toBe(true)
            expect(isPanFeatureEnabled({ [key]: noop, drag: 'x' })).toBe(true)
        }
    )

    it('is disabled without a pan callback, even with `drag`', () => {
        expect(isPanFeatureEnabled({})).toBe(false)
        expect(isPanFeatureEnabled({ drag: true })).toBe(false)
    })

    it('is registered under `pan`', () => {
        registerMotionFeatures()
        expect(getFeatureDefinitions().pan!.Feature).toBe(PanGestureFeature)
        expect(getFeatureDefinitions().pan!.isEnabled).toBe(isPanFeatureEnabled)
    })
})

describe('PanGestureFeature', () => {
    // Port of framer-motion `gestures/pan/index.ts` @ v14.5.0.
    const pointerDown = (element: Element) =>
        element.dispatchEvent(
            new PointerEvent('pointerdown', {
                bubbles: true,
                isPrimary: true,
                pointerType: 'mouse',
                button: 0,
                clientX: 10,
                clientY: 10
            })
        )
    const featureOf = (ve: unknown) =>
        (ve as { features: Record<string, unknown> }).features.pan as PanGestureFeature
    /** The feature's private live session (upstream keeps it private too). */
    const sessionOf = (feature: PanGestureFeature) =>
        (feature as unknown as { session?: PanSession }).session

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('attaches the pointerdown listener on mount and starts a session', () => {
        const onPanSessionStart = vi.fn()
        const element = document.createElement('div')
        const ve = createMotionVisualElement({ props: { onPanSessionStart } })
        ve.mount(element)
        ve.updateFeatures()
        const feature = featureOf(ve)

        expect(feature).toBeInstanceOf(PanGestureFeature)
        expect(sessionOf(feature)).toBeUndefined()
        pointerDown(element)
        expect(sessionOf(feature)).toBeInstanceOf(PanSession)

        ve.unmount()
        visualElementStore.delete(element)
    })

    it('retries attaching in update() when mounted before the element existed', () => {
        const element = document.createElement('div')
        const ve = createMotionVisualElement({ props: { onPan: vi.fn() } })
        // Feature instantiated and mounted while `node.current` is still null.
        ve.updateFeatures()
        const feature = featureOf(ve)
        expect(feature).toBeInstanceOf(PanGestureFeature)

        ve.mount(element)
        pointerDown(element)
        expect(sessionOf(feature)).toBeUndefined()

        ve.updateFeatures()
        pointerDown(element)
        expect(sessionOf(feature)).toBeInstanceOf(PanSession)

        ve.unmount()
        visualElementStore.delete(element)
    })

    it('hot-swaps the live session handlers on update()', () => {
        const updateHandlers = vi.spyOn(PanSession.prototype, 'updateHandlers')
        const element = document.createElement('div')
        const ve = createMotionVisualElement({ props: { onPan: vi.fn() } })
        ve.mount(element)
        ve.updateFeatures()

        // No live session yet: nothing to swap.
        ve.updateFeatures()
        expect(updateHandlers).not.toHaveBeenCalled()

        pointerDown(element)
        ve.update({ onPan: vi.fn(), onPanEnd: vi.fn() }, null)
        ve.updateFeatures()
        expect(updateHandlers).toHaveBeenCalledOnce()
        expect(Object.keys(updateHandlers.mock.calls[0][0]).sort()).toEqual([
            'onEnd',
            'onMove',
            'onSessionStart',
            'onStart'
        ])

        ve.unmount()
        visualElementStore.delete(element)
    })

    it('removes the listener and ends the live session on unmount', () => {
        const end = vi.spyOn(PanSession.prototype, 'end')
        const element = document.createElement('div')
        const ve = createMotionVisualElement({ props: { onPan: vi.fn() } })
        ve.mount(element)
        ve.updateFeatures()
        const feature = featureOf(ve)
        pointerDown(element)
        expect(sessionOf(feature)).toBeInstanceOf(PanSession)

        ve.unmount()
        expect(end).toHaveBeenCalledOnce()

        // Listener gone: a later pointerdown starts nothing.
        const sessionBefore = sessionOf(feature)
        pointerDown(element)
        expect(sessionOf(feature)).toBe(sessionBefore)
        visualElementStore.delete(element)
    })

    it('delivers onPanSessionStart on the frame loop, not synchronously', async () => {
        const onPanSessionStart = vi.fn()
        const element = document.createElement('div')
        const ve = createMotionVisualElement({ props: { onPanSessionStart } })
        ve.mount(element)
        ve.updateFeatures()

        pointerDown(element)
        expect(onPanSessionStart).not.toHaveBeenCalled()
        await vi.waitFor(() => expect(onPanSessionStart).toHaveBeenCalledOnce())
        expect(onPanSessionStart.mock.calls[0][0]).toBeInstanceOf(PointerEvent)

        ve.unmount()
        visualElementStore.delete(element)
    })
})

describe('createMotionVisualElement', () => {
    let element: HTMLElement

    beforeEach(() => {
        element = document.createElement('div')
    })

    it('creates an HTMLVisualElement by default and an SVGVisualElement for SVG', () => {
        expect(createMotionVisualElement({ props: {} })).toBeInstanceOf(HTMLVisualElement)
        expect(createMotionVisualElement({ props: {}, isSVG: true })).toBeInstanceOf(
            SVGVisualElement
        )
    })

    it('seeds latestValues from the props', () => {
        const ve = createMotionVisualElement({ props: { initial: { opacity: 0 } } })
        // Motion 15 renders initial opacity 0 as 0.001
        expect(ve.latestValues).toEqual({ opacity: 0.001 })
    })

    it('forwards hasStyleOpacityMotionValue to the seed', () => {
        const ve = createMotionVisualElement({
            props: { initial: { opacity: 0 }, animate: { opacity: 1 } },
            hasStyleOpacityMotionValue: true
        })
        expect(ve.latestValues).toEqual({ opacity: 0 })
    })

    it('starts with EMPTY latestValues when seeding is opted out', () => {
        // The projection node holds `latestValues` by reference and reads its
        // transform keys as transforms already applied to the element, so a
        // node that does not render yet must not advertise a target it never
        // wrote (#449 plan 001 inertness).
        const ve = createMotionVisualElement({
            props: { initial: { opacity: 0, scale: 0.5 } },
            seedLatestValues: false
        })
        expect(ve.latestValues).toEqual({})
    })

    it('registers itself in visualElementStore on mount and constructs the animation feature', () => {
        const ve = createMotionVisualElement({ props: { animate: { opacity: 1 } } })
        expect(ve.animationState).toBeUndefined()

        ve.mount(element)
        expect(visualElementStore.get(element)).toBe(ve)
        // motion-dom never calls updateFeatures() itself — the consumer does,
        // after mount (upstream use-visual-element.ts:147). That call is what
        // instantiates the enabled features.
        ve.updateFeatures()
        expect(ve.animationState).toBeDefined()

        ve.unmount()
        visualElementStore.delete(element)
        expect(visualElementStore.get(element)).toBeUndefined()
    })

    it('does NOT construct the animation feature without animation props', () => {
        const ve = createMotionVisualElement({ props: { layout: true } })
        ve.mount(element)
        ve.updateFeatures()
        expect(ve.animationState).toBeUndefined()
        ve.unmount()
        visualElementStore.delete(element)
    })

    it('keeps exactly ONE VisualElement in the store when a projection adapter shares the element', () => {
        // The single-VisualElement invariant: the container owns the node and
        // injects it into the projection adapter, so `visualElementStore` maps
        // the element to that one instance — never to a second node that would
        // double-render it.
        const ve = createMotionVisualElement({ props: { animate: { opacity: 1 } } })
        const adapter = new MotionDomProjectionAdapter({ visualElement: ve })
        adapter.updateOptions({ layout: true })

        adapter.mount(element)
        ve.mount(element)
        ve.updateFeatures()

        expect(adapter.visualElement).toBe(ve)
        expect(visualElementStore.get(element)).toBe(ve)

        adapter.unmount()
        visualElementStore.delete(element)
    })

    it('links the parent VisualElement so the tree is connected', () => {
        const parent = createMotionVisualElement({ props: {} })
        const child = createMotionVisualElement({ props: {}, parent })
        const parentElement = document.createElement('div')
        parent.mount(parentElement)
        child.mount(element)

        expect(child.parent).toBe(parent)
        expect(parent.children.has(child)).toBe(true)

        child.unmount()
        parent.unmount()
        visualElementStore.delete(element)
        visualElementStore.delete(parentElement)
    })
})

/**
 * SVG attribute routing (svg-through-ve plan 001 Step 2).
 *
 * MotionValue-bound SVG attributes used to be driven by a side channel
 * (`svgEffect` subscribed them straight to the DOM). They are now carried as
 * TOP-LEVEL props on the VisualElement, which is the shape
 * `scrapeSVGMotionValuesFromProps` reads: it walks every prop key, claims any
 * MotionValue, and maps transform names onto their `attr*` form. From there
 * the node's `svgEffect` writers own the DOM: under Motion 15 a value with a
 * CSS property is an inline style, and path dashes, `attr*`, `d` and values
 * with no CSS property are attributes (`effects/svg/index.ts` @ v15.0.0).
 *
 * These assert the BEHAVIOUR that migration depends on — that the values land
 * on the node and reach the attribute channel — not which function was called.
 */
describe('SVG motion-value attribute routing', () => {
    let path: SVGPathElement
    let svg: SVGSVGElement

    beforeEach(() => {
        svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
        svg.appendChild(path)
        document.body.appendChild(svg)
    })

    afterEach(() => {
        visualElementStore.delete(path)
        svg.remove()
    })

    it('binds MotionValue attributes off the props and mirrors them into latestValues', () => {
        const cx = motionValue(40)
        const strokeWidth = motionValue(4)
        const ve = createMotionVisualElement({
            props: { cx, 'stroke-width': strokeWidth } as unknown as MotionNodeOptions,
            isSVG: true
        })
        ve.mount(path)
        ve.update({ cx, 'stroke-width': strokeWidth } as unknown as MotionNodeOptions, null)

        expect(ve.values.get('cx')).toBe(cx)
        expect(ve.values.get('stroke-width')).toBe(strokeWidth)
        expect(ve.latestValues.cx).toBe(40)
        expect(ve.latestValues['stroke-width']).toBe(4)

        ve.unmount()
    })

    it('maps a transform-named MotionValue onto its attr* form, not the CSS transform', () => {
        // `x` is a transform prop, so the SVG scraper renames it `attrX` —
        // upstream's way of keeping the attribute channel distinct from the
        // CSS transform. `svgEffect` then writes it as the `x` attribute.
        const x = motionValue(10)
        const ve = createMotionVisualElement({
            props: { x } as unknown as MotionNodeOptions,
            isSVG: true
        })
        ve.mount(path)
        ve.update({ x } as unknown as MotionNodeOptions, null)

        expect(ve.values.get('attrX')).toBe(x)
        expect(ve.values.has('x')).toBe(false)

        ve.unmount()
    })

    it('renders a bound value with a CSS property as an inline style, and tracks later changes', () => {
        // `fill` keeps this test about routing; the unit on `cx` has its own
        // test below.
        const fill = motionValue('red')
        const ve = createMotionVisualElement({
            props: { fill } as unknown as MotionNodeOptions,
            isSVG: true
        })
        ve.mount(path)
        ve.update({ fill } as unknown as MotionNodeOptions, null)
        ve.render()

        // Motion 15: `fill` is in `element.style`, so `getSVGValueRender` picks
        // the style writer and leaves the attribute alone.
        expect(path.style.fill).toBe('red')
        expect(path.getAttribute('fill')).toBeNull()

        fill.set('blue')
        ve.render()
        expect(path.style.fill).toBe('blue')

        ve.unmount()
    })

    it('writes SVG geometry styles (cx, cy, r, rx, ry) with a px unit', () => {
        // Motion 15 writes `cx: 40` as `style.cx = "40"`. Firefox (and jsdom)
        // drop a unitless length, so the circle stays where it was; Chromium
        // accepts it. `cx`, `cy`, `r`, `rx` and `ry` are the SVG lengths that
        // are CSS properties and have no unit in `numberValueTypes`.
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
        svg.appendChild(circle)
        const values = {
            cx: motionValue(40),
            cy: motionValue(30),
            r: motionValue(5),
            rx: motionValue(6),
            ry: motionValue(7)
        }
        const ve = createMotionVisualElement({
            props: values as unknown as MotionNodeOptions,
            isSVG: true
        })
        ve.mount(circle)
        ve.update(values as unknown as MotionNodeOptions, null)
        ve.render()

        expect(circle.style.cx).toBe('40px')
        expect(circle.style.cy).toBe('30px')
        expect(circle.style.r).toBe('5px')
        expect(circle.style.rx).toBe('6px')
        expect(circle.style.ry).toBe('7px')

        values.cx.set(60)
        ve.render()
        expect(circle.style.cx).toBe('60px')

        ve.unmount()
        visualElementStore.delete(circle)
    })

    it('renders a bound value with no CSS property as an attribute', () => {
        const x1 = motionValue(5)
        const ve = createMotionVisualElement({
            props: { x1 } as unknown as MotionNodeOptions,
            isSVG: true
        })
        ve.mount(path)
        ve.update({ x1 } as unknown as MotionNodeOptions, null)
        ve.render()

        expect(path.getAttribute('x1')).toBe('5')

        x1.set(9)
        ve.render()
        expect(path.getAttribute('x1')).toBe('9')

        ve.unmount()
    })

    it('composes path drawing from raw pathLength with the 1 - pathLength spacing', () => {
        // The raw value reaches the node and its dash writer converts it. With
        // no `pathSpacing` the gap is `1 - pathLength`, and with no `pathOffset`
        // no `stroke-dashoffset` is written (`effects/svg/index.ts` @ v15.0.0).
        const ve = createMotionVisualElement({
            props: { initial: { pathLength: 0.25 } },
            isSVG: true,
            seedLatestValues: true
        })
        ve.mount(path)
        ve.render()

        expect(path.getAttribute('pathLength')).toBe('1')
        expect(path.getAttribute('stroke-dasharray')).toBe('0.25 0.75')
        expect(path.getAttribute('stroke-dashoffset')).toBeNull()

        ve.unmount()
    })
})
