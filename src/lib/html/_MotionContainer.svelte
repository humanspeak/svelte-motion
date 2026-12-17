<script lang="ts" module>
    // Module-level counter for deterministic key generation (avoids SSR hydration mismatch)
    let keyCounter = 0
</script>

<script lang="ts">
    import { getMotionConfig } from '$lib/components/motionConfig.context'
    import { getLazyMotionContext } from '$lib/components/lazyMotion.context'
    import { domMax } from '$lib/features/domMax'
    import {
        formatLazyStrictError,
        formatLazyStrictMessage,
        LAZY_STRICT_MESSAGE,
        REORDER_STRICT_HINT,
        warnOnce,
        type MotionKind
    } from '$lib/utils/motionKind'
    import { BROWSER, DEV } from 'esm-env'
    import { useReducedMotionConfig } from '$lib/utils/reducedMotionConfig.svelte'
    import type {
        MotionProps,
        AnimationControlsDefinition,
        AnimationControlsSubscriber
    } from '$lib/types'
    import { isNotEmpty } from '$lib/utils/objects'
    import { sleep } from '$lib/utils/testing'
    import { type AnimationOptions, type DOMKeyframesDefinition } from 'motion'
    import {
        animateTarget,
        calcBoxDelta,
        createDelta,
        elementDragControls,
        frameData,
        frameSteps,
        time,
        isDeltaZero,
        isMotionValue,
        animateVisualElement,
        isControllingVariants,
        isVariantLabel,
        scrapeHTMLMotionValuesFromProps,
        scrapeSVGMotionValuesFromProps,
        transformProps,
        visualElementStore,
        rootProjectionNode,
        type AnyResolvedKeyframe,
        type MotionNodeOptions,
        type PointerEventOptions,
        type PresenceContextProps,
        type ResolvedValues,
        type TargetAndTransition,
        type Transition
    } from 'motion-dom'
    import { isPlaywrightEnv, pwLog } from '$lib/utils/log'
    import { untrack, type Snippet } from 'svelte'
    import { VOID_TAGS } from '$lib/utils/constants'
    // The container never animates an ELEMENT directly: every writer goes
    // through the VisualElement (`animationState` or `animateTarget`).
    import { mergeTransitions } from '$lib/utils/animation'
    import { isAnimationControls } from '$lib/utils/animationControls.svelte'
    import {
        attachFocusGesture,
        attachHoverGesture,
        attachPressGesture,
        createInViewGesture
    } from '$lib/utils/gestures'
    import { readTransformChannels } from '$lib/utils/hover'
    import { observeMove } from '$lib/utils/observeMove'
    import { isPinchFeatureLoaded, resolvePinchTouchAction } from '$lib/utils/pinchFeature'
    import {
        computeFlipTransforms,
        runLayoutSizeAnimation,
        finishFlipAnimations,
        hasPendingStructuralChange,
        installStructuralProbe,
        isLayoutMeasurementGated,
        isObservedLayoutParent,
        layoutParentOf,
        markExiting,
        mergeLayoutCauses,
        observeLayoutChanges,
        unmarkExiting,
        type ExitMarker,
        type LayoutChangeCause,
        selectLayoutDependencies,
        sizeCorrectionSeedEvent,
        sizeCorrectionEndEvent,
        type RectLike
    } from '$lib/utils/layout'
    import type { SvelteHTMLElements } from 'svelte/elements'
    import {
        captureMotionStyleValues,
        extractTransform,
        freezeMotionStyle,
        mergeInlineStyles,
        serializeMotionStyle
    } from '$lib/utils/style'
    import {
        getAnimatePresenceContext,
        getPresenceChildContext,
        getPresenceDepth,
        setPresenceDepth,
        type PresenceLayoutHandOff
    } from '$lib/utils/presence'
    import { getInitialKeyframes } from '$lib/utils/initial'
    import { boxFromRect, MotionDomProjectionAdapter } from '$lib/utils/motionDomProjection'
    import { isResizeBlocked, type ScrollBasis } from '$lib/utils/scrollBasis'
    import {
        getMotionDomProjectionParent,
        setMotionDomProjectionParent
    } from '$lib/components/motionDomProjection.context'
    import {
        getVisualElementParent,
        setVisualElementParent
    } from '$lib/components/visualElementTree.context'
    import { createMotionVisualElement, makeLatestValues } from '$lib/utils/visualElementCore'
    import {
        resolveInitial,
        resolveAnimate,
        resolveExit,
        resolveVariantList,
        resolveRestingValues,
        resolveWildcardKeyframes
    } from '$lib/utils/variants'
    import {
        setVariantContext,
        getVariantContext,
        setInitialVariantContext,
        getInitialVariantContext,
        setInitialFalseContext,
        getInitialFalseContext,
        setCustomContext,
        getCustomContext
    } from '$lib/components/variantContext.context'
    import { writable } from 'svelte/store'
    import {
        buildSVGFirstRenderProps,
        extractSVGMotionValueAttributes,
        isSVGStyleKey,
        isSVGTag,
        resolveSVGTagName,
        SVG_CSS_STYLE_PROPERTIES,
        SVG_NAMESPACE,
        svgLengthStyleValue
    } from '$lib/utils/svg'
    import {
        completeOptimizedAppearHandoff,
        createOptimizedAppearData,
        createOptimizedAppearScript,
        hasOptimizedAppearAnimation,
        markMotionMounted,
        optimizedAppearDataAttribute,
        prepareOptimizedAppearHandoff
    } from '$lib/utils/optimizedAppear'
    import { filterMotionProps, filterProps, shouldForwardProp } from '$lib/utils/filterProps'
    import { getLayoutIdRegistry } from '$lib/utils/layoutId'
    import {
        getLayoutScrollContainerRef,
        setLayoutScrollContainer
    } from '$lib/components/layoutScroll.context'
    import { getLayoutGroupContext, scopeLayoutId } from '$lib/components/layoutGroup.context'
    import {
        bindMotionValueChild,
        renderMotionValueChild,
        type MotionValueChild
    } from '$lib/utils/motionValueChild'

    type Props = MotionProps & {
        children?: Snippet
        motionValueChild?: MotionValueChild
        tag: keyof SvelteHTMLElements
        /** @internal Injected by the `m` namespace; `motion` components omit it. */
        __motionKind?: MotionKind
        /**
         * @internal Set by `Reorder.Item`: a value that changes whenever its
         * group's order changes. The layout observer effect reads it, so
         * every item re-measures its slot in the same flush as a reorder, as
         * upstream re-measures every re-rendered item in that commit.
         */
        __layoutRemeasureKey?: unknown
        /**
         * @internal Upstream's name: set by the main `Reorder`, so strict mode
         * warns once instead of throwing.
         */
        ignoreStrict?: boolean
        [key: string]: unknown
    }

    const componentHydrationId = $props.id()

    let {
        children,
        motionValueChild,
        __motionKind: motionKindProp = 'motion',
        __layoutRemeasureKey: layoutRemeasureKeyProp,
        ignoreStrict: ignoreStrictProp = false,
        tag = 'div',
        key: keyProp,
        variants: variantsProp,
        inherit: inheritProp,
        custom: customProp,
        initial: initialProp,
        animate: animateProp,
        exit: exitProp,
        transition: transitionProp,
        onAnimationStart: onAnimationStartProp,
        onAnimationComplete: onAnimationCompleteProp,
        onUpdate: onUpdateProp,
        transformTemplate: transformTemplateProp,
        style: styleProp,
        class: classProp,
        whileTap: whileTapProp,
        whileHover: whileHoverProp,
        whileFocus: whileFocusProp,
        whileInView: whileInViewProp,
        viewport: viewportProp,
        whileDrag: whileDragProp,
        pinch: pinchProp,
        whilePinch: whilePinchProp,
        onPanSessionStart: onPanSessionStartProp,
        onPanStart: onPanStartProp,
        onPan: onPanProp,
        onPanEnd: onPanEndProp,
        onHoverStart: onHoverStartProp,
        onHoverEnd: onHoverEndProp,
        onFocusStart: onFocusStartProp,
        onFocusEnd: onFocusEndProp,
        onViewportEnter: onViewportEnterProp,
        onViewportLeave: onViewportLeaveProp,
        onInViewStart: onInViewStartProp,
        onInViewEnd: onInViewEndProp,
        onTapStart: onTapStartProp,
        onTap: onTapProp,
        onTapCancel: onTapCancelProp,
        tap: tapProp,
        globalTapTarget: globalTapTargetProp,
        propagate: propagateProp,
        onDragStart: onDragStartProp,
        onDrag: onDragProp,
        onDragEnd: onDragEndProp,
        onDirectionLock: onDirectionLockProp,
        onDragTransitionEnd: onDragTransitionEndProp,
        drag: dragProp,
        dragConstraints: dragConstraintsProp,
        dragElastic: dragElasticProp,
        dragMomentum: dragMomentumProp,
        dragTransition: dragTransitionProp,
        dragDirectionLock: dragDirectionLockProp,
        dragPropagation: dragPropagationProp,
        dragSnapToOrigin: dragSnapToOriginProp,
        dragListener: dragListenerProp,
        dragControls: dragControlsProp,
        layout: layoutProp,
        layoutId: layoutIdProp,
        layoutScroll: layoutScrollProp,
        layoutRoot: layoutRootProp,
        layoutAnchor: layoutAnchorProp,
        layoutDependency: layoutDependencyProp,
        onProjectionUpdate: onProjectionUpdateProp,
        onLayoutMeasure: onLayoutMeasureProp,
        onLayoutAnimationStart: onLayoutAnimationStartProp,
        onLayoutAnimationComplete: onLayoutAnimationCompleteProp,
        // trunk-ignore(eslint/no-useless-assignment): `ref` is write-only here — mirrored from the internal `element` node via the effect below
        ref = $bindable(),
        ...rest
    }: Props = $props()
    // The public `ref` bindable defaults to `undefined` so consumers can bind a
    // freshly-declared `$state()` (the idiomatic element ref, initially
    // `undefined`) without tripping Svelte's `props_invalid_value` (#417).
    //
    // Internally we keep a separate `element` ref that defaults to `null`. The
    // animate effects below rely on the exact reactive update timing of this
    // node going `null → element`; defaulting it to `undefined` instead subtly
    // reorders effect runs and breaks re-running animations on prop change. We
    // therefore decouple the internal node from the public bindable and mirror
    // one into the other.
    let element = $state<HTMLElement | null>(null)
    $effect(() => {
        ref = element
        // Reset on teardown so `bind:ref` consumers see `null` when the element
        // unmounts (matching native `bind:this`). The mirror effect is disposed
        // before `element` itself goes null, so without this the consumer would
        // otherwise keep a stale node reference after unmount.
        return () => {
            ref = null
        }
    })
    let isLoaded = $state<'mounting' | 'initial' | 'ready' | 'animated'>('mounting')
    let dataPath = $state<number>(-1)
    const motionConfig = $derived(getMotionConfig())
    const effectiveTransformPagePoint = $derived(motionConfig?.transformPagePoint)
    const lazyMotion = getLazyMotionContext()
    // `motion` preloads every feature and ignores LazyMotion; `m` defers to it
    // (Motion 14.7.1 `render/components/{motion,m}/create.ts`).
    // An `m` with no loaded bundle (no LazyMotion, or an async one still
    // pending or rejected) is featureless, like upstream's `m` without a
    // `LazyContext.renderer`: it gets no VisualElement until one arrives
    // (Motion 14.7.1 `motion/utils/use-visual-element.ts:60-87`,
    // `components/LazyMotion/index.tsx:52-66`).
    const activeFeatures = $derived(motionKindProp === 'm' ? lazyMotion?.getFeatures() : domMax)
    // Live: whether this `m` has a bundle right now. Drives only the late node
    // creation below.
    const featureless = $derived(!activeFeatures)
    // Constant: whether the component started without features. The server and
    // the client compute it the same way (an `m` outside LazyMotion or inside an
    // async one is featureless at init on both), so every MARKUP decision keys
    // off this and never changes after load; NODE behaviour keys off whether
    // `visualElement` exists (plan 016, Design 1).
    const startedFeatureless = untrack(() => featureless)
    const hasGestureFeatures = $derived(!!activeFeatures?.gestures)
    const hasDragFeatures = $derived(!!activeFeatures?.drag)
    const hasLayoutFeatures = $derived(!!activeFeatures?.layout)
    // Pinch is on once any LazyMotion on the page has loaded `pinchFeatures`
    // ({@link isPinchFeatureLoaded}, as upstream's global registry).
    const hasPinchFeatures = $derived(isPinchFeatureLoaded())
    // `<LazyMotion strict>`: a `motion` component inside defeats LazyMotion, so
    // in development it throws; the main `Reorder` (`ignoreStrict`) warns once
    // and names the `m` entry instead (Motion 14.7.1 `motion/index.tsx`
    // `useStrictMode`, #2094; thrown text @ v15.0.3, #4177). Client-only like
    // upstream. Upstream re-checks every render; this runs once at component
    // init, so a `strict` flip after mount is not re-checked.
    // svelte-ignore state_referenced_locally
    if (DEV && BROWSER && motionKindProp === 'motion' && lazyMotion?.strict) {
        if (ignoreStrictProp)
            warnOnce(formatLazyStrictMessage(LAZY_STRICT_MESSAGE + REORDER_STRICT_HINT))
        else throw new Error(formatLazyStrictError(LAZY_STRICT_MESSAGE))
    }
    const reducedMotionState = useReducedMotionConfig()
    // `.current` is $state-backed inside reducedMotionState; tracking it via
    // $derived makes `reducedMotion` re-evaluate whenever the OS preference
    // or `<MotionConfig reducedMotion>` policy changes.
    const reducedMotion = $derived(reducedMotionState.current)
    // `<MotionConfig skipAnimations>`: descendant animations jump to their
    // final value. motion-dom honors it via `VisualElement.shouldSkipAnimations`,
    // which `animateMotionValue` checks before creating any animation — so this
    // one flag covers animate/initial/variants/exit/whileX and the imperative
    // controls path.
    const skipAnimations = $derived(motionConfig?.skipAnimations ?? false)

    // Get presence context to check if we're inside AnimatePresence
    const context = getAnimatePresenceContext()
    // Inside a <PresenceChild>, the wrapper drives the exit. Skip the
    // clone-based exit registration on this element so we don't double-fire
    // (custom exit, then clone of a node the wrapper already let go).
    // Enter-side coordination (shouldAnimateEnter, mode='wait' blocking)
    // remains active so the element still slots into the outer presence flow.
    const presenceChildContext = getPresenceChildContext()
    const inPresenceChild = !!presenceChildContext

    // Get layoutId registry (provided by AnimatePresence or a parent LayoutGroup)
    const layoutIdRegistry = getLayoutIdRegistry()

    // Scope layoutId by the surrounding <LayoutGroup>, so identical
    // layoutId values in two sibling groups don't cross-animate (#311).
    // Undefined when no group is in scope — descendants behave exactly
    // as before relative to the global registry. The group's projection
    // node group is handed to the adapter below (plan 007 D3).
    const layoutGroupContext = getLayoutGroupContext()
    const layoutGroupId = layoutGroupContext?.id

    // Plan 015b (R5): mark this element as exiting when its own presence
    // flips to absent, so the removal that completes the exit reads as one
    // (see `markExiting`). Only while it is shown: a wait-mode child that was
    // never revealed has no exit to complete. Cleared only on re-entry, never
    // in a teardown: Svelte removes the DOM before teardowns run, and the
    // removal is classified after both.
    let exitMarker: ExitMarker | null = null
    $effect(() => {
        const isPresent = presenceChildContext?.isPresent
        const target = element
        if (!presenceChildContext || !target) return
        untrack(() => {
            if (isPresent === false) {
                if (
                    exitMarker ||
                    !target.isConnected ||
                    target.hasAttribute('data-presence-wait-hidden')
                ) {
                    return
                }
                exitMarker = {
                    boundary: target.closest('.animate-presence-container'),
                    group: layoutGroupContext?.group
                }
                markExiting(target, exitMarker)
            } else if (exitMarker) {
                unmarkExiting(target)
                exitMarker = null
            }
        })
    })
    const scopedLayoutId = $derived(
        layoutIdProp ? scopeLayoutId(layoutGroupId, layoutIdProp) : undefined
    )

    // Capture the ancestor `layoutScroll` chain BEFORE we potentially shadow
    // the context with ourselves below — this element's own FLIP measurements
    // must resolve against the *ancestors*' scroll containers, not against
    // itself.
    //
    // We walk the full chain (not just the nearest) so a `layoutScroll`
    // outside another `layoutScroll` still contributes to descendant
    // measurements — matches framer-motion's `removeElementScroll` walking
    // `this.path`.
    const ancestorScrollContainerRef = getLayoutScrollContainerRef()
    if (layoutScrollProp) {
        // Publish [...ancestorChain, ownElement]. The chain is collected
        // lazily because element refs bind after mount.
        setLayoutScrollContainer(() => {
            const inherited = ancestorScrollContainerRef?.() ?? []
            return element ? [...inherited, element] : inherited
        })
    }

    // A client render without a node (only a featureless `m`) renders style the
    // way upstream does without a VisualElement (`render/html/use-props.ts:9-49`,
    // `motion/utils/use-visual-state.ts:134-142`): raw, non-forced values follow
    // every render, while MotionValues and forced keys (`x`, `scale`, `origin*`,
    // …) keep the values of the first render. This is that first-render snapshot;
    // `serializedStyleProp` (after the node bindings) renders it. The server path
    // is unchanged (plan 016, Design 4).
    const featurelessStyleValues =
        typeof window !== 'undefined' && startedFeatureless
            ? untrack(() =>
                  captureMotionStyleValues(styleProp, {
                      layout: layoutProp,
                      layoutId: layoutIdProp
                  })
              )
            : undefined
    // The user-authored transform, sourced from the `style` prop rather
    // than the live inline transform — the latter already carries any
    // transform-type `initial`/`animate` keyframe by the time the
    // projection adapter measures, which would be mistaken for the
    // user's base.
    const userBaseTransform = $derived(extractTransform(styleProp))
    // Every gesture writer that used to live here is gone. Hover/tap/focus/inView
    // flip `setActive` (plan 003) and drag writes the node's axis values
    // (drag-single-writer 001), so `latestValues` is the single source for every
    // animated channel and the VisualElement is the single writer of the element's
    // style. The pieces this replaced, in order: the gesture baseline getters
    // (`baseStyleValues`/`captureBaseStyleValues`/`getBaseStyleValues` —
    // superseded by the animationState's `baseTarget` handling of removed keys),
    // hover's `liveGestureTransformValues` mirror, and drag's `liveGestureTransform`
    // composed-string splice with the effect that re-wrote `element.style.transform`
    // from it.

    const resolvePresenceCustom = () => {
        const presenceCustom = context?.custom
        return presenceCustom !== undefined ? presenceCustom : effectiveCustom
    }
    /**
     * Adapt the `PresenceChild` context into motion-dom's `PresenceContextProps`
     * so `ExitAnimationFeature` can drive `setActive('exit', …)` (plan 004).
     *
     * A FRESH object every call, deliberately. `VisualElement.update()` stores
     * `prevPresenceContext = presenceContext` before assigning the new one, and
     * the exit feature fires only when `isPresent !== prevIsPresent`. Handing it
     * the same object with a live getter would make those two reads identical and
     * the feature would never see a flip.
     *
     * Only the `PresenceChild` path is wired: direct `AnimatePresence` children
     * exit through the CLONE path in `presence.ts`, a deliberate architectural
     * deviation. Since plan 012 a direct child's VisualElement and projection
     * node move to its exit clone when it measures layout (`layout`,
     * `layoutId`, `drag`), so the clone animates through the same renderer;
     * any other clone is a copy with no VisualElement.
     *
     * @returns The presence context, or `null` outside a `PresenceChild`.
     */
    const buildPresenceContext = (): PresenceContextProps | null => {
        if (!presenceChildContext) return null
        return {
            id: componentHydrationId,
            // Read here so the calling effect tracks the wrapper's exit flip.
            isPresent: presenceChildContext.isPresent,
            register: presenceChildContext.register,
            // Capture this cycle's versioned callback so an old context cannot
            // complete a newer exit by reading the getter when it settles.
            onExitComplete: presenceChildContext.onExitComplete,
            // `AnimatePresence initial={false}` suppresses the first enter.
            initial: presenceSkipEnter ? false : undefined,
            custom: resolvePresenceCustom()
        }
    }
    // ── The single motion-dom VisualElement for this component (#449) ────────
    //
    // Upstream Framer Motion gives every motion component exactly ONE
    // VisualElement and routes every animation through it. This is the
    // foundation for that migration (plan 001): the node is created, mounted,
    // updated and unmounted on the Svelte lifecycle, and the animation feature
    // is registered — but it is deliberately INERT. Nothing here starts an
    // animation or renders; the existing writers still own the DOM. Plans
    // 002–005 move each writer onto this node.
    //
    // `visualElementStore` is a `WeakMap<instance, VisualElement>` written in
    // `VisualElement.mount()`, so there must be exactly one VisualElement per
    // element — hence the projection adapter is handed this instance rather
    // than constructing its own.

    /**
     * Read the element's current numeric value for an animate channel, for
     * {@link resolveWildcardKeyframes}. Transform channels (`x`/`y`/`scale`/
     * `rotate`) come from the decomposed computed matrix via the shared
     * `readTransformChannels` reader; other channels (e.g. `opacity`) come from
     * computed style. Returns `undefined` when no numeric value is available (a
     * color, a `var(...)`, a 3D matrix, or a channel this reader does not own),
     * in which case the wildcard/relative passes through unchanged — the
     * documented numeric bound.
     */
    const readLiveChannelValue = (key: string): number | undefined => {
        if (!element) return undefined
        if (key === 'x' || key === 'y' || key === 'scale' || key === 'rotate') {
            const channels = readTransformChannels(element)
            return channels ? channels[key] : undefined
        }
        const computed = getComputedStyle(element)[key as keyof CSSStyleDeclaration] as
            string | number | undefined
        const parsed = typeof computed === 'number' ? computed : Number.parseFloat(String(computed))
        return Number.isFinite(parsed) ? parsed : undefined
    }

    /** Memo so a given raw definition resolves its relatives exactly once. */
    let relativeResolvedSourceJson: string | undefined = undefined
    let relativeResolvedAnimate: Record<string, unknown> | undefined = undefined
    /**
     * Mutable mirror of `visualElement`, assigned right after it is created.
     *
     * `buildMotionNodeProps()` runs INSIDE the `visualElement` initializer, so
     * touching that `const` from here would hit its temporal dead zone and throw
     * (a ReferenceError that blanks the whole component).
     */
    let visualElementForRelatives: { latestValues: Record<string, unknown> } | null = null
    // `buildMotionNodeProps()` is invoked while the VisualElement itself is
    // being created, before the optimized-appear derived values below have
    // initialized. Mirror the id after initialization to avoid that TDZ while
    // still supplying it on the pre-animation props update.
    let optimizedAppearIdForNode: string | undefined = undefined

    /**
     * Resolve `'+=N'` / `'-=N'` relative keyframes into concrete values before
     * the animationState sees them.
     *
     * Relative keyframes are a svelte-motion extension: motion-dom's
     * `fillWildcards` resolves `null` wildcards but has NO relative-value
     * concept, so a `'+=50'` handed to `animateChanges()` never resolves and the
     * channel silently holds. The former `executeAnimation` resolved them right
     * before animating; this does the same job at the point props are (re)built.
     *
     * Resolution is memoized on the RAW definition: a relative must resolve
     * against the value the animation starts FROM, exactly once. Re-resolving on
     * every props rebuild would offset from the post-animation value and keep
     * re-adding (the #453 regression this memo exists to prevent).
     *
     * @param definition The raw `animate` definition.
     * @returns The definition with relatives resolved, or it unchanged.
     */
    const resolveRelativeAnimate = (definition: unknown): unknown => {
        if (!definition || typeof definition !== 'object' || Array.isArray(definition)) {
            return definition
        }
        const raw = definition as Record<string, unknown>
        const isRelative = (v: unknown) => typeof v === 'string' && /^[+-]=/.test(v)
        const hasRelative = Object.values(raw).some((value) =>
            Array.isArray(value) ? value.some(isRelative) : isRelative(value)
        )
        if (!hasRelative) return definition

        const sourceJson = JSON.stringify(raw)
        if (relativeResolvedSourceJson === sourceJson && relativeResolvedAnimate) {
            return relativeResolvedAnimate
        }
        // Did we actually have a value to offset from? At VE-creation time there
        // is no node and no element yet, so nothing resolves — leave the raw
        // definition alone and let the post-mount props pass resolve it, rather
        // than memoizing an unresolved passthrough forever.
        let didResolve = false
        const resolved = resolveWildcardKeyframes(raw as DOMKeyframesDefinition, (key) => {
            // Prefer the VisualElement's own live value — it is the value the
            // animation will start from (the seeded `initial` on the first pass).
            const fromNode = visualElementForRelatives?.latestValues?.[key]
            const fromNodeNumber =
                typeof fromNode === 'number' ? fromNode : Number.parseFloat(String(fromNode))
            const live = Number.isFinite(fromNodeNumber)
                ? fromNodeNumber
                : readLiveChannelValue(key)
            if (live !== undefined) didResolve = true
            return live
        }) as Record<string, unknown> | undefined
        if (!resolved || !didResolve) return definition
        relativeResolvedSourceJson = sourceJson
        relativeResolvedAnimate = resolved
        return relativeResolvedAnimate
    }

    /**
     * The props motion-dom reads off this node.
     *
     * `style` is carried through because the projection adapter has always
     * written it onto its VisualElement: the scrape binds the style
     * MotionValues and mirrors them into `latestValues`, which is the object
     * the projection node does its transform math against. Dropping it changes
     * FLIP/projection behaviour. It is omitted at CREATION time only (see
     * below), matching the adapter's former `props: {}` construction.
     */
    const buildMotionNodeProps = (includeStyle = true): MotionNodeOptions =>
        ({
            ...(includeStyle ? { style: styleProp } : {}),
            // MotionValue-bound SVG attributes ride as TOP-LEVEL props, the shape
            // `scrapeSVGMotionValuesFromProps` reads: it walks every prop key and
            // claims any MotionValue, mapping transform names onto their `attr*`
            // form. The node's `svgEffect` writers then own the DOM writes.
            ...svgMotionValueAttrs,
            // The EFFECTIVE values, not the raw props: `animationState` resolves
            // variants off `visualElement.props`, so it must see the same
            // presence/parent-resolved `initial`, the same inherited variant
            // label and the same `custom` the legacy writer used. (plan 002)
            // Reduced motion is applied by motion-dom per value, not by filtering
            // targets (visual-element-target.ts:150-164 @ v14.14.0).
            initial: effectiveInitialProp,
            // motion-dom's optimized-appear handoff reads this id from the
            // VisualElement props (not from the DOM attribute). Keeping both in
            // sync lets animateTarget adopt the SSR compositor animation.
            [optimizedAppearDataAttribute]: optimizedAppearIdForNode,
            // The node's OWN animate only. Passing the INHERITED variant label
            // here would make `isControllingVariants(props)` true, which stops
            // motion-dom registering this node as a variant CHILD
            // (`addVariantChild` requires `isVariantNode && !isControllingVariants`)
            // — killing parent-driven propagation and `staggerChildren`.
            // `animateChanges` reads the inherited label itself, from
            // `getVariantContext(visualElement.parent)`.
            animate: animateControls ? undefined : resolveRelativeAnimate(declarativeAnimateProp),
            variants: variantsProp,
            // motion-dom 13.5.1's VisualElement mount/animateChanges and
            // `makeLatestValues` read `props.inherit`; forward it so the
            // VisualElement tree honours `inherit={false}` too (motion b63833cb0).
            inherit: inheritProp,
            custom: effectiveCustom,
            // `undefined` when nothing is configured, as React's `props.transition`
            // (framer-motion motion/index.tsx:124-128 @ v14.14.0). `{}` would be
            // truthy in the projection's layout-transition chain
            // (`getDefaultTransition()`, create-projection-node.ts:670-673) and
            // skip upstream's 0.45 s `defaultLayoutTransition`.
            transition:
                motionConfig?.transition === undefined && transitionProp === undefined
                    ? undefined
                    : mergeTransitions(motionConfig?.transition ?? {}, transitionProp ?? {}),
            whileHover: whileHoverProp,
            whileTap: whileTapProp,
            whileFocus: whileFocusProp,
            whileInView: whileInViewProp,
            whileDrag: whileDragProp,
            whilePinch: whilePinchProp,
            // Gesture callbacks are public VisualElement props upstream. Carry
            // them here even though the Svelte drag adapter invokes them: a
            // callback-reference replacement is still a real props commit and
            // must flow through the same active-drag projection/updateOptions
            // lifecycle below. This also keeps the adapter's callbacks hot-
            // swappable without tearing down the live pointer session.
            onDragStart: onDragStartProp,
            onDrag: onDragProp,
            onDragEnd: onDragEndProp,
            // The callbacks motion-dom's `PanSession` reports through (via the
            // `pan` feature, `PanGestureFeature`). Their presence enables the
            // feature, as upstream's `definitions.ts` does, alongside `drag`
            // when both are set. Gated on the LazyMotion gesture bundle.
            ...(hasGestureFeatures
                ? {
                      onPanSessionStart: onPanSessionStartProp,
                      onPanStart: onPanStartProp,
                      onPan: onPanProp,
                      onPanEnd: onPanEndProp
                  }
                : {}),
            // The props motion-dom's `VisualElementDragControls` reads (via the
            // `drag` feature, `DragGestureFeature`). Gated on the LazyMotion drag
            // bundle: `domAnimation`/`domMin` users get no drag.
            ...(hasDragFeatures
                ? {
                      drag: dragProp,
                      // svelte-motion and upstream accept the same shapes: a
                      // bounding box, an Element, or a `{ current }` ref.
                      dragConstraints: dragConstraintsProp ?? undefined,
                      dragElastic: dragElasticProp,
                      dragMomentum: dragMomentumProp,
                      dragTransition: dragTransitionProp,
                      dragDirectionLock: dragDirectionLockProp,
                      dragPropagation: dragPropagationProp,
                      dragSnapToOrigin: dragSnapToOriginProp,
                      dragListener: dragListenerProp,
                      dragControls: dragControlsProp,
                      onDirectionLock: onDirectionLockProp,
                      onDragTransitionEnd: onDragTransitionEndProp
                  }
                : {}),
            // The prop motion-dom's `addPinchListeners` reads (via the `pinch`
            // feature, `PinchGestureFeature`, a port of framer-motion
            // `gestures/pinch.ts` @ v14.12.0). Gated on the nearest LazyMotion
            // bundle carrying `pinchFeatures`.
            ...(hasPinchFeatures ? { pinch: pinchProp } : {}),
            // `buildHTMLStyles(state, latestValues, transformTemplate)` reads the
            // template off the props, so the VE composes templated transforms
            // natively — the job `applyMotionStyleEffect` used to do.
            transformTemplate: transformTemplateProp,
            // Plan 012: read by the projection node off `visualElement.getProps()`
            // and passed to the layout animation as `onPlay` / `onComplete`
            // (create-projection-node.ts:586-589, 626-628 @ v14.7.1).
            onLayoutAnimationStart: onLayoutAnimationStartProp,
            onLayoutAnimationComplete: onLayoutAnimationCompleteProp,
            // Forwarded only, never invoked here: motion-dom subscribes it
            // through `propEventHandlers` and fires it on `preRender` with
            // `latestValues` whenever a bound value changes. Its presence also
            // makes `canAccelerateTransform` keep transforms off the
            // compositor, and adding it later demotes a running transform
            // group in `VisualElement.update` (motion-dom
            // `render/VisualElement.ts`, `animation/waapi/transforms/
            // TransformAnimation.ts` @ v14.2.0).
            onUpdate: onUpdateProp,
            transformPagePoint: effectiveTransformPagePoint,
            exit: exitProp,
            layoutId: scopedLayoutId
        }) as MotionNodeOptions

    // Public `onProjectionUpdate` fan-out (#379). Emits the same payload the
    // retired legacy ProjectionNode did: page-space boxes measured with
    // motion-applied transforms stripped, delta oriented snapshot→layout
    // (i.e. how far the layout box MOVED), computed with motion-dom's
    // calcBoxDelta so the zero-delta epsilon (±0.01px translate) is
    // unchanged.
    const emitProjectionUpdate = (previous: RectLike, next: RectLike) => {
        if (!onProjectionUpdateProp) return
        const layout = boxFromRect(next)
        const snapshot = boxFromRect(previous)
        const delta = createDelta()
        calcBoxDelta(delta, snapshot, layout)
        onProjectionUpdateProp({
            layout,
            snapshot,
            delta,
            hasLayoutChanged: !isDeltaZero(delta)
        })
    }
    const hasRectChanged = (previous: RectLike, next: RectLike): boolean =>
        Math.abs(previous.left - next.left) > 0.5 ||
        Math.abs(previous.top - next.top) > 0.5 ||
        Math.abs(previous.width - next.width) > 0.5 ||
        Math.abs(previous.height - next.height) > 0.5
    const isViewportOffscreen = (rect: DOMRect): boolean =>
        rect.bottom <= 0 ||
        rect.right <= 0 ||
        rect.top >= window.innerHeight ||
        rect.left >= window.innerWidth

    // Ancestor-transform-invariant layout measurement in scroll-invariant
    // PAGE space, sourced from the upstream motion-dom node (#437): viewport
    // box plus the document root's phase-cached scroll offset, ancestor
    // `layoutScroll` offsets folded in. A viewport scroll between the
    // 'snapshot' (pre-patch) and 'measure' (post-patch) phases cancels
    // exactly, so it can never masquerade as a layout delta.
    const measureLayoutRect = (
        phase: 'snapshot' | 'measure' = 'measure',
        options?: { silent?: boolean }
    ): RectLike | null =>
        // Null without a window (SSR) — every caller lives inside a
        // client-only effect, so the null branch is never animated against.
        motionDomProjection?.measurePageRect(phase, options) ?? null

    // Get current presence depth (0 = direct child of AnimatePresence, undefined = not in AnimatePresence)
    const presenceDepth = getPresenceDepth()

    // Validate key prop only for direct children of AnimatePresence (depth 0)
    // This matches Framer Motion behavior where only immediate children need
    // keys. Null-check rather than falsiness: 0 and '' are valid keys.
    if (context && presenceDepth === 0 && keyProp == null) {
        throw new Error(
            'motion elements that are direct children of AnimatePresence must have a `key` prop. ' +
                'Example: <motion.div key="unique-id" />'
        )
    }

    // Increment depth for descendants so nested motion elements don't require keys
    if (presenceDepth !== undefined) {
        setPresenceDepth(presenceDepth + 1)
    }

    // Upstream AnimatePresence only holds direct motion children for exit.
    // Nested motion elements can animate on mount/update, but their own
    // conditional unmounts are immediate unless wrapped in another boundary.
    const shouldRegisterPresenceExit =
        !!context &&
        presenceDepth === 0 &&
        // A legacy `<AnimatePresence propagate>` child exits as a real node
        // with its parent, and through its own boundary's clone path alone.
        (!inPresenceChild || presenceChildContext?.propagated === true)

    // Use the provided key for presence tracking, normalized to a string so
    // numeric keys (e.g. 0) address the same registry entries as their
    // string form. When not inside AnimatePresence, use a stable identifier
    // based on component instance.
    // trunk-ignore(eslint/no-useless-assignment): false positive — presenceKey is used throughout the component
    const presenceKey = keyProp != null ? String(keyProp) : `motion-${++keyCounter}`

    // In-place key transitions (simulates React's key-based remounting). Plain
    // variables, not $state, so the key-change $effect never subscribes to its
    // own bookkeeping.
    // - keyTrackerPrev: the last key the effect has seen.
    // - keyTransitionExiting: an exit started by a key change is in flight.
    // - keyTransitionFromKey: the key that exit belongs to, so a change back
    //   to it can reverse the exit instead of finishing it.
    // - keyTransitionGeneration: bumped by every new transition, by a
    //   reversal, and on unmount. An async continuation whose generation is
    //   stale returns without touching anything. Interrupted animations never
    //   resolve their promise (motion-dom JSAnimation.stop() only tears down),
    //   so nothing may depend on an awaited exit resuming.
    let keyTrackerPrev = keyProp
    let keyTransitionExiting = false
    let keyTransitionFromKey: typeof keyProp = undefined
    let keyTransitionGeneration = 0

    // Compute merged transition without mutating props to avoid effect write loops
    const mergedTransition = $derived<AnimationOptions>(
        mergeTransitions(motionConfig?.transition ?? {}, transitionProp ?? {})
    )

    // Layout animations fall back to upstream's 0.45 s `defaultLayoutTransition`
    // only when no transition is configured (create-projection-node.ts:670-673,
    // :2926-2929 @ v14.14.0). `mergedTransition` is `{}` in that case, and `{}`
    // is truthy, so hand the projection `undefined` instead.
    const layoutTransition = $derived<AnimationOptions | undefined>(
        motionConfig?.transition === undefined && transitionProp === undefined
            ? undefined
            : mergedTransition
    )

    // The presence teardown (plan 012, P6). A script-level `$effect.pre` is a
    // render effect created now, before the template, and Svelte destroys an
    // effect's children in creation order (`destroy_effect_children`,
    // effects.js:464-488), so this teardown runs before the descendants'
    // and before this component's own projection and VisualElement
    // teardowns: `unregisterChild` can hand the still-mounted nodes, nested
    // ones included, to the exit clone. An `onDestroy` (a user effect, queued
    // until `pop()`) ran after the descendants had torn down.
    if (shouldRegisterPresenceExit) {
        $effect.pre(
            () => () =>
                untrack(() => {
                    pwLog('[presence] teardown', { key: presenceKey })
                    // Already exited with its parent (`propagate`): no clone exit.
                    if (
                        presenceChildContext?.propagated === true &&
                        !presenceChildContext.isPresent
                    )
                        return
                    context.unregisterChild(presenceKey)
                })
        )
    }

    // Capture mid-animation computed styles via rAF so exit clones can start
    // from the correct visual state. Without this, interrupting an enter animation
    // causes the exit to snap (the element is disconnected before onDestroy, so
    // getAnimations()/commitStyles() can't work at clone time).
    // Skipped inside <PresenceChild>: the wrapper drives exit, no clone path.
    // Skipped without a node (a featureless `m`): it never registers an exit,
    // see the `registerChild` effect below.
    $effect(() => {
        if (!(element && visualElement && shouldRegisterPresenceExit)) return
        let rafId: number
        let wasAnimating = false
        const capture = () => {
            if (element && element.isConnected) {
                const animations = element.getAnimations()
                const isAnimating = animations.length > 0
                // ResizeObserver doesn't fire for transform-only animations.
                // Capture their visual rect while they run, plus one final
                // settled frame, so a later clone exit never reuses the tiny
                // registration rect from `initial={{ scale: 0 }}`.
                if (isAnimating || wasAnimating) {
                    const rect = element.getBoundingClientRect()
                    const cs = getComputedStyle(element)
                    // The settle frame (animation just ended) also refreshes
                    // the full style snapshot the exit clone freezes; the
                    // animating frames before it only copy layout fields.
                    context.updateChildState(presenceKey, rect, cs, !isAnimating)
                    // The running animations too: a held exit clone takes them
                    // over (plan 012 A2), and a detached element reports none.
                    context.updateChildAnimatedStyle(
                        presenceKey,
                        cs.opacity,
                        cs.transform,
                        animations
                    )
                }
                wasAnimating = isAnimating
            }
            rafId = requestAnimationFrame(capture)
        }
        rafId = requestAnimationFrame(capture)
        return () => cancelAnimationFrame(rafId)
    })

    // Hand the departing layoutId element's on-screen rect to the next
    // element with the same id, so it can animate from there (plan 008).
    //
    // Upstream measures once, in `unmount()` → `willUpdate()`, while the
    // element is still attached (create-projection-node.ts `unmount`). Svelte
    // removes the DOM BEFORE effect teardowns run (`destroy_effect` →
    // `remove_effect_dom`, then the child teardowns; pinned by
    // `__tests__/layoutIdTeardown.svelte.spec.ts`), so this cleanup can't
    // measure. Rather than re-measure every animation frame for the
    // element's whole lifetime, the projection adapter derives the on-screen
    // rect with zero DOM reads from what it already tracks (last layout read,
    // projection target mid layout animation, `latestValues` transforms).
    // This effect is declared before the adapter's mount effect, so the
    // adapter is still mounted when this cleanup runs. The rect is in PAGE
    // space: the consumer (`commitObservedLayoutChange`) seeds it as a
    // projection snapshot against a layout measured by upstream
    // `measurePageBox()`, so a scrolled page's handoff stays aligned.
    let layoutIdLastRect: RectLike | null = null
    $effect(() => {
        if (!(element && layoutIdProp && layoutIdRegistry)) return
        const adapter = motionDomProjection
        // Fallback only: the rect seen at the last measurement / update pass,
        // in case the adapter can no longer answer at cleanup.
        const remember = () => {
            layoutIdLastRect = adapter?.currentVisualPageRect() ?? layoutIdLastRect
        }
        const offMeasure = adapter?.onMeasure(remember)
        const offCommit = adapter?.onProjectionCommit(remember)
        remember()

        // A plain-DOM change (a sibling growing, a font swap, a resize) can
        // move the element without any update this component sees, and the
        // cached rect would go stale. Watch for moves read-free
        // (IntersectionObserver, `observeMove`); when the browser reports a
        // position the projection can't explain by motion or scroll, take ONE
        // silent measurement to refresh the cache. Nothing is read while the
        // element sits still.
        const target = element
        const stopWatching = observeMove(target, (viewportRect) => {
            if (!adapter || !target.isConnected || adapter.isDrawnAt(viewportRect)) return
            adapter.measurePageRect('measure', { silent: true })
            remember()
        })

        return () => {
            stopWatching()
            offMeasure?.()
            offCommit?.()
            const rect = adapter?.currentVisualPageRect() ?? layoutIdLastRect
            layoutIdLastRect = null
            // Only a real removal is a handoff. This cleanup also runs when
            // the id changes on an element that stays mounted (the effect
            // reads `layoutIdProp`), and Svelte teardowns read the value from
            // before the write (`old_values`), so it would write the OLD id
            // with the rect of an element still on screen. That is a stack
            // switch (#1411), not a handoff. On a real removal Svelte has
            // already detached the DOM (`__tests__/layoutIdTeardown.svelte.spec.ts`).
            if (!target.isConnected && rect && scopedLayoutId) {
                layoutIdRegistry.snapshot(
                    scopedLayoutId,
                    new DOMRect(rect.left, rect.top, rect.width, rect.height),
                    mergedTransition ?? {},
                    target
                )
            }
        }
    })

    /** Layout keys a `style` motion value can drive (plan 012, placement). */
    const LAYOUT_STYLE_KEYS = [
        'top',
        'right',
        'bottom',
        'left',
        'width',
        'height',
        'margin',
        'marginTop',
        'marginRight',
        'marginBottom',
        'marginLeft',
        'padding',
        'paddingTop',
        'paddingRight',
        'paddingBottom',
        'paddingLeft'
    ]
    /**
     * Plan 012 (P3): how this element's projection node moves to its exit
     * clone. Every element whose `MeasureLayout` upstream renders (`layout`,
     * `layoutId`, `drag`) is held. `canHandOff` runs in the teardown, where
     * the destroyed `measureLayoutMounted` recomputes from its dependencies'
     * pre-flush values, as upstream's `MeasureLayout` keeps its last props.
     */
    const layoutHandOff: PresenceLayoutHandOff = {
        canHandOff: () =>
            !!motionDomProjection?.isMounted &&
            !motionDomProjection.isHandedOff &&
            measureLayoutMounted,
        ownedLayoutKeys: () => {
            const style = untrack(() => styleProp)
            const keys =
                style && typeof style === 'object'
                    ? LAYOUT_STYLE_KEYS.filter((key) =>
                          isMotionValue((style as Record<string, unknown>)[key])
                      )
                    : []
            // trunk-ignore(eslint/svelte/prefer-svelte-reactivity): a read-only snapshot for the exit clone, never mutated or tracked
            return new Set(keys)
        },
        handOff: (clone, release) => motionDomProjection?.handOffToExitClone(clone, release)
    }

    // Reactively update registration when element/exit/transition props change.
    //
    // Only with a node. Upstream registers a child with its `PresenceChild`
    // from the exit feature (`motion/features/animation/exit.ts:73-83`), which
    // needs a VisualElement. A featureless `m` never registers, so when it is
    // removed nothing holds it (`PresenceChild.tsx:104-113`): it leaves at once,
    // with no clone, and never blocks a `mode="wait"` sibling. The node is
    // `$state.raw`, so a late node registers as soon as it exists.
    // Plan 012 (P5): also a child without an `exit` whose `MeasureLayout`
    // would be rendered upstream (`layout`, `layoutId`, `drag`): its
    // projection node holds the exit (`MeasureLayout.tsx:136-143, 188-217`
    // @ v14.7.1), so it must be found when it unregisters.
    $effect(() => {
        if (
            element &&
            visualElement &&
            shouldRegisterPresenceExit &&
            (exitProp !== undefined || measureLayoutMounted)
        ) {
            const resolvePresenceExit = (custom: unknown) => {
                const resolved = resolveExit(
                    exitProp,
                    variantsProp,
                    custom !== undefined ? custom : effectiveCustom
                )
                if (!resolved) return undefined
                return resolved as DOMKeyframesDefinition
            }
            const filteredExit = resolvePresenceExit(resolvePresenceCustom())
            context.registerChild(
                presenceKey,
                element,
                filteredExit,
                // A clone that isn't held animates a copy with no
                // VisualElement, so `shouldSkipAnimations` cannot reach it; a
                // held clone animates through the re-homed VisualElement (plan
                // 012), whose `animate(clone, …)` copies the transition too.
                // motion-dom's `animateTarget` copies `transition.skipAnimations`
                // onto every per-value transition, so threading it here is what
                // makes exits instant under `<MotionConfig skipAnimations>`.
                // Deliberately NOT folded into the shared `mergedTransition`
                // derived: that value also feeds the projection adapter, and
                // upstream does not skip layout/FLIP animations. `reduceMotion`
                // rides the same way: vanilla `animate()` makes positional
                // values of an unheld clone instant only when the transition
                // asks (effects.ts:73 @ v14.14.0).
                {
                    ...mergedTransition,
                    ...(skipAnimations ? { skipAnimations: true } : {}),
                    ...(reducedMotion ? { reduceMotion: true } : {})
                },
                resolvePresenceExit,
                // Plan 015b (R6): the clone's completion re-renders this group.
                layoutGroupContext?.group,
                // Plan 012 (P3): hand the projection node to the exit clone.
                layoutHandOff
            )
        }
    })

    // Update presence context with current state when element is ready and has size.
    // Skipped inside <PresenceChild> — the rect/style snapshot only feeds the clone path.
    $effect(() => {
        if (!(shouldRegisterPresenceExit && element && visualElement && isLoaded === 'ready'))
            return

        let lastWidth = 0
        let lastHeight = 0
        let stopped = false

        const measureAndUpdate = () => {
            if (stopped || !element || !element.isConnected) return
            const rect = element.getBoundingClientRect()
            const style = getComputedStyle(element)
            if (
                Math.abs(rect.width - lastWidth) > 0.5 ||
                Math.abs(rect.height - lastHeight) > 0.5
            ) {
                lastWidth = rect.width
                lastHeight = rect.height
                context.updateChildState(presenceKey, rect, style)
            }
        }

        // Observe size changes
        const resizeObserver = new ResizeObserver(() => {
            pwLog('[motion][resize]', { key: presenceKey })
            measureAndUpdate()
        })
        try {
            resizeObserver.observe(element)
        } catch {
            // Ignore
        }

        // Initial measure once
        pwLog('[motion][initial-measure]', { key: presenceKey })
        measureAndUpdate()

        return () => {
            stopped = true
            try {
                resizeObserver.disconnect()
            } catch {
                // Ignore
            }
        }
    })

    const isPlaywright = isPlaywrightEnv()

    // Recognized HTML void elements that cannot contain children
    const isVoidTag = $derived(VOID_TAGS.has(tag as string))

    const motionValueChildInitialText = $derived(
        motionValueChild ? renderMotionValueChild(motionValueChild) : ''
    )
    let motionValueChildText = $state<string | undefined>(undefined)

    $effect(() => {
        if (!motionValueChild) {
            motionValueChildText = undefined
            return
        }

        motionValueChildText = renderMotionValueChild(motionValueChild)
        if (!element) return

        return bindMotionValueChild(motionValueChild, element, (text) => {
            motionValueChildText = text
        })
    })

    // Variant inheritance and resolution
    // `inherit={false}` severs BOTH label channels (animate store + initial
    // context) so the node neither follows its parent nor lets the parent's
    // labels reach its descendants. Matches motion b63833cb0 ("Honour
    // inherit={false} in variant inheritance and propagation"). Read once at
    // init, like the rest of the context wiring.
    const inheritsVariants = untrack(() => inheritProp !== false)
    const parentVariantStore = inheritsVariants ? getVariantContext() : undefined
    const animateControls = $derived(isAnimationControls(animateProp) ? animateProp : undefined)
    const declarativeAnimateProp = $derived(animateControls ? undefined : animateProp)

    // Get initial inherited variant synchronously
    let initialInheritedVariant: string | undefined = undefined
    if (parentVariantStore) {
        parentVariantStore.subscribe((v) => (initialInheritedVariant = v))()
    }

    // Create store with initial value so children can inherit immediately
    const initialVariantValue =
        typeof declarativeAnimateProp === 'string'
            ? declarativeAnimateProp
            : (variantsProp && initialInheritedVariant) || undefined
    const localVariantStore = writable<string | undefined>(initialVariantValue)

    let inheritedVariant = $state<string | undefined>(initialInheritedVariant)

    $effect(() => {
        if (!parentVariantStore) {
            inheritedVariant = undefined
            return
        }
        const unsubscribe = parentVariantStore.subscribe((v) => (inheritedVariant = v))
        return () => unsubscribe()
    })

    // Use the initial value first, then switch to reactive once mounted
    const effectiveAnimate = $derived(
        declarativeAnimateProp ??
            (variantsProp ? (inheritedVariant ?? initialInheritedVariant) : undefined)
    )

    // Propagate initial={false} to children BEFORE setting variant context
    // AnimatePresence initial={false} only applies on first render - check shouldAnimateEnter(key)
    const parentInitialFalse = getInitialFalseContext()
    const presenceSkipEnter = context ? !context.shouldAnimateEnter(presenceKey) : false
    /**
     * Motion 14.6.0 (`framer-motion/src/motion/index.tsx`, #2362): an element
     * that mounts with the layoutId of one that's already on screen takes over
     * from it with a shared layout animation, so visually it has already
     * entered. Mount it as if `initial={false}`. Only when it has an
     * `initial`: without one there's no entrance to skip, and `initial={false}`
     * would make its animate values its base values.
     *
     * Svelte can destroy the departing element before this one's script runs
     * (its rect is then in the layoutId registry) or after (it is still its
     * shared-layout stack's lead), so check both. Evaluated once, at init.
     */
    const layoutIdTakeover = untrack(() => {
        if (!scopedLayoutId || initialProp === undefined || initialProp === false) return false
        return (
            layoutIdRegistry.has(scopedLayoutId) ||
            !!rootProjectionNode.current?.sharedNodes.get(scopedLayoutId)?.lead
        )
    })
    const effectiveInitialProp =
        presenceSkipEnter || layoutIdTakeover
            ? false
            : initialProp !== undefined
              ? initialProp
              : parentInitialFalse && variantsProp
                ? false
                : undefined

    pwLog('[motion] mount', {
        presenceSkipEnter,
        effectiveInitialProp,
        initialProp,
        animateProp
    })

    if (initialProp === false || layoutIdTakeover) {
        setInitialFalseContext(true)
    }

    // Provide context immediately during initialization so children can inherit
    setVariantContext(localVariantStore)

    // The `initial` half of upstream's variant context (plan 006).
    //
    // `getCurrentTreeVariants` (framer-motion context/MotionContext/utils.ts)
    // publishes BOTH labels: a variant-CONTROLLING node contributes its own
    // `initial`/`animate` labels, and a non-controlling node passes its parent's
    // straight through so labels reach any depth. We already had the animate half
    // (`localVariantStore`); without the initial half a child carrying only a
    // `variants` map had nothing to seed its first paint from and rendered at its
    // natural pose — the first expand then animated to a pose it already occupied.
    //
    // `initial === false` is deliberately NOT carried here: it keeps its own
    // boolean channel (`setInitialFalseContext`), as upstream keeps them separate.
    const inheritedInitialVariant = inheritsVariants ? getInitialVariantContext() : undefined
    // `untrack`: variant context is resolved ONCE during init, exactly as
    // upstream's `useCreateMotionContext` memoizes on the label values. Reading
    // the props reactively here would only add spurious dependencies.
    setInitialVariantContext(
        untrack(() => {
            const isControllingVariantLabels = isControllingVariants({
                animate: animateProp,
                initial: initialProp,
                whileHover: whileHoverProp,
                whileTap: whileTapProp,
                whileFocus: whileFocusProp,
                whileInView: whileInViewProp,
                whileDrag: whileDragProp,
                whilePinch: whilePinchProp
            } as MotionNodeOptions)
            if (!isControllingVariantLabels) return inheritedInitialVariant
            return isVariantLabel(initialProp) ? (initialProp as string | string[]) : undefined
        })
    )

    // Custom-value inheritance. Children with no `custom` prop adopt the
    // nearest motion ancestor's value. Reactive via a writable store so a
    // parent updating `custom` re-fires descendants' variant resolution.
    const parentCustomStore = getCustomContext()
    let inheritedCustom: unknown = undefined
    if (parentCustomStore) {
        parentCustomStore.subscribe((v) => (inheritedCustom = v))()
    }
    const initialCustomValue = customProp !== undefined ? customProp : inheritedCustom
    const localCustomStore = writable<unknown>(initialCustomValue)
    setCustomContext(localCustomStore)

    let parentInheritedCustom = $state<unknown>(inheritedCustom)
    $effect(() => {
        if (!parentCustomStore) {
            parentInheritedCustom = undefined
            return
        }
        const unsubscribe = parentCustomStore.subscribe((v) => (parentInheritedCustom = v))
        return () => unsubscribe()
    })
    const effectiveCustom = $derived(customProp !== undefined ? customProp : parentInheritedCustom)
    $effect(() => {
        localCustomStore.set(effectiveCustom)
    })

    // MotionValue-bound SVG attributes (`cx`, `stroke-width`, `attrX`, …) must be
    // pulled out of `rest` before it reaches the raw spread, or they stringify as
    // `[object Object]`. They are carried into the VisualElement's props instead,
    // where `scrapeSVGMotionValuesFromProps` binds them and the node's
    // `svgEffect` writers write them (styles or attributes, per Motion 15).
    //
    // Declared ABOVE the VisualElement creation block: `buildMotionNodeProps()`
    // runs inside that initializer, so a declaration below it would sit in its
    // temporal dead zone.
    //
    // `forwardedRest` is `rest` minus what `MotionConfig`'s `isValidProp`
    // rejects. Upstream filters the raw props before rendering
    // (`render/dom/use-render.ts:40-45` → `filter-props.ts`), so the validator
    // sees the names as written (`attrX`, not `x`). With no validator `rest`
    // passes through untouched.
    const isValidProp = $derived(motionConfig?.isValidProp)
    const forwardedRest = $derived<Record<string, unknown>>(
        isValidProp
            ? filterProps(rest as Record<string, unknown>, isValidProp)
            : (rest as Record<string, unknown>)
    )
    const svgAttrSplit = $derived(
        isSVGTag(String(tag)) ? extractSVGMotionValueAttributes(forwardedRest) : null
    )
    const svgMotionValueAttrs = $derived(svgAttrSplit?.motionValueAttrs ?? {})

    // ── The single motion-dom VisualElement for this component (#449) ────────
    //
    // Declared HERE, after `effectiveInitialProp` / `effectiveAnimate` /
    // `effectiveCustom`, because `createAnimationState` resolves variants off
    // `visualElement.props` and must see the same resolved values the legacy
    // writer saw. `visualElementStore` is a `WeakMap<instance, VisualElement>`
    // written in `VisualElement.mount()`, so there is exactly one node per
    // element and the projection adapter is handed this instance.
    //
    // The VisualElement and the projection adapter exist only while the
    // component has features: at init, or later when an `m`'s LazyMotion bundle
    // arrives (upstream `use-visual-element.ts:60-87` creates the node the first
    // render `lazyContext.renderer` exists). Both are `$state.raw`, and children
    // read them through getter contexts, so a late parent still reaches children
    // that create their node after it. Effects that read them re-run once when a
    // late node arrives; never write them from an effect that reads them.
    const readVisualElementParent =
        typeof window !== 'undefined' ? getVisualElementParent() : () => undefined
    const readMotionDomProjectionParent =
        typeof window !== 'undefined' ? getMotionDomProjectionParent() : () => null
    let visualElement = $state.raw<ReturnType<typeof createMotionVisualElement> | null>(null)
    let motionDomProjection = $state.raw<MotionDomProjectionAdapter | null>(null)
    setVisualElementParent(() => visualElement)
    setMotionDomProjectionParent(() => motionDomProjection)
    // Without a node on the client, style MotionValues and forced keys render
    // their first-render values (see `featurelessStyleValues`).
    const serializedStyleProp = $derived(
        serializeMotionStyle(
            typeof window !== 'undefined' && !visualElement
                ? freezeMotionStyle(styleProp, featurelessStyleValues, {
                      layout: layoutProp,
                      layoutId: layoutIdProp
                  })
                : styleProp,
            transformTemplateProp
        )
    )

    /**
     * Whether `style.opacity` is a MotionValue. Every `makeLatestValues` call
     * here passes `buildMotionNodeProps(false)`, which omits `style`, so the
     * scrape cannot see it; Motion 15's opacity-0 → 0.001 seed exempts it.
     *
     * @returns `true` when the `style` prop binds opacity to a MotionValue.
     */
    const hasStyleOpacityMotionValue = (): boolean =>
        !!styleProp &&
        typeof styleProp === 'object' &&
        isMotionValue((styleProp as Record<string, unknown>).opacity)

    // The rest of the first-render visual state of a component that started
    // featureless: what `makeLatestValues` seeds from `initial` / `animate`
    // (upstream `useConstant(make)`, use-visual-state.ts:134-142). The no-node
    // render reads it instead of re-deriving every pass, and a late node is
    // seeded from it together with `featurelessStyleValues`. No style keys:
    // `buildMotionNodeProps(false)` omits `style` (plan 016, Design 4).
    const featurelessScrapedMotionValues: ResolvedValues | undefined =
        typeof window !== 'undefined' && startedFeatureless ? {} : undefined
    const featurelessLatestValues =
        typeof window !== 'undefined' && startedFeatureless
            ? untrack(() =>
                  makeLatestValues(
                      buildMotionNodeProps(false),
                      { initial: inheritedInitialVariant, animate: effectiveAnimate },
                      buildPresenceContext(),
                      isSVGTag(String(tag))
                          ? scrapeSVGMotionValuesFromProps
                          : scrapeHTMLMotionValuesFromProps,
                      {
                          hasStyleOpacityMotionValue: hasStyleOpacityMotionValue(),
                          renderedMotionValues: featurelessScrapedMotionValues
                      }
                  )
              )
            : undefined

    /**
     * The latest values a render without a node draws from. On the client the
     * only node-less render is a featureless `m`: it keeps its first-render
     * state (upstream `useConstant(make)`), so it reads the init snapshot. The
     * server seeds them with the SAME function and arguments the client node is
     * created with (`makeLatestValues`).
     *
     * @returns The latest values to render.
     */
    const nodelessLatestValues = (): Record<string, unknown> =>
        typeof window !== 'undefined'
            ? (featurelessLatestValues ?? {})
            : makeLatestValues(
                  buildMotionNodeProps(false),
                  { initial: inheritedInitialVariant, animate: effectiveAnimate },
                  buildPresenceContext(),
                  isSVGTag(String(tag))
                      ? scrapeSVGMotionValuesFromProps
                      : scrapeHTMLMotionValuesFromProps,
                  { hasStyleOpacityMotionValue: hasStyleOpacityMotionValue() }
              )

    /**
     * Create this component's motion-dom VisualElement and its projection
     * adapter, and publish both (`visualElement`, `motionDomProjection`).
     *
     * Runs once per component, on the client only: at init when the component
     * has features (every `motion`, an `m` in a sync LazyMotion), otherwise
     * from the `$effect.pre` below the first time an `m`'s LazyMotion bundle
     * is available (upstream `motion/utils/use-visual-element.ts:60-87`).
     *
     * @param late Whether the component rendered before its features arrived.
     *   A late node gets `manuallyAnimateOnMount = true`, so it animates in
     *   from `initial` (upstream `use-visual-element.ts:84-86`). It is seeded
     *   from the first-render snapshot. A style MotionValue that changed since
     *   the first render keeps its value, which wins over `initial`; an
     *   unchanged one is reset to the seed, as upstream (`motion-dom`
     *   `render/VisualElement.ts` constructor @ v15.0.3, #4160).
     * @returns Nothing.
     */
    const createNodes = (late: boolean) => {
        // Upstream order: the scraped style values first, then the `initial` /
        // `animate` targets over them (use-visual-state.ts:66-71 and on).
        const lateSeed = late
            ? { ...featurelessStyleValues, ...featurelessLatestValues }
            : undefined
        // `untrack`: the node is created ONCE with the props of this render, the
        // way upstream's `useConstant(makeState)` does (use-visual-state.ts:135).
        // Later prop changes flow through the update effect below, not by
        // rebuilding the node.
        const node = untrack(() =>
            createMotionVisualElement({
                // No `style` at creation: the adapter used to construct
                // its node with `props: {}` and bind the style
                // MotionValues on its first `updateOptions`, so seeding
                // them into `latestValues` here would move that write
                // earlier than it has ever happened.
                props: buildMotionNodeProps(false),
                parent: readVisualElementParent(),
                // `latestValues` is authoritative now: `animationState`
                // drives it (animateChanges below) and the VE renders it,
                // so the seed is the real starting state rather than a
                // claim the DOM does not back. Landed atomically with the
                // legacy-writer deletion — plan 002 Step 3.
                seedLatestValues: true,
                // A late node starts from the first render, not the current
                // props (see `featurelessLatestValues`), and forwards the
                // first-render scraped MotionValues (e.g. SVG attributes) so
                // `VisualElement`'s constructor keeps any that changed (#4160).
                latestValues: lateSeed,
                motionValues: late ? featurelessScrapedMotionValues : undefined,
                // `props` has no `style`, so flag a MotionValue opacity for
                // the opacity-0 → 0.001 seed exemption (Motion 15).
                hasStyleOpacityMotionValue: hasStyleOpacityMotionValue(),
                // plan 004: the PresenceChild adapter (null for direct
                // AnimatePresence children, which use the clone path).
                presenceContext: buildPresenceContext(),
                // Inherited variant labels travel via `context`, NOT via
                // props — upstream's exact split (`use-visual-state.ts`
                // takes `props` and `MotionContext` separately).
                //
                // `props.animate` must stay undefined for an inheriting
                // child so `isControllingVariants` is false and
                // `addVariantChild` registers it for parent-driven
                // propagation. But `makeLatestValues` then has nothing to
                // seed from, so the child would first-paint unstyled. The
                // context supplies the label for SEEDING only, which is how
                // a stacked child renders correctly before its parent ever
                // animates. (plan 002 Step 5)
                // Both halves of the variant context. `makeLatestValues`
                // applies each only when the node has no OWN value
                // (`if (initial === undefined) initial = context.initial`),
                // so an own `initial` still wins — the precedence is not
                // duplicated here.
                context: {
                    initial: inheritedInitialVariant,
                    animate: effectiveAnimate
                },
                reducedMotionConfig: motionConfig?.reducedMotion ?? 'never',
                skipAnimations,
                isSVG: isSVGTag(String(tag))
            })
        )
        visualElementForRelatives = node
        // `initial={false}` (own prop, inherited, or a presence re-entry that
        // must not replay) means "start AT the animate target".
        // `makeLatestValues` already seeded from `animate`'s LAST keyframe
        // because `props.initial === false`; this flag stops `animateChanges`
        // animating on the first pass.
        //
        // Upstream derives it from BOTH sources — the prop and
        // `presenceContext.initial === false` (use-visual-element.ts:64-76) — so
        // an `AnimatePresence initial={false}` wrapper suppresses the first enter
        // even when the element itself declares an `initial`. (plan 004 Step 3)
        node.blockInitialAnimation =
            effectiveInitialProp === false || node.presenceContext?.initial === false
        // Upstream use-visual-element.ts:84-86: a node created after the first
        // commit must run its initial animation.
        if (late) node.manuallyAnimateOnMount = true
        // The node is created without `style` (see above), so motion-dom's own
        // constructor loop never sees the style MotionValues. Mirror it here
        // (`render/VisualElement.ts` constructor @ v15.0.3, #4160): a style
        // MotionValue that changed since the first render (compared with its
        // first-render value, upstream's `visualState.motionValues`) is kept
        // and written into `latestValues`, so it wins over `initial`. An
        // unchanged one is reset to the seed (`initial`, or its first-render
        // value), and the first `node.update()` then binds it. `baseTarget` is
        // left alone, as upstream copies it before this loop. `willChange` is
        // left out, as upstream does (`const { willChange, ...initialMotionValues }`).
        if (lateSeed) {
            const style = untrack(() => styleProp)
            if (style && typeof style === 'object') {
                for (const [key, value] of Object.entries(style)) {
                    if (key === 'willChange') continue
                    const first = lateSeed[key]
                    if (first === undefined || !isMotionValue(value)) continue
                    const current = value.get() as AnyResolvedKeyframe
                    // Changed since the first render: keep it (#4160).
                    if (current !== featurelessStyleValues?.[key]) node.latestValues[key] = current
                    else value.set(first)
                }
            }
        }
        // Upstream's constructor copies the seeded state into the base target
        // (`render/VisualElement.ts`: `this.baseTarget = { ...latestValues }`),
        // and that state holds every style MotionValue's mount-time value, so
        // a `while*` state that ends animates each removed key back to it
        // (`animateChanges`, `render/utils/animation-state.ts`). Our node is
        // created without `style` (see above), so those keys are missing and
        // the gesture's end would leave the value where it was. Seed them here,
        // once, without touching `latestValues`. The node's own scraper gives
        // the key motion-dom animates; an `initial` value already in the base
        // target wins, as it does upstream. SVG attribute MotionValues need no
        // seed: `buildMotionNodeProps(false)` carries them at creation.
        // `baseTarget` is `@internal` upstream, so it is absent from the types.
        const { baseTarget } = node as unknown as { baseTarget: Record<string, unknown> }
        const style = untrack(() => styleProp)
        const styleMotionValues = node.scrapeMotionValuesFromProps(
            { style } as MotionNodeOptions,
            {},
            node
        )
        for (const [key, value] of Object.entries(styleMotionValues)) {
            if (isMotionValue(value) && baseTarget[key] === undefined) {
                node.setBaseTarget(key, value.get() as AnyResolvedKeyframe)
            }
        }
        visualElement = node
        motionDomProjection = new MotionDomProjectionAdapter({
            parent: readMotionDomProjectionParent(),
            getBaseTransform: () => userBaseTransform,
            visualElement: node,
            group: layoutGroupContext?.group
        })
    }
    if (typeof window !== 'undefined' && !startedFeatureless) createNodes(false)

    // An SVG element's attributes, built ONCE from the first render's latest
    // values (the node's seed, or a featureless `m`'s snapshot), as upstream
    // memoises them on the visual state (framer-motion `render/svg/use-props.ts`
    // @ v15.0.0). The node owns them after mount, so the spread must never
    // re-seed them: a stale seed would race it, and a tracked read of a
    // Svelte-augmented MotionValue would rebuild the spread every frame.
    const svgFirstRenderAttrs = untrack(() =>
        isSVGTag(String(tag))
            ? buildSVGFirstRenderProps(
                  visualElement?.latestValues ?? nodelessLatestValues(),
                  String(tag),
                  { transformTemplate: transformTemplateProp }
              ).attrs
            : undefined
    )
    // The late path: an `m` whose LazyMotion bundle arrives after init.
    $effect.pre(() => {
        if (featureless || visualElement) return
        untrack(() => createNodes(true))
    })

    /**
     * Whether this element's drag gesture is live. Reads the `drag` feature's
     * `VisualElementDragControls` (registered in motion-dom's
     * `elementDragControls` map when it attaches its listeners).
     */
    const isDragActive = (): boolean =>
        !!(visualElement && elementDragControls.get(visualElement)?.isDragging)

    $effect(() => {
        if (!variantsProp) return localVariantStore.set(undefined)
        if (typeof declarativeAnimateProp === 'string')
            return localVariantStore.set(declarativeAnimateProp)
        if (typeof effectiveAnimate === 'string') return localVariantStore.set(effectiveAnimate)
        localVariantStore.set(undefined)
    })

    const resolvedInitial = $derived(
        resolveInitial(effectiveInitialProp, variantsProp, effectiveCustom)
    )
    const resolvedAnimate = $derived(
        resolveAnimate(effectiveAnimate, variantsProp, effectiveCustom)
    )
    // `resolvedExit` is gone: the exit target is resolved by the animationState
    // from `props.exit` now, and the clone path resolves its own via
    // `resolvePresenceExit`. (plan 004 Step 4)

    /**
     * The from-state a KEY CHANGE should rewind to.
     *
     * Deliberately resolved from the RAW reactive `initialProp`, not from
     * `effectiveInitialProp`. The latter is forced to `false` for the lifetime of
     * the component when `AnimatePresence initial={false}` suppressed the FIRST
     * enter (`presenceSkipEnter` is computed once at init), but upstream applies
     * that suppression only to the first render — a later key change is a fresh
     * mount and must animate. Using the effective value left the rewind empty and
     * the element stranded on its exit target. (plan 004 Step 4)
     */
    const keyChangeInitialKeyframes = $derived(
        getInitialKeyframes(resolveInitial(initialProp, variantsProp, effectiveCustom)) as Record<
            string,
            unknown
        >
    )

    // No `resolvedWhile*` here: the animationState resolves variant LABELS
    // against `variants` itself (plan 003), and tap's `tabindex` reads the raw
    // props, as upstream `use-props.ts:76-81` does (plan 016). `whileDrag` goes
    // through the animationState (`VisualElementDragControls` sets it active).

    // Extract keyframes from resolved initial, handling initial={false}
    const initialKeyframes = $derived(
        getInitialKeyframes(resolvedInitial) as Record<string, unknown>
    )

    // Animate values used as the inline-style baseline so an animated value
    // (transforms included) persists after the WAAPI animation completes
    // (#377). Not filtered under reduced motion: motion-dom makes positional
    // values instant instead of dropping them.
    const animateKeyframes = $derived(resolvedAnimate as Record<string, unknown> | undefined)
    // Re-entry while this key's exit clone is still animating out (plan 010
    // Step 5). Upstream never unmounts an exiting child: AnimatePresence keeps
    // rendering it and flips its `isPresent` back to true
    // (AnimatePresence/index.tsx render map, PresenceChild context), so the
    // SAME element animates from wherever the exit had got to back to its
    // `animate` target. The clone path can't keep the element, so this one
    // takes the exit over: the clone is removed (no overlap) and this
    // element starts from the values it was showing, instead of replaying
    // `initial`. Runs before first paint, while `latestValues` is only seeded.
    // Init-time only: a node created late (a featureless `m`) never takes a
    // handoff, which is right, because it never registered an exit.
    let reentryRestore: Record<string, string | number> | undefined
    const initNode = untrack(() => visualElement)
    const reentryHandoff =
        initNode && shouldRegisterPresenceExit ? context?.takeExitHandoff(presenceKey) : undefined
    if (initNode && reentryHandoff) {
        const reentryNode = initNode
        untrack(() => {
            const lastKeyframe = (value: unknown): unknown =>
                Array.isArray(value) ? (value as unknown[])[value.length - 1] : value
            const target = (animateKeyframes ?? {}) as Record<string, unknown>
            const seed: Record<string, unknown> = {}
            // Keys the enter would replay from `initial` start where the
            // element already was — its animate target — like upstream, where
            // the element never went back to `initial`.
            for (const key of Object.keys((initialKeyframes ?? {}) as Record<string, unknown>)) {
                const value = lastKeyframe(target[key])
                if (value != null) seed[key] = value
            }
            // Exit keys start from what the clone was showing.
            Object.assign(seed, reentryHandoff.from)
            for (const [key, value] of Object.entries(seed)) {
                const motionValue = reentryNode.getValue(key)
                if (motionValue) motionValue.jump(value as AnyResolvedKeyframe)
                else reentryNode.setStaticValue(key, value as AnyResolvedKeyframe)
            }
            // Exit keys the enter won't animate go back to their pre-exit
            // value once mounted (upstream animates them to the base target).
            for (const key of Object.keys(reentryHandoff.from)) {
                if (key in target || reentryHandoff.base[key] === undefined) continue
                reentryRestore ??= {}
                reentryRestore[key] = reentryHandoff.base[key]
            }
        })
    }

    const optimizedAppearEntries = $derived(
        createOptimizedAppearData(
            initialKeyframes as Record<string, unknown> | undefined,
            animateKeyframes,
            mergedTransition,
            // Upstream reads initial's `transition.out` from the FIRST label of a
            // list (motion-dom animation-state.ts `resolveInitial`), while
            // `initialKeyframes` merges the list (last label wins). `null` = the
            // first label has no transition: don't fall back to the merged one.
            Array.isArray(effectiveInitialProp)
                ? ((
                      (resolveInitial(effectiveInitialProp[0], variantsProp, effectiveCustom) ||
                          undefined) as { transition?: AnimationOptions } | undefined
                  )?.transition ?? null)
                : undefined
        )
    )
    // Upstream never WAAPI-accelerates `transform` while a `transformTemplate`
    // is present (motion-dom waapi.ts: `name !== "transform" || !transformTemplate`).
    // Our optimized-appear handoff is all-or-nothing per element, so when the
    // appear animation would include a transform under a template we suppress the
    // bootstrap entirely and let the main-thread enter animation run the templated
    // transform. That prevents an untemplated transform from painting before
    // hydration/handoff. Opacity-only appears are unaffected and stay accelerated. (#402)
    const optimizedAppearSuppressedByTransformTemplate = $derived(
        !!transformTemplateProp &&
            optimizedAppearEntries.some((entry) => entry.name === 'transform')
    )
    const optimizedAppearId = $derived(
        // A component that started featureless (an `m` outside LazyMotion or in
        // an async one, decided the same way on the server and the client) has
        // no node to hand the appear animation off to, so it gets no appear id,
        // attribute or script. The constant keeps a later bundle from injecting
        // them after load (plan 016, Design 3).
        !startedFeatureless &&
            effectiveInitialProp !== false &&
            isNotEmpty(initialKeyframes) &&
            isNotEmpty(animateKeyframes) &&
            !optimizedAppearSuppressedByTransformTemplate &&
            // The appear bootstrap drives WAAPI directly (`startWaapiAnimation`),
            // bypassing the VisualElement — so neither `shouldSkipAnimations`
            // nor `shouldReduceMotion` can reach it. Under `skipAnimations` or
            // reduced motion, suppress the handoff entirely and let the
            // main-thread enter animation, which goes through the VisualElement,
            // apply the instant rule.
            !skipAnimations &&
            // Same reason as skipAnimations: the bootstrap would tween
            // transforms that reduced motion makes instant.
            !reducedMotion
            ? `svelte-motion-${componentHydrationId}`
            : undefined
    )
    $effect.pre(() => {
        optimizedAppearIdForNode = optimizedAppearId
    })
    const optimizedAppearScript = $derived(
        createOptimizedAppearScript(optimizedAppearId, optimizedAppearEntries, motionConfig?.nonce)
    )
    const renderedOptimizedAppearScript = $derived(
        optimizedAppearScript && (typeof window === 'undefined' || !window.MotionIsMounted)
            ? optimizedAppearScript
            : ''
    )
    // A ~215-line block lived here: the SVG path-drawing MotionValue readers
    // (`readSVGPathDrawingState`, `cleanupSVGPathAttributeEffect`), the
    // stoppable-control promise plumbing (`getFinishedPromise`,
    // `getAnimationPromise`, `activeAnimationControls`,
    // `trackAnimationControlsControl`) and the whole templated-transform
    // subsystem (`templatedTransform*`, `splitTemplatedTransformPayload`,
    // `getTemplatedTransform*`).
    //
    // Every one of them was reachable ONLY from the three deleted legacy writers
    // (`executeAnimation`, `startAnimationControlsDefinition`,
    // `applyAnimationControlsTarget`). The VisualElement supersedes all three
    // concerns: it composes templated transforms natively via
    // `buildHTMLStyles(state, latestValues, props.transformTemplate)`, its
    // MotionValues are the stoppable handles, and `svgEffect` (still live below)
    // owns SVG attribute writes. `e2e/svg` and `e2e/utilities/transform-template`
    // both stay green. (plan 002 Step 7)

    /**
     * Resolves a controls definition for `controls.set()`. A resolver gets
     * `custom`, the node's current values and their velocities, as upstream's
     * `resolveVariant` passes them (`motion-dom`
     * `render/utils/resolve-variants.ts` `getValueState` @ v15.0.3).
     *
     * @param definition - The definition passed to `controls.set()`.
     * @param node - The component's VisualElement.
     * @returns The target to jump to, or `undefined` for an unknown label.
     */
    const resolveAnimationControlsDefinition = (
        definition: AnimationControlsDefinition,
        node: NonNullable<typeof visualElement>
    ): DOMKeyframesDefinition | undefined => {
        const current: ResolvedValues = {}
        const velocity: ResolvedValues = {}
        node.values.forEach((value, key) => {
            current[key] = value.get()
            velocity[key] = value.getVelocity()
        })
        const resolvedDefinition =
            typeof definition === 'function'
                ? definition(effectiveCustom, current, velocity)
                : definition
        if (typeof resolvedDefinition === 'string' || Array.isArray(resolvedDefinition)) {
            return resolveVariantList(
                variantsProp,
                resolvedDefinition,
                effectiveCustom,
                current,
                velocity
            )
        }
        return resolvedDefinition
    }

    // `applyAnimationControlsTarget`, `snapshotFrozenControlsValues`,
    // `stopAnimationControlsAnimations` and `startAnimationControlsDefinition`
    // lived here (~340 lines). All four are gone: the controls subscriber below
    // drives the VisualElement through `animateVisualElement`, which resolves
    // labels/lists/function-form definitions itself, notifies
    // AnimationStart/Complete, and retargets the SAME MotionValues — so the
    // generation counters, the frozen-value snapshots and the settle bookkeeping
    // they existed to maintain are all inherent to the node now. (plan 002 Step 7)

    // `animateSVGPathAttributes` / `stripSVGPathKeyframes` / `isSVGPathElement`
    // lived here. They were used ONLY by the two deleted legacy writers
    // (`executeAnimation` and `startAnimationControlsDefinition`), so they are
    // unreferenced now.
    //
    // The Step 6 skip ruling that kept SVG handling out of plan 002 has since
    // been lifted (svg-through-ve plan 001): the SVG attribute subscription and
    // both hand-rolled path-conversion call sites are gone too. The
    // SVGVisualElement is the single writer for SVG values AND path drawing:
    // its `svgEffect` writers (`getSVGValueRender`, motion-dom
    // `effects/svg/index.ts` @ v15.0.0) write each key as a style or an
    // attribute, and compose the dash attributes from the raw path values.

    let waitCallbackRegistered = $state(false)
    let waitUnsubscribe: (() => void) | null = null
    let waitHiddenDisplay: string | null = null
    let waitEnterReleased = $state(false)
    let waitLayoutParent: HTMLElement | null = null
    let waitLayoutParentWidth = ''
    let waitLayoutParentHeight = ''
    let waitLayoutViewportScrollX = 0
    let waitLayoutViewportScrollY = 0
    const presenceLayoutHoldAttribute = 'data-presence-layout-hold'
    const presenceLayoutReleaseEvent = 'svelte-motion:presence-layout-release'
    const waitEnterBlockedBeforeMount = $derived(
        context?.mode === 'wait' && !waitEnterReleased && context.isEnterBlocked(presenceKey)
    )
    // The holds this string carries are RETAINED verbatim through the plan-002
    // collapse — neither is an animated-key concern:
    //   1. the wait-mode `display:none` holds,
    //   2. the `pathLength` mounting `visibility:hidden` hold, which covers the
    //      first frames before the enter animation writes the path. Not for a
    //      component that started featureless (`startedFeatureless`): it never
    //      leaves `mounting` without a node, and a late node has nothing to
    //      flash because the element already shows `initial`. Upstream has no
    //      hold at all (plan 016, Design 1).
    // (A third hold, drag's `liveGestureTransform` splice, is gone with the
    // single-writer swap — the VisualElement composes the live drag transform.)
    // Upstream `use-visual-element.ts` projection option
    // (`alwaysMeasureLayout: Boolean(drag) || isRefObject(dragConstraints)`).
    const upstreamAlwaysMeasureLayout = $derived(
        hasDragFeatures
            ? Boolean(dragProp) ||
                  (!!dragConstraintsProp &&
                      typeof dragConstraintsProp === 'object' &&
                      'current' in dragConstraintsProp)
            : undefined
    )
    // Upstream's default drag styles (framer-motion `render/html/use-props.ts:58-73`
    // @ v14.5.0). Upstream assigns them AFTER copying the user's `style`, so they
    // win over it (and, being inline, over class CSS too). Appended to match.
    const upstreamDragDefaultStyle = $derived(
        dragProp && dragListenerProp !== false
            ? `user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:${dragProp === true ? 'none' : `pan-${dragProp === 'x' ? 'y' : 'x'}`}`
            : ''
    )
    // Upstream's PinchGesture sets `touch-action` imperatively on mount/update
    // (`gestures/pinch.ts` @ v14.12.0). Svelte owns the style attribute, so it
    // is declarative here, appended after drag's default so it wins, as
    // upstream's update() does.
    const pinchTouchActionStyle = $derived(
        hasPinchFeatures && pinchProp ? `touch-action:${resolvePinchTouchAction(styleProp)}` : ''
    )
    const inlineStyleBaseWithHolds = $derived(
        `${initialKeyframes && 'pathLength' in initialKeyframes && isLoaded === 'mounting' && !startedFeatureless ? `${serializedStyleProp};visibility:hidden` : serializedStyleProp}${upstreamDragDefaultStyle ? `;${upstreamDragDefaultStyle}` : ''}${pinchTouchActionStyle ? `;${pinchTouchActionStyle}` : ''}${waitEnterBlockedBeforeMount || waitHiddenDisplay !== null ? ';display:none' : ''}`
    )

    /**
     * The declarative style slot for keys the animationState owns.
     *
     * Upstream's renderer builds its style attribute FROM `latestValues`
     * (`framer-motion/src/render/html/use-props.ts:21-32`), which is what keeps
     * React's declarative write and the VisualElement's per-frame imperative
     * write in agreement. This is the Svelte equivalent: whenever Svelte
     * rewrites the `style` attribute (a hold flips, the style prop changes, a
     * gesture transform splices in) it re-reads the CURRENT `latestValues`, so a
     * rewrite can never clobber the animated state back to a stale target.
     *
     * Deliberately a PLAIN FUNCTION, not a `$derived`: `latestValues` is a plain
     * mutable object, so reading it registers no Svelte dependency. A `$derived`
     * whose only deps are non-reactive would compute once and freeze at the
     * seeded `initial` forever, and every later style-attribute rewrite would
     * clobber the animated state back to that stale target. Called from inside
     * `renderedInlineStyle` instead, so it re-samples on each rewrite.
     */
    const readAnimationStateStyleSlot = (): Record<string, unknown> | undefined => {
        if (!visualElement) return undefined
        const values: Record<string, unknown> = { ...visualElement.latestValues }
        // Prefer each MotionValue's own current value over `latestValues`.
        //
        // `latestValues` is kept in sync by `bindToMotionValue`'s
        // `on("change")` subscription — but that subscription is NEVER INSTALLED
        // for accelerated channels: `bindToMotionValue` builds a NativeAnimation
        // and returns early for them (`VisualElement.mjs:262-281`). So after a
        // WAAPI-accelerated animation is interrupted, `MotionValue.stop()` writes
        // the sampled freeze value onto the MotionValue while `latestValues`
        // still holds the from-state. Two paths do that write: opacity-style
        // accelerated values go through `NativeAnimation.stop()`, which commits
        // the sampled value before cancelling (`animation/NativeAnimation.ts`
        // @ v15.0.0), and grouped independent transforms (Motion 14.2+) go through
        // motion-dom's `TransformAnimation`, whose `stop()` syncs the MotionValue
        // and, from 14.3.1, commits the inline transform synchronously when the
        // group's last animation is released
        // (`animation/waapi/transforms/TransformAnimation.ts`). Reading the MotionValues here keeps the
        // declarative rewrite consistent with the real store, so a benign
        // reactive change cannot snap a frozen channel back (measured: an
        // interrupted controls start froze translateX at 15.936px, then an
        // unrelated style poke rewrote it to 0).
        //
        // A no-op for non-accelerated keys, whose MotionValue and `latestValues`
        // agree by construction.
        //
        // An SVG element other than `<svg>` itself splits its values between
        // the two channels the way Motion 15 writes them (`getSVGValueRender`,
        // `motion-dom/src/effects/svg/index.ts` @ v15.0.0): `path*` dashes,
        // `attr*`, `d` and keys with no CSS property are ATTRIBUTES; everything
        // with a CSS property (`cx`, `r`, `fill`, `stroke-width`, …) is an inline
        // STYLE. Svelte writes this slot with `style.cssText`, which replaces the
        // whole inline style, so every style-routed key must ride along or a
        // rewrite erases what the node wrote (a node only re-writes a key when its
        // value changes, so a settled value would stay erased). Attribute-routed
        // keys stay out: an inline style for one would beat the attribute the
        // node writes. `isSVGStyleKey` asks the mounted element; without one
        // only the keys that are styles whatever the element count.
        const splitsSVGChannels = !!svgAttrSplit && String(tag).toLowerCase() !== 'svg'
        visualElement.values.forEach((value, key) => {
            // Bound SVG values that only reached the slot with Motion 15 are read
            // untracked: this library's MotionValues are Svelte-reactive, and a
            // tracked read would rewrite the style attribute on every frame, a
            // second writer racing the node. The node writes them; the slot only
            // has to carry the current value through a rewrite.
            values[key] =
                splitsSVGChannels &&
                !transformProps.has(key) &&
                !key.startsWith('origin') &&
                !SVG_CSS_STYLE_PROPERTIES.has(key)
                    ? untrack((): unknown => value.get())
                    : value.get()
        })
        if (splitsSVGChannels) {
            const mounted = visualElement.current as SVGElement | null | undefined
            for (const key of Object.keys(values)) {
                if (!isSVGStyleKey(key, mounted)) delete values[key]
                // The slot serialises these itself, so it adds the unit the
                // node's own writer adds (`styleValue` @ v15.0.3, #4159).
                else values[key] = svgLengthStyleValue(key, values[key])
            }
            return isNotEmpty(values) ? values : undefined
        }
        // No first-paint fallback to the `animate` target: `latestValues` is seeded
        // by `makeLatestValues` (from `initial`, or from `animate` only when the
        // initial animation is blocked), exactly like upstream. Pinning the
        // `animate` resting values here made a server-rendered element start at
        // its final state on hydration, so it never animated.
        return isNotEmpty(values) ? values : undefined
    }

    // An SVG element's style before it has a node, written the way Motion 15
    // writes it (`buildVisualProps(getSVGRender, …)`, see
    // `buildSVGFirstRenderProps`). HTML keeps `mergeInlineStyles`.
    const nodelessSVGFirstRender = $derived(
        !visualElement && isSVGTag(String(tag))
            ? buildSVGFirstRenderProps(nodelessLatestValues(), String(tag), {
                  style: inlineStyleBaseWithHolds,
                  transformTemplate: transformTemplateProp
              })
            : undefined
    )

    const renderedInlineStyle = $derived.by(() =>
        // One path now. The controls-specific slot machinery this used to carry
        // (settle targets, first-command holds, `animationControlsHasReceivedCommand`)
        // is gone with Step 7: controls drive the SAME VisualElement, so
        // `latestValues` is the single source of truth for every animated key
        // regardless of which writer set it. SSR has no VisualElement, so it seeds
        // the first paint with the SAME function and arguments the client
        // VisualElement is created with (`makeLatestValues`): from `initial`, or
        // from `animate` only when the initial animation is blocked
        // (`initial={false}` / presence). Upstream `use-visual-state.ts`.
        visualElement
            ? mergeInlineStyles(
                  inlineStyleBaseWithHolds,
                  undefined,
                  readAnimationStateStyleSlot(),
                  transformTemplateProp
              )
            : nodelessSVGFirstRender
              ? nodelessSVGFirstRender.style
              : mergeInlineStyles(
                    inlineStyleBaseWithHolds,
                    nodelessLatestValues(),
                    undefined,
                    transformTemplateProp
                )
    )

    // SVG tag names are case-sensitive: our components pass `tag` all-lowercase, but
    // `fedisplacementmap` in the SVG namespace is an inert generic SVGElement, not an
    // SVGFEDisplacementMapElement. Canonicalize before rendering.
    const renderTag = $derived(isSVGTag(String(tag)) ? resolveSVGTagName(String(tag)) : tag)

    const spreadAttrs = $derived<Record<string, unknown>>(
        svgAttrSplit ? svgAttrSplit.staticAttrs : forwardedRest
    )

    // Upstream runs every prop through `MotionConfig`'s `isValidProp`, motion
    // props included (`filter-props.ts:6-10,41-51`), so a validator that
    // returns `true` for one renders it as an attribute. Motion props are
    // destructured out of `rest` here, so they are offered separately. Read
    // only when a validator is set.
    const forwardedMotionProps = $derived<Record<string, unknown> | undefined>(
        isValidProp
            ? filterMotionProps(
                  {
                      variants: variantsProp,
                      inherit: inheritProp,
                      custom: customProp,
                      initial: initialProp,
                      animate: animateProp,
                      exit: exitProp,
                      transition: transitionProp,
                      transformTemplate: transformTemplateProp,
                      whileTap: whileTapProp,
                      whileHover: whileHoverProp,
                      whileFocus: whileFocusProp,
                      whileInView: whileInViewProp,
                      viewport: viewportProp,
                      whileDrag: whileDragProp,
                      pinch: pinchProp,
                      whilePinch: whilePinchProp,
                      tap: tapProp,
                      globalTapTarget: globalTapTargetProp,
                      propagate: propagateProp,
                      drag: dragProp,
                      dragConstraints: dragConstraintsProp,
                      dragElastic: dragElasticProp,
                      dragMomentum: dragMomentumProp,
                      dragTransition: dragTransitionProp,
                      dragDirectionLock: dragDirectionLockProp,
                      dragPropagation: dragPropagationProp,
                      dragSnapToOrigin: dragSnapToOriginProp,
                      dragListener: dragListenerProp,
                      dragControls: dragControlsProp,
                      layout: layoutProp,
                      layoutId: layoutIdProp,
                      layoutScroll: layoutScrollProp,
                      layoutRoot: layoutRootProp,
                      layoutAnchor: layoutAnchorProp,
                      layoutDependency: layoutDependencyProp
                  },
                  isValidProp
              )
            : undefined
    )

    // Derived attributes to keep both branches in sync (focusability, data flags, style, class)
    const derivedAttrs = $derived<Record<string, unknown>>({
        ...forwardedMotionProps,
        ...spreadAttrs,
        // Upstream `render/dom/utils/filter-props.ts:32-39` @ v14.14.0: `fx` marks
        // the element for an `<FX>` canvas layer. A truthy value renders an empty
        // attribute; anything else renders none.
        ...('fx' in spreadAttrs ? { fx: spreadAttrs.fx ? '' : undefined } : {}),
        // Upstream `render/html/use-props.ts:76-81`: `tabIndex = 0` from props
        // alone when none is set and `onTap`, `onTapStart` or `whileTap` is
        // truthy. Raw prop truthiness (an unresolved `whileTap` label counts),
        // no feature gate (a featureless `m` and the server markup get it too)
        // and no tag check (buttons and links get it too). `onTapCancel` is not
        // in the list; on the client with gestures loaded, motion-dom's
        // `press()` still sets `tabIndex = 0` on mount for a non-keyboard-
        // accessible element (`gestures/press/index.ts:144-149`), which covers
        // the `onTapCancel`-only case.
        ...((onTapProp || onTapStartProp || whileTapProp) &&
        ((rest as Record<string, unknown>)?.tabindex ??
            (rest as Record<string, unknown>)?.tabIndex ??
            undefined) === undefined
            ? { tabindex: 0 }
            : {}),
        ...(upstreamDragDefaultStyle && (rest as Record<string, unknown>)?.draggable === undefined
            ? { draggable: 'false' }
            : {}),
        ...(isPlaywright
            ? {
                  'data-playwright': isPlaywright,
                  'data-is-loaded': isLoaded,
                  'data-path': dataPath
              }
            : {}),
        ...(renderedOptimizedAppearScript
            ? { [optimizedAppearDataAttribute]: optimizedAppearId }
            : {}),
        ...(layoutProp
            ? { 'data-layout': String(layoutProp), 'data-svelte-motion-layout': '' }
            : {}),
        ...(scopedLayoutId ? { 'data-layout-id': scopedLayoutId } : {}),
        ...(waitEnterBlockedBeforeMount || waitHiddenDisplay !== null
            ? { 'data-presence-wait-hidden': 'true' }
            : {}),
        // The SVG attributes Motion 15 renders from the latest values (`cx`,
        // `pathLength` + `stroke-dasharray`, `attrX` → `x`, …), over the
        // static ones as upstream's `{ ...filteredProps, ...visualProps }`.
        ...svgFirstRenderAttrs,
        style: renderedInlineStyle,
        // `class` is an ordinary prop upstream (`className`), so the validator
        // can keep it off the element. `style` is rendered from the visual
        // state (`{ ...filteredProps, ...visualProps }`) and cannot be.
        class: !isValidProp || shouldForwardProp('class', isValidProp) ? classProp : undefined
    })

    /**
     * Run the declarative enter/animate/variant pass through the VisualElement's
     * animationState.
     *
     * Replaces the former hand-rolled writer: instead of building a payload and
     * driving WAAPI directly, `animateChanges()` diffs `visualElement.props`
     * against its own `prevResolvedValues` and animates the owning MotionValues
     * (`motion-dom/render/utils/animation-state.mjs`). Keyframe arrays,
     * wildcards, `transitionEnd`, protected keys, variant priority and dedup are
     * all handled there, so the JSON bookkeeping this file used to carry is gone.
     */
    const runAnimateChanges = () => {
        const animationState = visualElement?.animationState
        if (!element || !animationState) {
            pwLog('[motion] runAnimateChanges bailing - no element or animationState')
            return
        }
        pwLog('[motion] runAnimateChanges via animationState')
        void animationState.animateChanges()
    }

    // Cleanup wait callback on component unmount to prevent memory leaks
    $effect(() => {
        return () => {
            if (element && waitHiddenDisplay !== null) {
                element.style.display = waitHiddenDisplay
                element.removeAttribute('data-presence-wait-hidden')
                waitHiddenDisplay = null
            }
            releaseWaitLayoutHold()
            waitUnsubscribe?.()
            waitUnsubscribe = null
        }
    })

    const getPresenceLayoutParent = (): HTMLElement | null => {
        let parent = element?.parentElement ?? null
        const layoutParent = element?.parentElement?.closest<HTMLElement>(
            '[data-svelte-motion-layout]'
        )
        if (layoutParent) return layoutParent

        while (parent && getComputedStyle(parent).display === 'contents') {
            parent = parent.parentElement
        }
        return parent
    }

    const holdWaitLayout = () => {
        if (!element || waitLayoutParent) return
        const parent = getPresenceLayoutParent()
        if (!parent) return

        const rect = parent.getBoundingClientRect()
        waitLayoutParent = parent
        waitLayoutParentWidth = parent.style.width
        waitLayoutParentHeight = parent.style.height
        waitLayoutViewportScrollX = typeof window !== 'undefined' ? window.scrollX : 0
        waitLayoutViewportScrollY = typeof window !== 'undefined' ? window.scrollY : 0
        parent.setAttribute(presenceLayoutHoldAttribute, 'true')
        parent.style.width = `${rect.width}px`
        parent.style.height = `${rect.height}px`
    }

    function releaseWaitLayoutHold() {
        if (!waitLayoutParent) return
        const parent = waitLayoutParent
        // Capture the hold parent's rect in the adapter's PAGE space. The
        // release handler diffs this against `measureLayoutRect()`, which
        // measures in page space — a viewport-relative capture on a scrolled
        // page would make the release FLIP carry a phantom delta of exactly
        // -scrollY (#437: the entering wait-mode label "flew in" from a full
        // scroll offset away). `pageRectOf` owns the conversion so window
        // scroll AND `layoutScroll` container offsets stay consistent with
        // the measurement side.
        const parentViewportRect = parent.getBoundingClientRect()
        const previousRect: RectLike = motionDomProjection?.pageRectOf(parent) ?? {
            left: parentViewportRect.left,
            top: parentViewportRect.top,
            width: parentViewportRect.width,
            height: parentViewportRect.height
        }
        parent.removeAttribute(presenceLayoutHoldAttribute)
        if (waitLayoutParentWidth) {
            parent.style.width = waitLayoutParentWidth
        } else {
            parent.style.removeProperty('width')
        }
        if (waitLayoutParentHeight) {
            parent.style.height = waitLayoutParentHeight
        } else {
            parent.style.removeProperty('height')
        }
        const viewportScrolledDuringHold =
            typeof window !== 'undefined' &&
            (window.scrollX !== waitLayoutViewportScrollX ||
                window.scrollY !== waitLayoutViewportScrollY)
        parent.dispatchEvent(
            new CustomEvent(presenceLayoutReleaseEvent, {
                detail: {
                    previousRect,
                    viewportScrolledDuringHold,
                    // Plan 015b A2.1: where the completed exit re-renders.
                    boundary: element?.closest('.animate-presence-container') ?? null,
                    group: layoutGroupContext?.group
                }
            })
        )
        waitLayoutParent = null
        waitLayoutParentWidth = ''
        waitLayoutParentHeight = ''
        waitLayoutViewportScrollX = 0
        waitLayoutViewportScrollY = 0
    }

    const revealWaitHiddenElement = () => {
        waitEnterReleased = true
        if (waitHiddenDisplay !== null && element) {
            if (waitHiddenDisplay) {
                element.style.display = waitHiddenDisplay
            } else {
                element.style.removeProperty('display')
            }
            element.removeAttribute('data-presence-wait-hidden')
            waitHiddenDisplay = null
        }
        releaseWaitLayoutHold()
    }

    // A featureless `m` entering behind a `mode="wait"` exit renders hidden,
    // and `runAnimation()`, which owns the reveal, needs a node. Reveal it when
    // the exit completes instead; there is nothing to animate, so it shows
    // `initial` (upstream: a node-less child just renders, `PresenceChild.tsx:104-113`
    // and `exit.ts:73-83`). When a late node arrives this re-runs, unsubscribes,
    // and `runAnimation()` takes the reveal over.
    $effect(() => {
        if (visualElement || !element || !context || !waitEnterBlockedBeforeMount) return
        return context.onEnterUnblocked(() => revealWaitHiddenElement())
    })

    // There is no post-mount pass that strips transforms under a reducing
    // policy: targets are never filtered. Reduced motion is the node's
    // `shouldReduceMotion`, which motion-dom reads per value (plan 013).

    /**
     * True once the mount/enter effect has run the first `animateChanges()`
     * pass. Until then the props effect must not fire one — the enter path owns
     * the initial ordering (phase transitions + the wait-mode gate).
     */
    let firstAnimatePassDone = false

    /**
     * Run the enter animation, respecting wait mode if inside AnimatePresence.
     * Returns true if animation was deferred (wait mode with blocked enters).
     */
    const runAnimation = (): boolean => {
        firstAnimatePassDone = true
        pwLog('[motion] runAnimation called', {
            hasElement: !!element,
            resolvedAnimate,
            mergedTransition,
            mode: context?.mode
        })

        // The animationState is the writer now, so the gate no longer needs a
        // resolved payload — `animateChanges()` decides for itself whether
        // anything changed. It DOES still need a mounted node.
        if (!element || !visualElement?.animationState) {
            pwLog('[motion] runAnimation bailing - no element or animationState')
            return false
        }

        // For mode='wait', or a child still held by a wait block from before
        // mount (the mode may have changed since; plan 011 Step 3b): check
        // whether enters are blocked and release through the same path.
        if (context && (context.mode === 'wait' || untrack(() => waitEnterBlockedBeforeMount))) {
            // Skip if we already have a wait callback registered
            if (waitCallbackRegistered) {
                pwLog('[motion] runAnimation: wait callback already registered, skipping')
                return true // Still deferred
            }

            const blocked = context.isEnterBlocked?.(presenceKey)
            pwLog('[motion] runAnimation: wait mode', { blocked })

            if (blocked) {
                pwLog('[motion] runAnimation: enters blocked, deferring')

                waitEnterReleased = false
                if (waitHiddenDisplay === null) {
                    waitHiddenDisplay =
                        element.style.display === 'none' ? '' : element.style.display
                    element.style.display = 'none'
                    element.setAttribute('data-presence-wait-hidden', 'true')
                    holdWaitLayout()
                }

                waitCallbackRegistered = true

                // Register callback to run animation when unblocked
                waitUnsubscribe = context.onEnterUnblocked(() => {
                    pwLog('[motion] runAnimation: enters unblocked, running')
                    waitUnsubscribe?.()
                    waitUnsubscribe = null
                    waitCallbackRegistered = false

                    // Reveal synchronously after the exiting placeholder has
                    // been removed. The parent is fixed-size until the next
                    // frame, so it measures the final entrant instead of an
                    // overlap between exiting and entering content.
                    revealWaitHiddenElement()

                    // No duration-0 initial snap needed any more: the deferred
                    // pass has not animated yet, so `latestValues` still holds the
                    // seeded `initial` and the VE has already rendered it — the
                    // element is at its from-state by construction.

                    // Use RAF to ensure DOM is settled, then run animation
                    requestAnimationFrame(() => {
                        runAnimateChanges()
                        // Now it's safe to mark as ready
                        requestAnimationFrame(() => {
                            // CLAUDE.md "AnimatePresence wait mode": the enter has
                            // to be marked handled BEFORE flipping `isLoaded`, or
                            // the ready-state effects re-run enter and the deferred
                            // animation ends in a visible pop. The JSON flags that
                            // did the marking are gone — dedup lives in
                            // `animateChanges` (`prevResolvedValues`), so a second
                            // pass is inherently a no-op — but the ORDER still
                            // matters for the reveal, so it is preserved.
                            pwLog('[motion] wait-unblocked: marking enter handled')
                            isLoaded = 'ready'
                        })
                    })
                })
                return true // Animation was deferred
            }

            if (waitHiddenDisplay !== null || waitEnterBlockedBeforeMount) {
                pwLog('[motion] runAnimation: wait mode no longer blocked, revealing')
                revealWaitHiddenElement()
            }
        }

        // Not blocked - run animation immediately
        pwLog('[motion] runAnimation: not blocked, executing')
        runAnimateChanges()
        return false
    }

    // The JSON dedup state (`lastRanVariantKey`, `lastRanResolvedJson`,
    // `mountedWithInitialFalse`, `initialAnimationTriggered`,
    // `objectAnimateRanOnMount`, `lastAnimatePropJson`) is deleted: dedup is
    // `animateChanges`'s job via `prevResolvedValues` (plan 002 Step 3).
    let motionDomProjectionUpdatePending = false
    // `currentAnimateKey` is gone: it existed only for the JSON variant-dedup
    // bookkeeping, which `animateChanges` now owns.

    $effect(() => {
        if (!motionDomProjection) return
        const adapter = motionDomProjection
        // `layoutAnchor` and `layoutDependency` follow every update, as
        // upstream `MeasureLayout`'s `layoutOptions` (MeasureLayout.tsx:43-52
        // @ v14.7.1). `layoutRoot` is creation-time only: the mount effect
        // below passes it, never this one.
        adapter.updateOptions({
            layout: layoutProp,
            layoutId: scopedLayoutId,
            layoutScroll: layoutScrollProp,
            layoutAnchor: layoutAnchorProp,
            layoutDependency: layoutDependencyProp,
            // Plan 015b (R7): part D never seeds a gated node.
            measurementGated: layoutMeasurementGated,
            transition: layoutTransition as never,
            style: styleProp,
            alwaysMeasureLayout: upstreamAlwaysMeasureLayout
        })
    })

    // MOUNT effect — must track ONLY `element`.
    //
    // The `updateOptions` call is deliberately `untrack`ed. Read reactively it
    // makes `styleProp`/`transition`/`layout*` dependencies of the MOUNT effect,
    // so any of them changing tears the adapter down and mounts it again — and
    // `VisualElement.mount()` REWINDS every value to `initialValues` on a
    // remount (`VisualElement.mjs:180-191`, the Suspense-replay branch). A
    // reactive style change would therefore jump the element back to `initial`
    // mid-flight: measured on the controls page, an interrupted start frozen at
    // translateX(16.032px) snapped to 0 in one frame when an unrelated outline
    // colour changed, with the stack naming
    // `HTMLVisualElement.mount` <- `MotionDomProjectionAdapter.mount` <- this
    // effect. The effect above owns reactive option updates.
    $effect(() => {
        if (!motionDomProjection) return
        const adapter = motionDomProjection
        if (!element) return
        const mountTarget = element
        untrack(() => {
            adapter.updateOptions({
                layout: layoutProp,
                layoutId: scopedLayoutId,
                layoutScroll: layoutScrollProp,
                // Creation-time only, as upstream passes it when it creates
                // the projection node (use-visual-element.ts:229-248 @
                // v14.7.1) and leaves it out of `layoutOptions`
                // (MeasureLayout.tsx:43-52): changing it after mount has no
                // effect.
                layoutRoot: layoutRootProp,
                layoutAnchor: layoutAnchorProp,
                layoutDependency: layoutDependencyProp,
                measurementGated: layoutMeasurementGated,
                transition: layoutTransition as never,
                style: styleProp,
                alwaysMeasureLayout: upstreamAlwaysMeasureLayout
            })
        })
        // A node that mounts with the `layoutId` of a lead still on screen
        // takes it over in `didMount()` below, with one update pass (#1411
        // amendment A1, the pass upstream gets from the mounting commit).
        // Only where layout measurement exists at all.
        //
        // `untrack`ed as a whole: Motion 15 binds each value by READING it
        // (`MotionNode.set` → `value.get()`, motion-dom
        // `src/node/MotionNode.ts:228` @ v15.0.0, added in 89ef737f0),
        // and `VisualElement.mount()` binds every value. A `useMotionValue`
        // backs `current` with `$state`, so a tracked mount subscribed this
        // effect to every bound value (Motion 14's `bindToMotionValue` only
        // subscribed with `value.on`). Each drag frame then remounted the
        // element: `projection.unmount()` cleared the drag controls'
        // "didUpdate" listener, so a Reorder swap's layout shift was never
        // taken off the drag offset and the item ran to the end of the list.
        untrack(() =>
            adapter.mount(mountTarget, {
                takeOverLiveLead: hasLayoutFeatures
            })
        )
        // `MeasureLayout` mounts with the element (see
        // `createMeasureLayoutMountTracker`): run its `componentDidMount`
        // here, with the DOM as first rendered, and record the layout
        // dependencies it was rendered with.
        untrack(() => {
            if (!measureLayoutMounted) return
            const deps = trackLayoutProjectionDependencies()
            layoutMountTracker.markMounted(mountTarget, deps)
            layoutIdMountTracker.markMounted(mountTarget, deps)
            adapter.didMount()
        })
        return () => {
            adapter.unmount()
        }
    })

    // Mount the single VisualElement (#449) and instantiate its features.
    //
    // Declared AFTER the projection effect on purpose: `VisualElement.mount()`
    // also mounts the projection node, and the node must already carry its
    // `setOptions({ layout, layoutId, … })` when that happens — mounting the
    // VisualElement first registers an option-less projection node and changes
    // layout/FLIP behaviour. So the adapter does the actual `mount()` (with
    // options applied and the layout seeded) and this effect only covers the
    // no-adapter fallback, the feature instantiation, and teardown.
    $effect(() => {
        if (!visualElement || !element) return
        const node = visualElement
        const mounted = element
        // `untrack`ed: Motion 15's `mount()` reads every bound value (see the
        // MOUNT effect above), which must not subscribe this effect.
        if (node.current !== mounted) untrack(() => node.mount(mounted))
        // motion-dom never calls this itself — the consumer does, after mount
        // (upstream use-visual-element.ts:147). It instantiates the enabled
        // features, giving the node its `animationState`.
        node.updateFeatures()
        // Upstream use-visual-element.ts:148 — flush `latestValues` to the DOM so
        // the seeded starting state is actually applied before anything animates.
        // Safe now that `animationState` drives `latestValues`.
        node.scheduleRenderMicrotask()
        // Re-entry handoff (see `reentryHandoff`): exit keys outside the
        // `animate` target animate back to their pre-exit values. One-shot and
        // untracked, so a later transition change never re-runs this effect.
        if (reentryRestore) {
            const restore = reentryRestore
            reentryRestore = undefined
            untrack(() =>
                animateTarget(node, restore as TargetAndTransition, {
                    transitionOverride: mergedTransition as Transition | undefined
                })
            )
        }
        // The FIRST `animateChanges()` is fired by the mount/enter effect below,
        // which owns the `isLoaded` phase transitions and the wait-mode gate
        // (upstream does the equivalent in a later effect,
        // use-visual-element.ts:163-176).

        // `animateChanges` no longer runs our own lifecycle callbacks, so bridge
        // the VisualElement's events instead. The controls path still fires its
        // own callbacks directly (it is not animationState-driven until Step 7),
        // hence the guard.
        const offStart = node.on('AnimationStart', (definition) => {
            onAnimationStartProp?.(definition as DOMKeyframesDefinition | undefined)
        })
        const offComplete = node.on('AnimationComplete', (definition) => {
            // Flush one render on settle. An INTERRUPTED animation (a variant
            // retargeted mid-flight) can land its final value without a
            // subsequent render, leaving the element frozen at the frame the
            // interrupt happened on while `latestValues` reads correct — measured
            // on e2e/variants/stagger-interrupt. Scheduling here is idempotent:
            // motion-dom coalesces onto the frameloop's render step.
            node.scheduleRender()
            onAnimationCompleteProp?.(definition as DOMKeyframesDefinition | undefined)
        })
        return () => {
            offStart()
            offComplete()
            if (node.current === mounted) node.unmount()
            visualElementStore.delete(mounted)
        }
    })

    // `VisualElement.mount()` latches `shouldSkipAnimations` from the PRIVATE
    // constructor option (`this.shouldSkipAnimations = this.skipAnimationsConfig ?? false`),
    // so a `<MotionConfig skipAnimations>` toggled after mount would never
    // reach an already-mounted node. Unlike React, this library's config is
    // reactive (MotionConfig exposes property getters), so re-assert the
    // public field here. Declared AFTER the mount effect on purpose: `mount()`
    // must have latched before this overwrites it, and depending on `element`
    // means a remount re-applies the current value.
    $effect(() => {
        if (!visualElement || !element) return
        visualElement.shouldSkipAnimations = skipAnimations
    })

    // `VisualElement.mount()` latches `shouldReduceMotion` from the
    // `reducedMotionConfig` given at creation (VisualElement.ts:498-507 @
    // v14.14.0). This library's MotionConfig and the OS preference are
    // reactive, so re-assert the resolved policy, as for skipAnimations
    // above. motion-dom then makes positional values (transforms, width,
    // height, top/left/right/bottom) and layout animations instant, and
    // leaves the rest animating.
    $effect(() => {
        if (!visualElement || !element) return
        visualElement.shouldReduceMotion = reducedMotion
    })

    // Keep the node's props in sync, then let the animationState diff them.
    // `untrack` on the write so only the props read inside
    // `buildMotionNodeProps` are tracked.
    //
    // This replaces the former JSON-dedup re-run effects wholesale: upstream
    // dedups inside `animateChanges` against `prevResolvedValues` (plus
    // `protectedKeys` for priority), so re-running on every prop change is
    // correct and idempotent — no `lastAnimatePropJson` / `lastRanVariantKey`
    // bookkeeping required.
    $effect(() => {
        if (!visualElement) return
        const node = visualElement
        const next = buildMotionNodeProps()
        // Build outside `untrack` so a PresenceChild isPresent flip reruns this
        // effect. The object must be fresh on every pass: ExitAnimationFeature
        // compares it with `prevPresenceContext` to detect exit and re-entry.
        const nextPresenceContext = buildPresenceContext()
        untrack(() => {
            const activeDragCommit = isDragActive()
            if (activeDragCommit) {
                // React's MeasureLayout commit calls projection.didUpdate(),
                // which synchronously flushes Motion's update lane. An active
                // PanSession therefore samples its retained pointer at the
                // render-commit timestamp (including config/closure changes).
                motionDomProjection?.projection.willUpdate()
            }
            node.update(next, nextPresenceContext)
            // Upstream runs feature updates after every VisualElement update.
            // Without this, a motion.* child held by PresenceChild receives the
            // new context but ExitAnimationFeature never observes the flip, so
            // its exit never runs and safeToRemove is never called.
            node.updateFeatures()
            // `update()` can change what the node renders WITHOUT scheduling a
            // render of its own: `addValue()` writes `latestValues[key]` directly
            // when a MotionValue instance is replaced (VisualElement.mjs:437-447),
            // and dropping `transformTemplate` changes how `latestValues` composes.
            // Both leave the DOM showing the previous frame — measured on
            // `transform-template` "removes transformTemplate if prop is removed"
            // (latestValues.x = 20 while the element still read translateX(10px)).
            // `scheduleRenderMicrotask` (not `scheduleRender`) because this is a
            // per-commit flush, exactly as upstream does after every React commit
            // (use-visual-element.ts:148); the frameloop variant can sit unflushed
            // when nothing else is animating, which left `renderState` stale.
            node.scheduleRenderMicrotask()
            if (activeDragCommit) motionDomProjection?.projection.root?.didUpdate()
            // Only once the mount/enter effect has run the first pass — it owns
            // the enter ordering and the wait-mode gate.
            //
            // And never while imperative controls are attached: the subscriber is
            // the writer then, and `props.animate` is `undefined`, so a pass would
            // see every key the previous declarative target animated as REMOVED
            // and animate it back to its base target — snapping the element to
            // `initial` on a declarative -> controls swap. Upstream never hits
            // this because it hands `animateChanges` the controls object itself,
            // which it early-skips; our props shape cannot do that without
            // tripping `isControllingVariants` (measured: 10 controls specs
            // regressed), so the guard lives here instead.
            if (firstAnimatePassDone && !animateControls) runAnimation()
        })
    })

    let explicitLayoutSnapshot: RectLike | null = null
    // Upstream renders `MeasureLayout` while `drag`, `layout` or `layoutId`
    // enables it (framer-motion motion/index.tsx:205-219, feature props in
    // motion/features/definitions.ts:17,23). It mounts with the element —
    // there is no `isLoaded` gate upstream, so a commit during the enter
    // frames is already an update — and turning every enabling prop off
    // unmounts it, so turning one back on mounts it again. Mount runs
    // `componentDidMount` (MeasureLayout.tsx:39-65: `root.didUpdate()` once a
    // snapshot exists, never `willUpdate()`); every later commit runs
    // `getSnapshotBeforeUpdate` → `willUpdate()` (68-98). A mount-time
    // willUpdate demotes Motion 14.2's compositor transforms and snapshots the
    // entry animation's first frame as if it were a layout change.
    const measureLayoutMounted = $derived(
        (hasLayoutFeatures && !!(layoutProp || scopedLayoutId)) || (hasDragFeatures && !!dragProp)
    )
    /**
     * Track one pre-update effect's view of `MeasureLayout`'s lifecycle.
     *
     * Each effect owns its tracker, so the two pre-update effects never
     * consume each other's mount pass.
     *
     * `MeasureLayout` mounts with the element. Here that is the adapter mount
     * effect (`markMounted`), which runs in the flush that creates or
     * hydrates the element, with the DOM still as first rendered. A pre-update
     * effect only sees the new element on its next run, in a LATER flush,
     * and that flush may also carry a layout change: a parent `onMount` /
     * `$effect` that resizes the element on first run (hydrated or client
     * mounted). Upstream that change is a new commit after
     * `componentDidMount`, so `getSnapshotBeforeUpdate` → `willUpdate()`
     * animates it (framer-motion `MeasureLayout.tsx` @ v14.2.0, 39-65 then
     * 68-98). So that first run is an update exactly when the layout
     * dependencies changed since the mount; otherwise it is still the mount
     * and must not `willUpdate()` (a mount-time `willUpdate()` demotes Motion
     * 14.2's compositor transforms, plan 005).
     *
     * Turning the enabling props back on with the same element never passes
     * through the adapter mount, so that run is the mount (off → on).
     *
     * @returns `markMounted(element, deps)` for the adapter mount effect, and
     *     `classify(current, deps)` for the pre-update effect, which returns
     *     `'mount'` on the run where `MeasureLayout` mounts (off → on),
     *     `'mounted'` on the first run after an adapter mount with no layout
     *     change since (nothing to do), and `'update'` otherwise.
     */
    const createMeasureLayoutMountTracker = () => {
        let seenOn: HTMLElement | null = null
        let adapterMount: { element: HTMLElement; deps: unknown[] } | null = null
        return {
            markMounted(mounted: HTMLElement, deps: unknown[]) {
                adapterMount = { element: mounted, deps }
            },
            classify(current: HTMLElement | null, deps: unknown[]): 'mount' | 'mounted' | 'update' {
                if (current === seenOn) return 'update'
                seenOn = current
                if (current === null) return 'update'
                const atMount = adapterMount?.element === current ? adapterMount : null
                adapterMount = null
                if (!atMount) return 'mount'
                const changed =
                    atMount.deps.length !== deps.length ||
                    deps.some((dep, i) => !Object.is(dep, atMount.deps[i]))
                return changed ? 'update' : 'mounted'
            }
        }
    }
    const layoutMountTracker = createMeasureLayoutMountTracker()
    let lastRect: RectLike | null = null
    let observerRestartRect: RectLike | null = null
    // Plan 015b A1.1: this element's mount was reported to part D (once).
    let followAddReported = false
    let observerRestartElement: HTMLElement | null = null
    // The scroll basis each cached rect was read in (plan 015a): a scroll
    // container that isn't `layoutScroll`, or the window under a fixed
    // element, can move the element's page box with no read here, so the
    // cache is rebased (`rebaseRect`) before it is compared with a fresh
    // read. Every write goes through `setLastRect`.
    let lastRectBasis: ScrollBasis | undefined
    let observerRestartBasis: ScrollBasis | undefined
    /** The basis of the adapter's latest read, taken right after that read. */
    const readRectBasis = () => motionDomProjection?.lastReadScrollBasis
    /**
     * Cache `rect` with the basis of the read that produced it.
     *
     * @param rect The rect just read, or `null` to clear the cache.
     * @param basis Its scroll basis (defaults to the adapter's latest read).
     */
    const setLastRect = (rect: RectLike | null, basis = rect ? readRectBasis() : undefined) => {
        lastRect = rect
        lastRectBasis = basis
    }
    /** The cached rect, moved by any scroll since it was read. */
    const rebasedLastRect = () =>
        motionDomProjection?.rebaseRect(lastRect, lastRectBasis) ?? lastRect
    // Coordinates the two delivery paths so one layout change produces exactly
    // one FLIP commit (upstream guarantees one measure/animate pass per commit:
    // MeasureLayout.tsx getSnapshotBeforeUpdate→componentDidUpdate + the
    // create-projection-node animationId repeat guard). A change to the
    // element's OWN `class` is seen by BOTH the reactive path (`classProp` is a
    // tracked layout dependency) and the DOM self-attribute observer (its
    // `attributeFilter` includes `class`). The observer commits first on its
    // microtask; `commitObservedLayout` bumps this serial whenever it commits a
    // changed rect, and `runReactiveCommit` (running later, on motion-dom's microtask)
    // uses the advance to detect that its own snapshot's change was already
    // committed — so it skips the duplicate re-commit that would otherwise
    // restart the FLIP from origin and double-fire `onProjectionUpdate`.
    let observerCommitSerial = 0
    // Upstream `MeasureLayout.getSnapshotBeforeUpdate` snapshots only when
    // `drag || layoutDependency changed || layoutDependency === undefined ||
    // own presence flipped`; otherwise the node is never marked layout-dirty
    // and `updateLayout()` skips it (create-projection-node.ts). So while the
    // gate is closed, NOTHING re-measures this element — not a render, and not
    // a DOM change the observer path would otherwise catch (a sibling reorder
    // that re-slots it, a resize, a sibling's presence toggle). #470.
    const layoutMeasurementGated = $derived(
        isLayoutMeasurementGated(layoutDependencyProp, dragProp)
    )
    // Reactive deps the measure effects read to decide when to re-snapshot and
    // FLIP. When gated, track *only* `layoutDependency` so frequent renders that
    // touch class/style/etc. no longer force a re-measure. The fallback list
    // stays a thunk so those props are tracked only when gating is off. See
    // `selectLayoutDependencies` for the contract.
    //
    // Drag escape hatch: upstream `MeasureLayout` forces a snapshot whenever the
    // `drag` prop is set, regardless of `layoutDependency` (MeasureLayout.tsx:92).
    // `isLayoutMeasurementGated` folds that in, so a draggable `layout` element
    // keeps measuring like an ungated one.
    //
    // Own-presence escape hatch: upstream also snapshots when THIS element's
    // `isPresent` flips (MeasureLayout.tsx `prevProps.isPresent !== isPresent`)
    // — exit start and re-entry — regardless of the dependency. Read the
    // PresenceChild flag here so that flip re-runs the measure effects (and,
    // via the pending reactive commit, opens the observer gate for exactly
    // that update). A sibling's presence change is NOT this element's flip.
    const trackLayoutProjectionDependencies = () => {
        void presenceChildContext?.isPresent
        return selectLayoutDependencies(
            layoutMeasurementGated ? layoutDependencyProp : undefined,
            () => [classProp, styleProp, scopedLayoutId, mergedTransition]
        )
    }

    // Plan 015c: the structural-change probe for an owned `layout` element,
    // so R2 below can tell when an earlier block in this flush has already
    // changed the DOM around it. Installed only with an owned presence
    // context: that is the only case R2 consults it.
    $effect(() => {
        const target = element
        if (!target || !layoutProp || !presenceChildContext) return
        return untrack(() => installStructuralProbe(target))
    })

    // This element's own presence as R2 last saw it (plan 015c).
    let snapshotSeenPresence: boolean | undefined

    // R2: the pre-update snapshot.
    $effect.pre(() => {
        const mountedOn = element && measureLayoutMounted ? element : null
        // Track common layout-affecting props so Svelte-owned updates can
        // snapshot before the DOM patch, matching upstream MeasureLayout.
        const deps = trackLayoutProjectionDependencies()
        const previousPresence = snapshotSeenPresence
        snapshotSeenPresence = presenceChildContext?.isPresent

        // Mount pass: not an update (MeasureLayout.tsx componentDidMount).
        // This effect owns the mount's root update for both trackers (the
        // adapter mount effect runs it for a new element).
        const pass = layoutMountTracker.classify(mountedOn, deps)
        if (pass !== 'update') {
            explicitLayoutSnapshot = null
            if (pass === 'mount') motionDomProjection?.didMount()
            return
        }

        if (!(mountedOn && layoutProp)) {
            explicitLayoutSnapshot = null
            return
        }

        // Upstream snapshots in `getSnapshotBeforeUpdate`, before React
        // commits anything (`MeasureLayout.tsx:149-204` @ v14.7.1). This
        // effect runs after earlier blocks in the same flush have patched the
        // DOM: a keyed `{#each}` inserting a toast, or removing rows beside
        // the list, has already moved this element, so a live read is a row
        // off and its exit's layout animation starts ~70px away. On this
        // element's own presence flip, with a childList change pending in
        // this flush and a current cache, seed the snapshot (and its group's)
        // from the rebased cache instead (plan 015c). Otherwise read live:
        // a style or class change earlier in the flush still reads live.
        const ownPresenceFlipped =
            previousPresence !== undefined && previousPresence !== snapshotSeenPresence
        const cached =
            ownPresenceFlipped &&
            hasPendingStructuralChange(mountedOn) &&
            motionDomProjection?.ownCacheIsCurrent()
                ? motionDomProjection.seedOwnSnapshotFromCache()
                : null
        if (cached) {
            explicitLayoutSnapshot = cached
        } else {
            // 'snapshot' phase: the pre-patch side of the update boundary.
            explicitLayoutSnapshot = measureLayoutRect('snapshot')
            motionDomProjection?.willUpdate()
        }
        motionDomProjectionUpdatePending = true
    })

    // Reactive (Svelte-owned) layout commits race the DOM patch: this
    // post-effect can run before the flush's style writes land — notably a
    // PARENT's object-style change repositioning this `layout` element,
    // which motion-dom's styleEffect batches onto the frameloop's render
    // phase. Measuring then (or on upstream's microtask flush) reads the
    // OLD layout, sees no change, and skips the animation — a visible snap.
    // So the measure + commit runs on a microtask AFTER flushing the
    // frameloop's update / preRender / render steps itself, which lands those
    // batched style writes first. That is upstream's own manual flush
    // (`update()`, motion-dom create-projection-node.ts @ v14.2.0, 829-845,
    // reached from `didUpdate()` → `microtask.read(scheduleUpdate)`, 847-852):
    // it runs in the same task as the commit, whatever frame phase that is.
    // A plain `queueMicrotask`, not motion-dom's `microtask` batcher: the
    // commit calls `root.didUpdate()`, which schedules onto that batcher, and
    // a job scheduled while the batcher is processing waits for its next wake
    // (it doesn't keep itself alive), so the update pass would stall.
    // Deferring to `frame.postRender` instead only works while this frame's
    // frameloop is still to come; a commit landing after it (e.g. a flush
    // started from a frameloop callback such as `onAnimationStart`) waited a
    // whole frame and painted the new layout once, unprojected.
    // The animation runs through the same explicit-snapshot commit the
    // observer path uses.
    let reactiveCommitPrevious: RectLike | null = null
    // Snapshot of `observerCommitSerial` taken when this reactive commit was
    // scheduled. If the observer path commits a changed rect before the
    // deferred commit runs, the serial advances past this captured value.
    let reactiveCommitSerialAtSchedule = 0

    /**
     * Process the frameloop's update, preRender and render steps now, as
     * upstream `update()` does before it measures (motion-dom
     * create-projection-node.ts @ v14.2.0, 829-845). Skipped while the
     * frameloop is already processing.
     */
    const flushFrameSteps = () => {
        if (frameData.isProcessing) return
        const now = time.now()
        frameData.delta = Math.min(Math.max(now - frameData.timestamp, 0), 1000 / 60)
        frameData.timestamp = now
        frameData.isProcessing = true
        try {
            frameSteps.update.process(frameData)
            frameSteps.preRender.process(frameData)
            frameSteps.render.process(frameData)
        } finally {
            frameData.isProcessing = false
        }
    }

    let reactiveCommitQueued = false
    const scheduledReactiveCommit = () => {
        reactiveCommitQueued = false
        if (!reactiveCommitPrevious) return
        // The box as painted, before the flush ticks a running layout
        // animation one frame on: upstream's `willUpdate()` snapshots it before
        // `update()` flushes (create-projection-node.ts:1046 @ v14.14.0), so an
        // interrupt restarts from where the element was seen (plan 005).
        const painted = motionDomProjection?.captureOnScreenSnapshot()
        flushFrameSteps()
        runReactiveCommit(painted)
    }

    /**
     * Measure and commit the pending reactive layout change.
     *
     * @param painted The node's on-screen box captured before the frameloop
     * flush, or `undefined` when it was not mid a layout animation.
     */
    const runReactiveCommit = (
        painted?: ReturnType<MotionDomProjectionAdapter['captureOnScreenSnapshot']>
    ) => {
        const prev = reactiveCommitPrevious
        reactiveCommitPrevious = null
        if (!(element && prev)) return
        // A PROPER ANCESTOR mid size-corrected FLIP (`runBoxSizeAnimation`)
        // re-slots this child every frame. This deferred (microtask) commit
        // runs AFTER the ancestor set `data-layout-size-animation`, so it can
        // see it — and it runs after the size-correction seed already reset the
        // child's cache. Committing a FLIP here (e.g. from the `.state` label's
        // copy→copied class flip) would re-apply the very enter transform the
        // seed cancelled, painting the one-frame pop. Skip it entirely; the
        // observer path keeps the cache fresh while the ancestor animates.
        if (element.parentElement?.closest('[data-layout-size-animation]')) return
        const next = measureLayoutRect()
        if (!next) return
        const nextBasis = readRectBasis()
        // The DOM observer already consumed this exact change: it committed a
        // changed rect on its microtask (serial advanced since this callback
        // was scheduled) AND the cached `lastRect` already equals `next`. The
        // FLIP is already running from the observer's commit — re-committing
        // from THIS path's pre-patch snapshot would restart it from origin and
        // emit a second `onProjectionUpdate` for one logical change. Skip both
        // the changed emit and the commit; the observer already emitted.
        // (Both conditions are required so a genuine reactive-only delta the
        // observer never saw still commits, and the no-delta idle event below
        // is untouched — the observer only bumps the serial on a real change.)
        const observerAlreadyCommitted =
            observerCommitSerial !== reactiveCommitSerialAtSchedule &&
            lastRect !== null &&
            !hasRectChanged(lastRect, next)
        if (observerAlreadyCommitted) return
        // Svelte-owned update: fan out the snapshot→measure delta to
        // `onProjectionUpdate` subscribers (zero deltas included — the
        // legacy node notified on every willUpdate/didUpdate pair, and the
        // idle "changed=false" event is part of the observable contract).
        emitProjectionUpdate(prev, next)
        if (hasRectChanged(prev, next)) {
            setLastRect(next, nextBasis)
            // A Svelte-owned prop change is this component re-rendering:
            // upstream re-renders (and so snapshots) every descendant,
            // including ones in a separate LayoutGroup (Step 4b-d). A live
            // drag compensates in its own projection `didUpdate` listener
            // (`VisualElementDragControls.addListeners`).
            motionDomProjection?.commitObservedLayoutChange(prev, {
                ownSubtreeChanged: true,
                onScreenSnapshot: painted
            })
            return
        }
        // No delta from THIS path's snapshot: leave `lastRect` alone. The
        // snapshot may have raced the DOM patch (measured post-patch, so
        // prev === next), and overwriting the cache here would poison the
        // observer path's diff — it would compare new-vs-new and skip the
        // FLIP entirely (an intermittent snap, ordering-dependent).
        //
        // Still close the update: upstream pairs EVERY getSnapshotBeforeUpdate
        // `willUpdate()` with a componentDidUpdate `root.didUpdate()`, and the
        // root update is what clears the projection snapshot (`updateSnapshot`
        // keeps an existing one). Without this, the snapshot the `$effect.pre`
        // took lingers, and the NEXT root update — triggered by any sibling's
        // commit, possibly long after this element was re-slotted without
        // measuring (a `layoutDependency`-gated row displaced by a keyed
        // reorder, #470) — diffs that stale snapshot against the fresh layout
        // and animates a move that never happened in this update.
        motionDomProjection?.didUpdate()
    }

    $effect(() => {
        const shouldProject = element && layoutProp && hasLayoutFeatures
        trackLayoutProjectionDependencies()

        if (!shouldProject || !motionDomProjectionUpdatePending) return
        motionDomProjectionUpdatePending = false
        const previous = explicitLayoutSnapshot
        explicitLayoutSnapshot = null
        if (!previous) {
            motionDomProjection?.didUpdate()
            return
        }
        // Keep the OLDEST pending snapshot: with several reactive updates
        // before the frame, that is what is still visually on screen.
        // (`reactiveCommitQueued` keeps it to one queued microtask.)
        // Capture the observer serial alongside the oldest snapshot so a
        // subsequent observer commit (which runs on its microtask, after this
        // synchronous effect) advances the serial past this captured value.
        if (reactiveCommitPrevious === null) {
            reactiveCommitPrevious = previous
            reactiveCommitSerialAtSchedule = observerCommitSerial
        }
        if (!reactiveCommitQueued) {
            reactiveCommitQueued = true
            queueMicrotask(scheduledReactiveCommit)
        }
    })

    // Grouped `layoutId`-only nodes (plan 007 Step 4b-c). Upstream mounts
    // MeasureLayout for `layout || layoutId`, so a layoutId node's own
    // update `willUpdate()`s pre-render — and inside a LayoutGroup that
    // snapshots every other group member before the DOM changes. The
    // `layout` effects above only run for `layout` nodes (layoutId-only
    // nodes have no observer/commit machinery), so without this a
    // layoutId-only trigger (e.g. an expander toggling its own height) is
    // only discovered post-patch by some member's observer, sometimes a
    // frame late: one frame is painted at the new layout. Mirror
    // getSnapshotBeforeUpdate / componentDidUpdate: willUpdate pre-patch,
    // `root.didUpdate()` once this flush has patched the DOM. The own-prop
    // style/class writes land synchronously in the flush (the attribute
    // spread), so the update pass — flushed on motion-dom's microtask like
    // upstream's — runs before the next frame is drawn.
    let layoutIdGroupUpdatePending = false
    // Own tracker (see `createMeasureLayoutMountTracker`) for the same
    // `MeasureLayout` lifecycle as the `layout` effect above.
    const layoutIdMountTracker = createMeasureLayoutMountTracker()
    const shouldFanOutLayoutIdUpdate = () =>
        !!(
            element &&
            !layoutProp &&
            scopedLayoutId &&
            layoutGroupContext?.group &&
            hasLayoutFeatures
        )
    $effect.pre(() => {
        const mountedOn = element && measureLayoutMounted ? element : null
        const shouldFanOut = shouldFanOutLayoutIdUpdate()
        const deps = trackLayoutProjectionDependencies()
        // Mount pass: not an update (MeasureLayout.tsx componentDidMount).
        const pass = layoutIdMountTracker.classify(mountedOn, deps)
        if (pass !== 'update' || !(mountedOn && shouldFanOut)) return
        motionDomProjection?.willUpdate()
        layoutIdGroupUpdatePending = true
    })
    $effect(() => {
        const shouldFanOut = shouldFanOutLayoutIdUpdate()
        trackLayoutProjectionDependencies()
        if (!shouldFanOut || !layoutIdGroupUpdatePending) return
        layoutIdGroupUpdatePending = false
        motionDomProjection?.didUpdate()
    })

    // A `layoutId` that changes after mount (#1411, Motion 14.7.1). motion-dom
    // registers a node with its `layoutId`'s shared-layout stack once, at
    // `mount()`, and `setOptions` doesn't move it, so the adapter's
    // `switchLayoutId` moves it, as an unmount and remount with the new id
    // would. Mirrors framer-motion `MeasureLayout.tsx` @ v14.7.1:
    // - `getSnapshotBeforeUpdate` (149-173): when the id changed,
    //   `willUpdate()` then `switchLayoutId`, before the DOM update, for every
    //   node in the update and regardless of `layoutDependency`;
    // - `componentDidUpdate` (206-211): run the takeover, then
    //   `root.didUpdate()`, so every node has switched before any takeover
    //   decides;
    // - `componentDidMount` (116-147): a mounted element that gains an id
    //   while `MeasureLayout` mounts (no `layout`/`drag`) switches with no
    //   `willUpdate()`, and takes over right away.
    // `motion/index.tsx` @ v14.7.1 keeps `MeasureLayout` rendered while
    // `projection.options.layoutId` is still set, so the update that removes
    // the id from a `layoutId`-only element is an update, not an unmount.
    //
    // Whether upstream's `MeasureLayout` was rendered for a reason other than
    // the id (`layout` or `drag`), as of the previous post run.
    let measuredBeforeLayoutIdChange = false
    let layoutIdChangePending = false
    let pendingLayoutIdTakeOver: (() => void) | undefined
    // Whether the `layout` effects above will commit this update themselves
    // (their reactive commit closes it). Read in the pre effect only: the
    // `layout` post effect clears `motionDomProjectionUpdatePending` before
    // this pair's post effect runs.
    let layoutCommitCoversLayoutIdChange = false

    /**
     * After a mounted element gained a `layoutId`, consume the registry's
     * handoff for it. When motion-dom already has a source (the takeover hid
     * a live lead, or the node resumes from a lead's snapshot), the entry is
     * only dropped, so the two never animate the same change. Otherwise the
     * old holder was removed from the DOM earlier in this flush, before it
     * could be resumed from (Svelte detaches before teardown), and the entry
     * is consumed exactly as on mount.
     */
    const consumeLayoutIdHandoffAfterSwitch = (id: string) => {
        if (!(motionDomProjection && layoutIdRegistry && element)) return
        const { projection } = motionDomProjection
        if (motionDomProjection.lastSwitchTookOver || projection.resumeFrom?.snapshot) {
            layoutIdRegistry.consume(id, element)
            return
        }
        consumeLayoutIdHandoff(id)
    }

    $effect.pre(() => {
        const next = scopedLayoutId
        if (!(element && motionDomProjection && hasLayoutFeatures)) return
        if (!motionDomProjection.isMounted) return
        const adapter = motionDomProjection
        const current = untrack(() => adapter.projection.options.layoutId)
        if (current === next) return
        // Not measured before and no current id: `MeasureLayout` is mounting
        // with the id, which the post effect handles.
        if (!(measuredBeforeLayoutIdChange || current !== undefined)) return
        adapter.willUpdate()
        pendingLayoutIdTakeOver = adapter.switchLayoutId(next)
        layoutIdChangePending = true
        layoutCommitCoversLayoutIdChange = untrack(() => motionDomProjectionUpdatePending)
    })
    $effect(() => {
        const next = scopedLayoutId
        const measured = (hasLayoutFeatures && !!layoutProp) || (hasDragFeatures && !!dragProp)
        const adapter = motionDomProjection
        if (element && adapter && hasLayoutFeatures && adapter.isMounted) {
            if (layoutIdChangePending) {
                layoutIdChangePending = false
                const takeOver = pendingLayoutIdTakeOver
                pendingLayoutIdTakeOver = undefined
                // The `layout` effects' reactive commit (queued on a
                // microtask) closes the update.
                if (layoutCommitCoversLayoutIdChange) takeOver?.()
                else adapter.commitLayoutIdChange(takeOver)
                layoutCommitCoversLayoutIdChange = false
                if (next !== undefined) untrack(() => consumeLayoutIdHandoffAfterSwitch(next))
            } else if (
                next !== undefined &&
                untrack(() => adapter.projection.options.layoutId) === undefined
            ) {
                // Gained while `MeasureLayout` mounts (componentDidMount
                // 133-134). Its `root.didUpdate()` (125-127) only schedules
                // the update pass on motion-dom's microtask, so the pass runs
                // after this switch; a second `didMount()` in this flush (the
                // `layout` pre effect's mount pass) is coalesced the same way.
                adapter.switchLayoutId(next)?.()
                adapter.didMount()
                untrack(() => consumeLayoutIdHandoffAfterSwitch(next))
            }
        }
        measuredBeforeLayoutIdChange = measured
    })

    // ── Presence in shared layout (plan 012, P1/P2) ─────────────────────────
    //
    // Upstream `MeasureLayout` uses `usePresence()` (MeasureLayout.tsx:246-260
    // @ v14.7.1): it registers with its `PresenceChild` (use-presence.ts:52-57)
    // so an exiting element is held until `safeToRemove`, and on a presence
    // flip it relegates or promotes the node (getSnapshotBeforeUpdate 163,
    // 177-201) and runs the root update (componentDidUpdate 206-217). This is
    // the owned path (`present` + `child`), where the element stays mounted;
    // direct children hand their node to the exit clone instead (P3).
    const measureParticipantId = `measure-${componentHydrationId}`

    // P2: one participant while `MeasureLayout` would be rendered. A
    // featureless `m` has no node, so it registers nothing (plan 016).
    $effect(() => {
        const presence = presenceChildContext
        if (!presence || !measureLayoutMounted || !visualElement || !motionDomProjection) return
        if (!motionDomProjection.isMounted) return
        return untrack(() => presence.register(measureParticipantId))
    })

    // P1: the flip, pre-update then post-update, after the `layoutId` switch
    // pair above (and after 015c's R2 once it lands, so its snapshot wins:
    // `willUpdate()` returns for a node that is already dirty).
    let lastSeenPresence: boolean | undefined
    let presenceFlipPending = false
    $effect.pre(() => {
        const isPresent = presenceChildContext?.isPresent
        const adapter = motionDomProjection
        if (!presenceChildContext || isPresent === undefined || !visualElement || !adapter) return
        if (!adapter.isMounted) return
        untrack(() => {
            // The first run with a mounted adapter is the mount, not a flip
            // (`getSnapshotBeforeUpdate` only compares with `prevProps`).
            const previous = lastSeenPresence
            lastSeenPresence = isPresent
            if (previous === undefined || previous === isPresent || !measureLayoutMounted) return
            // This cycle's versioned completion, captured now.
            const onExitComplete = presenceChildContext.onExitComplete
            adapter.setPresence(isPresent, () => {
                if (!isPresent) onExitComplete(measureParticipantId)
            })
            presenceFlipPending = true
        })
    })
    $effect(() => {
        const isPresent = presenceChildContext?.isPresent
        const adapter = motionDomProjection
        if (!adapter) return
        untrack(() => {
            // The adapter mounts in a user effect, after the pre effect's
            // first run: the first presence seen with it mounted is here.
            if (lastSeenPresence === undefined && adapter.isMounted) lastSeenPresence = isPresent
            if (!presenceFlipPending) return
            presenceFlipPending = false
            // Upstream's root update is queued in the commit itself
            // (`componentDidUpdate`), ahead of the motion component's own
            // `scheduleRenderMicrotask`: a render in between would project
            // the relegated node onto the new lead's stale target from its
            // previous animation, and the update pass would then measure
            // that transform as its layout (plan 012 A4: a second close).
            // Except for a popLayout exit: its pop and the #2348 correction
            // are queued by `PresenceChild`'s effects, which run after this
            // child's, and the update must queue behind the correction
            // (upstream's pop is in place before `componentDidUpdate`). Not
            // from inside motion-dom's batch.
            if (isPresent === false && context?.mode === 'popLayout') {
                queueMicrotask(() => adapter.commitPresence())
            } else {
                adapter.commitPresence()
            }
        })
    })

    // Cancel a pending reactive commit when the component tears down.
    $effect(() => {
        return () => {
            reactiveCommitPrevious = null
            // A queued microtask finds nothing pending and returns.
        }
    })

    // Subscribe the consumer's `onLayoutMeasure` callback to the adapter's
    // stripped page-space measurements. The measure-then-subscribe order
    // matters: the seed read below would otherwise ALSO notify the fresh
    // subscription and double-fire the initial slot. Consumers like
    // `Reorder.Item` need that initial slot to register with their group
    // before the first layout change.
    $effect(() => {
        if (!(element && onLayoutMeasureProp && motionDomProjection)) return
        const notify = onLayoutMeasureProp
        // Seed from the adapter's cache (mount() already ran seedLayout());
        // fall back to a fresh read only when no cached rect exists yet.
        const seed = motionDomProjection.lastMeasuredRect ?? measureLayoutRect()
        // Untracked on both paths: the adapter calls listeners synchronously from
        // whichever effect measured, and a consumer that reads and writes `$state`
        // here would otherwise re-run that effect. Upstream notifies from the
        // projection update, outside any render
        // (create-projection-node.ts:1085-1092 @ v14.12.0).
        const off = motionDomProjection.onMeasure((rect) =>
            untrack(() => notify(boxFromRect(rect)))
        )
        if (seed) {
            untrack(() => notify(boxFromRect(seed)))
        }
        return () => {
            off()
        }
    })

    // Upstream layout projection via motion-dom. Svelte runes mode doesn't
    // expose the React-style pre/post render hook pair used upstream, so the
    // component snapshots committed layout changes through DOM observers and
    // fans the public `onProjectionUpdate` events out from the same
    // page-space rect diffs that drive the commits.
    //
    // Measurements are taken in scroll-invariant PAGE space through the
    // motion-dom node's phase-cached scroll (see `measureLayoutRect`), so a
    // viewport scroll between two reads can never masquerade as a layout
    // delta. This is what allowed the former viewport-scroll/offscreen
    // suppression heuristic to be deleted (#437): pure scrolls fire no layout
    const suppressObservedLayoutCommit = (): boolean => {
        if (!element || element.hasAttribute('data-layout-size-animation')) return true

        if (element.parentElement?.closest('[data-layout-size-animation]')) {
            finishFlipAnimations(element)
            setLastRect(measureLayoutRect())
            motionDomProjection?.seedLayout()
            motionDomProjection?.finishAnimation()
            return true
        }

        const hasPresenceHold = element.hasAttribute(presenceLayoutHoldAttribute)
        const hasHiddenWaitEnter = !!element.querySelector('[data-presence-wait-hidden="true"]')
        const hasPresencePlaceholder =
            !!element.querySelector('[data-presence-placeholder="true"]') ||
            !!element.parentElement?.querySelector('[data-presence-placeholder="true"]')
        const hasSizeCorrectionTarget = !!element.querySelector('[data-svelte-motion-layout]')

        if (hasPresenceHold || hasHiddenWaitEnter) return true
        if (hasPresencePlaceholder && !hasSizeCorrectionTarget) {
            finishFlipAnimations(element)
            setLastRect(measureLayoutRect())
            motionDomProjection?.seedLayout()
            motionDomProjection?.finishAnimation()
            return true
        }
        return false
    }

    // observers, and real layout changes now diff scroll-clean rects —
    // including offscreen, which animates like upstream instead of snapping.
    $effect(() => {
        // Reorder.Item's order key (Step 2b): a reorder restarts this effect
        // so the slot is re-measured now, not on the next MutationObserver.
        void layoutRemeasureKeyProp
        const observedElement = element
        const layoutMode =
            layoutProp && isLoaded === 'ready' && hasLayoutFeatures ? layoutProp : false
        if (!(observedElement && layoutMode)) {
            setLastRect(null)
            observerRestartRect = null
            observerRestartBasis = undefined
            observerRestartElement = null
            return
        }

        let rafId: number | null = null
        const flipLayoutMode = layoutMode === 'position' ? 'position' : true
        // A keyed each update reassigns every child's props after moving its
        // existing DOM node. That restarts this effect before the old parent
        // MutationObserver can deliver its child-list record. Preserve the
        // prior slot across that restart: startup's post-patch measurement is
        // the only path that still owns both sides of the keyed move.
        const restartedHere = observerRestartElement === observedElement
        const restartRect = restartedHere ? observerRestartRect : null
        const restartBasis = restartedHere ? observerRestartBasis : undefined
        observerRestartRect = null
        observerRestartBasis = undefined
        observerRestartElement = null
        // One read seeds the projection AND primes the observer cache
        // (`seedLayout()` + `measureLayoutRect()` would read the box twice —
        // and a keyed reorder restarts this effect for every moved row).
        // Loud on purpose: this is the mount / restart slot `onLayoutMeasure`
        // consumers (Reorder.Item) register from.
        setLastRect(motionDomProjection?.refreshLayout() ?? measureLayoutRect())
        // The slot from before the restart, moved by any scroll since.
        const previousBeforeObserverRestart =
            motionDomProjection?.rebaseRect(restartRect, restartBasis) ?? restartRect
        // Upstream gate (#470): a `layoutDependency`-gated node only snapshots
        // when the dependency changed in THIS update (MeasureLayout.tsx:93-100
        // `prevProps.layoutDependency !== layoutDependency`). A pending reactive
        // commit is exactly that signal here — the `$effect.pre` that tracks the
        // dependency queued it. Read untracked: flipping the gate must not tear
        // down and re-wire the observers (that restart would itself look like a
        // keyed move via `observerRestartRect`).
        const isObservedCommitGated = () =>
            untrack(() => layoutMeasurementGated) && reactiveCommitPrevious === null
        if (
            previousBeforeObserverRestart &&
            lastRect &&
            hasRectChanged(previousBeforeObserverRestart, lastRect) &&
            !suppressObservedLayoutCommit() &&
            !isObservedCommitGated()
        ) {
            observerCommitSerial += 1
            emitProjectionUpdate(previousBeforeObserverRestart, lastRect)
            motionDomProjection?.commitObservedLayoutChange(previousBeforeObserverRestart)
        }

        // Gated on `layoutDependency` with no dependency (or own-presence)
        // change in this update: upstream takes no snapshot, so the node is
        // never layout-dirty and skips measure, FLIP, and every layout
        // listener — it jumps to its new slot (a sibling reorder, a resize, a
        // sibling's presence toggle). Mirror that: no FLIP, no
        // `onProjectionUpdate`, no `onLayoutMeasure`. The cache still tracks
        // the live slot (Svelte patches the DOM before the dependency's
        // `$effect.pre` can snapshot a keyed move, so `lastRect` is the only
        // pre-move origin a later dependency change can FLIP from), and the
        // projection's own layout is re-seeded so later animation targets the
        // box the element actually has.
        const refreshGatedLayoutCache = () => {
            // ONE DOM read: seeds the projection layout and returns the rect
            // (`measurePageRect` + `seedLayout` would read the box twice).
            const next = motionDomProjection?.refreshLayout({ silent: true }) ?? null
            if (next) setLastRect(next)
        }

        // Own-subtree DOM changes (children added/removed, text changed) are
        // this element "re-rendering" in upstream terms, so its commit also
        // snapshots descendants in a separate LayoutGroup (Step 4b-d).
        // `takeRecords()` at commit time sees mutations queued before the
        // commit regardless of observer callback order; the callback only
        // remembers records a throttled frame didn't consume yet.
        let ownSubtreeChangedSinceCommit = false
        const ownSubtreeObserver =
            layoutGroupContext && typeof MutationObserver !== 'undefined'
                ? new MutationObserver(() => {
                      ownSubtreeChangedSinceCommit = true
                  })
                : null
        ownSubtreeObserver?.observe(observedElement, {
            childList: true,
            subtree: true,
            characterData: true
        })
        const takeOwnSubtreeChange = () => {
            const changed =
                ownSubtreeChangedSinceCommit || (ownSubtreeObserver?.takeRecords().length ?? 0) > 0
            ownSubtreeChangedSinceCommit = false
            return changed
        }

        // Plan 015b: a completed exit re-renders only its AnimatePresence
        // (and the children of a nested one in it) and, through
        // `forceRender`, its LayoutGroup (`AnimatePresence/index.tsx:206,
        // 244` @ v14.7.1, `use-presence.ts:40-43`, `group.ts:26-33`). Any
        // other node snaps.
        const boundariesHolding = (cause: LayoutChangeCause | undefined) =>
            cause?.kind === 'exit-complete'
                ? cause.markers.flatMap(({ boundary }) =>
                      boundary?.contains(element!) ? [boundary] : []
                  )
                : []
        const isSnappedBy = (cause: LayoutChangeCause | undefined) =>
            cause?.kind === 'exit-complete' &&
            !boundariesHolding(cause).length &&
            !(
                layoutGroupContext?.group &&
                cause.markers.some(({ group }) => group === layoutGroupContext.group)
            )

        // One completion is one upstream render: the trailing frame and an
        // inheriting ResizeObserver delivery carry the same cause object, and
        // must not snap or re-seed again (a second seed would restart the
        // descendants from their stale caches).
        const handledCompletions = new WeakSet<LayoutChangeCause>()
        const isHandledCompletion = (cause: LayoutChangeCause | undefined) => {
            if (cause?.kind !== 'exit-complete') return false
            if (handledCompletions.has(cause)) return true
            handledCompletions.add(cause)
            return false
        }

        const commitObservedLayout = (cause?: LayoutChangeCause) => {
            if (suppressObservedLayoutCommit()) return
            if (isObservedCommitGated()) {
                if (isHandledCompletion(cause)) return
                refreshGatedLayoutCache()
                // M1: a gated node inside the completing boundary still
                // re-renders upstream, so its descendants in that boundary
                // snapshot (its own box stays gated).
                const boundaries = boundariesHolding(cause)
                if (boundaries.length) motionDomProjection?.commitDescendantsWithin(boundaries)
                return
            }
            if (isSnappedBy(cause)) {
                if (isHandledCompletion(cause)) return
                takeOwnSubtreeChange()
                refreshGatedLayoutCache()
                return
            }
            // Upstream blocks updates for 250ms after a width change and
            // measures without animating (create-projection-node.ts @
            // v14.7.1, 523-528, 797-820): refresh the cache silently.
            if (isResizeBlocked()) {
                takeOwnSubtreeChange()
                refreshGatedLayoutCache()
                return
            }

            // The cached rect moved by any scroll since its read (plan
            // 015a), before any comparison with the fresh one.
            const previous = rebasedLastRect()
            const next = measureLayoutRect()
            if (!next) return
            setLastRect(next)
            if (previous && hasRectChanged(previous, next)) {
                // Separate LayoutGroup node group (plan 007 D6): a grouped
                // node that wasn't snapshotted and only moved because its
                // nearest projecting ancestor re-laid out rides that
                // ancestor's projection upstream — it is never re-measured
                // or FLIPped on its own. Refresh the cache, don't commit.
                if (
                    layoutGroupContext?.group &&
                    motionDomProjection?.isFollowingAncestorUpdate(previous, next)
                ) {
                    takeOwnSubtreeChange()
                    refreshGatedLayoutCache()
                    return
                }
                // Mark that the observer path consumed a changed rect on this
                // commit, so a reactive commit scheduled for the same logical
                // change (`runReactiveCommit`) can detect the overlap and skip
                // its duplicate re-commit.
                observerCommitSerial += 1
                // Observed layout change: fan out to `onProjectionUpdate`
                // subscribers before branching, so drag-pinned and
                // size-corrected commits report their deltas too (the
                // legacy node emitted from its commit for all of them).
                emitProjectionUpdate(previous, next)
                // A live drag whose layout slot just moved (e.g. Reorder
                // swapped the dragged item's DOM position) needs no special
                // branch: the drag controller blocks the node's layout
                // animation while dragging and shifts its origin from the
                // projection `didUpdate` delta (motion-dom
                // `VisualElementDragControls.addListeners` @ v14.5.0), so the
                // element stays pinned under the cursor.

                const transforms = computeFlipTransforms(previous, next, flipLayoutMode)
                const hasSizeCorrectionTarget = !!element!.querySelector(
                    '[data-svelte-motion-layout]'
                )
                const shouldUseSizeCorrectedFallback =
                    transforms.shouldScale && hasSizeCorrectionTarget

                if (shouldUseSizeCorrectedFallback) {
                    finishFlipAnimations(element!)
                    motionDomProjection?.yieldToSizeAnimation()
                    runLayoutSizeAnimation(element!, transforms, mergedTransition ?? {})
                } else {
                    motionDomProjection?.commitObservedLayoutChange(previous, {
                        ownSubtreeChanged: takeOwnSubtreeChange()
                    })
                }
            } else {
                takeOwnSubtreeChange()
            }
        }

        const commitPresenceLayoutRelease = (event: Event) => {
            const detail = (
                event as CustomEvent<{
                    previousRect?: RectLike
                    viewportScrolledDuringHold?: boolean
                    boundary?: Element | null
                    group?: object
                }>
            ).detail
            // A wait-mode child swap is a CHILD's presence change, not this
            // parent's dependency or own presence — upstream never
            // `willUpdate()`s the parent for it, so a gated parent must not
            // FLIP from the held box to its natural size (#470 review).
            // Decided before any DOM read: the gated branch needs neither the
            // viewport rect nor the held `previousRect`.
            if (isObservedCommitGated()) {
                refreshGatedLayoutCache()
                return
            }
            // Plan 015b A2.1, the B(c) rule: the release follows a wait-mode
            // exit's completion, which re-renders only its AnimatePresence
            // and, through `forceRender`, its LayoutGroup
            // (`AnimatePresence/index.tsx:206, 244` @ v14.7.1,
            // `use-presence.ts:40-43`). A held element outside both snaps.
            const rerendered =
                !!detail?.boundary?.contains(element!) ||
                (!!layoutGroupContext?.group && detail?.group === layoutGroupContext.group)
            if (!rerendered) {
                refreshGatedLayoutCache()
                return
            }
            const previous = detail?.previousRect
            const viewportRect = element!.getBoundingClientRect()
            const next = measureLayoutRect()
            if (!(previous && next)) return

            setLastRect(next)
            // Presence-hold semantics: a hold that spanned a viewport scroll
            // or released offscreen still skips its release FLIP.
            // `previousRect` arrives in PAGE space (converted at capture in
            // `releaseWaitLayoutHold`), matching `measureLayoutRect()` above —
            // both sides of the diff must share a coordinate space or a
            // scrolled page shows up as a phantom -scrollY delta (#437).
            const shouldSkipLayoutAnimation =
                detail?.viewportScrolledDuringHold || isViewportOffscreen(viewportRect)
            const transforms = computeFlipTransforms(previous, next, flipLayoutMode)
            const hasSizeCorrectionTarget = !!element!.querySelector('[data-svelte-motion-layout]')
            const shouldUseSizeCorrectedFallback = transforms.shouldScale && hasSizeCorrectionTarget

            if (!shouldSkipLayoutAnimation && shouldUseSizeCorrectedFallback) {
                finishFlipAnimations(element!)
                motionDomProjection?.yieldToSizeAnimation()
                runLayoutSizeAnimation(element!, transforms, mergedTransition ?? {})
            }
            if (!shouldSkipLayoutAnimation && hasRectChanged(previous, next)) {
                if (!shouldUseSizeCorrectedFallback) {
                    motionDomProjection?.commitObservedLayoutChange(previous)
                }
            } else if (shouldSkipLayoutAnimation) {
                motionDomProjection?.finishAnimation()
            }
        }

        // Causes of calls the throttle dropped, merged (plan 015b).
        let pendingCommitCause: LayoutChangeCause | undefined
        const scheduleProjectionCommit = (cause?: LayoutChangeCause) => {
            pendingCommitCause = mergeLayoutCauses(pendingCommitCause, cause)
            // A sibling animation can occupy this frame's throttle before a
            // keyed reorder moves the dragged element. Consume its fresh slot
            // immediately so the upstream delta compensates the drag before
            // paint; waiting another frame exposes the uncompensated DOM move.
            if (rafId && !isDragActive()) return
            const merged = pendingCommitCause
            pendingCommitCause = undefined
            commitObservedLayout(merged)
            if (rafId) return
            rafId = requestAnimationFrame(() => {
                rafId = null
            })
        }

        // A size-animating `layout` ancestor fires these synchronously at the
        // start/end of its `runBoxSizeAnimation` (before the next paint). On
        // START, BLOCK this child's projection: any enter/re-slot FLIP it
        // committed a beat earlier — before the ancestor's
        // `data-layout-size-animation` attribute was set, so the commit-path
        // guard could not yet see it — is finished and its scheduled frameloop
        // update is prevented from resurrecting the transform. The child then
        // tracks the growing parent at identity. On END, unblock and re-seed so
        // later real layout changes animate normally. This is what makes the
        // fix race-proof: `finishAnimation()` alone can be outrun by a
        // projection update already queued on the frameloop.
        const handleSizeCorrectionSeed = () => {
            setLastRect(measureLayoutRect())
            motionDomProjection?.blockLayoutAnimation()
        }
        const handleSizeCorrectionEnd = () => {
            setLastRect(measureLayoutRect())
            motionDomProjection?.unblockLayoutAnimation()
        }
        element!.addEventListener(sizeCorrectionSeedEvent, handleSizeCorrectionSeed)
        element!.addEventListener(sizeCorrectionEndEvent, handleSizeCorrectionEnd)

        // Part D (plan 015b): `layout` nodes after this element's layout
        // parent, outside it, follow its children's changes.
        const followParent = layoutParentOf(element!)
        // A1.1: mounting into a list an earlier render already observed is
        // an add. Upstream re-renders the list's parent, so `layout` nodes
        // after it snapshot; with an empty list no sibling observer exists to
        // report it, so this element does (once, deduped per microtask).
        if (
            !followAddReported &&
            !restartedHere &&
            followParent &&
            isObservedLayoutParent(followParent)
        ) {
            MotionDomProjectionAdapter.seedFollowingLayout(followParent, null, { kind: 'add' })
        }
        followAddReported = true
        const disconnectObservers = observeLayoutChanges(
            element!,
            (cause) => scheduleProjectionCommit(cause),
            {
                onLayoutParentChange: (parent, records, cause) =>
                    MotionDomProjectionAdapter.seedFollowingLayout(parent, records, cause)
            }
        )
        // A sibling can re-slot a dragged layout element without changing the
        // dragged node, its parent, or either element's size. React observes
        // this through the parent's render commit. Svelte's fine-grained DOM
        // update otherwise leaves no signal for this component, so watch the
        // containing layout row while the drag is active and route real rect
        // changes through the existing single-writer compensation path.
        const siblingLayoutParent = element!.parentElement?.parentElement
        const siblingLayoutObserver =
            dragProp && siblingLayoutParent && typeof MutationObserver !== 'undefined'
                ? new MutationObserver((mutations) => {
                      if (!isDragActive()) return
                      const hasExternalMutation = mutations.some((mutation) => {
                          const target = mutation.target
                          return target instanceof Element && !element?.contains(target)
                      })
                      if (hasExternalMutation) scheduleProjectionCommit()
                  })
                : null
        if (siblingLayoutObserver && siblingLayoutParent) {
            siblingLayoutObserver.observe(siblingLayoutParent, {
                attributes: true,
                attributeFilter: ['class', 'style'],
                subtree: true
            })
        }
        element!.addEventListener(presenceLayoutReleaseEvent, commitPresenceLayoutRelease)

        // LayoutGroup fan-out (plan 007 D4): a group sibling's `willUpdate`
        // snapshots this node pre-patch and the sibling's commit re-measures
        // and animates it. Adopt that re-measured rect as the cached layout
        // and advance the observer serial — the same bookkeeping an observer
        // commit does — so this element's own observers (and a pending
        // reactive commit) see the change as already consumed instead of
        // restarting the animation from origin. Grouped nodes only, so
        // ungrouped elements keep their existing arbitration untouched.
        // Ungrouped nodes fire it too when part D seeded them (plan 015b).
        const offProjectionCommit = motionDomProjection?.onProjectionCommit((rect) => {
            setLastRect(rect)
            observerCommitSerial += 1
        })
        // A resize moves elements without resizing them: the adapter
        // refreshes its cache once the resize settles and hands the rect over
        // (plan 015a), so no second read is needed here.
        const offCacheRefresh = motionDomProjection?.onCacheRefresh((rect) => setLastRect(rect))

        return () => {
            // M5: when the last item of a list completes its exit, no
            // sibling observer is left to report it, so this element's own
            // teardown does (deduped with the observers' report).
            if (exitMarker && followParent && !observedElement.isConnected) {
                MotionDomProjectionAdapter.seedFollowingLayout(followParent, null, {
                    kind: 'exit-complete',
                    markers: [exitMarker]
                })
            }
            ownSubtreeObserver?.disconnect()
            offProjectionCommit?.()
            offCacheRefresh?.()
            disconnectObservers()
            siblingLayoutObserver?.disconnect()
            element?.removeEventListener(presenceLayoutReleaseEvent, commitPresenceLayoutRelease)
            element?.removeEventListener(sizeCorrectionSeedEvent, handleSizeCorrectionSeed)
            element?.removeEventListener(sizeCorrectionEndEvent, handleSizeCorrectionEnd)
            observerRestartRect = lastRect
            observerRestartBasis = lastRectBasis
            observerRestartElement = observedElement
            setLastRect(null)
            // Clear a projected transform when layout stops (unmount, layout turned off,
            // observer restart). Upstream never writes or clears transform-origin /
            // will-change for layout, so neither do we.
            if (element) element.style.transform = ''
            if (rafId) cancelAnimationFrame(rafId)
        }
    })

    /**
     * Shared layout animation via `layoutId`: on mount, consume the departing
     * element's snapshot and animate from its position.
     *
     * `layout`-carrying nodes already ran through the projection
     * (`commitObservedLayoutChange` on the observer path), and since
     * drag-single-writer 005 so does a `layoutId`-only node: the snapshot rect
     * seeds the projection the same way an observed layout change does, so the
     * animation is a projection transform on the node's own VisualElement rather
     * than a hand-written FLIP.
     *
     * One behavioural consequence, deliberate: the animation now uses the
     * ARRIVING element's transition (the node's own projection option) instead of
     * the departing element's snapshotted one. That matches upstream, where a
     * shared-layout animation is driven by the promoted node.
     *
     * This is the mount path only. A `layoutId` that changes on a mounted
     * element is a stack switch (#1411), handled by the `switchLayoutId`
     * effects, which fall back to the registry the same way.
     */
    let layoutIdConsumedOn: HTMLElement | null = null
    /**
     * Consume the departing element's registry entry for `id` and animate
     * from it. Never its own entry: re-enabling `layoutId` keeps this element
     * the lead of its own stack upstream, so it doesn't animate.
     */
    function consumeLayoutIdHandoff(id: string) {
        if (!(layoutIdRegistry && element)) return
        const prev = layoutIdRegistry.consume(id, element)
        if (!prev) return // First appearance, no animation needed
        // motion-dom already resumes from the departing lead's own snapshot
        // (#1935 A1): the entry is only dropped, as after a switch.
        if (motionDomProjection?.mountedFromSharedSnapshot) return
        motionDomProjection?.commitObservedLayoutChange(prev.rect)
    }
    $effect(() => {
        if (!(element && layoutIdRegistry && isLoaded === 'ready' && hasLayoutFeatures)) return
        // The mount path only (#1411): once per mounted element, on its first
        // ready run, with or without an id. Later id changes on the same
        // element move its projection node between stacks (the
        // `switchLayoutId` effects above), which consume the registry there.
        if (layoutIdConsumedOn === element) return
        layoutIdConsumedOn = element
        const id = scopedLayoutId
        if (!id) return
        // Mounted by taking over a lead that is still on screen: motion-dom
        // already animates from it, so only drop a handoff for the same id.
        if (motionDomProjection?.mountedFromLiveLead) {
            layoutIdRegistry.consume(id, element)
            return
        }
        untrack(() => consumeLayoutIdHandoff(id))
    })

    /**
     * Upstream creates a gesture Feature the first time one of its props is
     * truthy and never unmounts it while the component lives
     * (`VisualElement.updateFeatures`, motion-dom/src/render/VisualElement.ts:657-688
     * @ v14.14.0). The latch keeps the same rule: once enabled, the gesture's
     * effect never re-runs for prop changes, so removing every hover prop
     * mid-hover can't drop the pointerleave listener.
     */
    const createFeatureLatch = () => {
        let enabled = false
        return (wanted: boolean) => (enabled ||= wanted)
    }
    const latchHover = createFeatureLatch()
    const latchFocus = createFeatureLatch()
    const latchInView = createFeatureLatch()
    // Enable lists as upstream `motion/features/definitions.ts`, plus our
    // `onFocusStart`/`onFocusEnd` and `onInViewStart`/`onInViewEnd`.
    const hoverEnabled = $derived(
        latchHover(!!(whileHoverProp || onHoverStartProp || onHoverEndProp))
    )
    const focusEnabled = $derived(
        latchFocus(!!(whileFocusProp || onFocusStartProp || onFocusEndProp))
    )
    const inViewEnabled = $derived(
        latchInView(
            !!(
                whileInViewProp ||
                onViewportEnterProp ||
                onViewportLeaveProp ||
                onInViewStartProp ||
                onInViewEndProp
            )
        )
    )
    // Upstream restarts the in-view observer only when one of these changes
    // (viewport/index.ts:77-88 @ v14.14.0). Deriveds compare by value, so a
    // parent that re-creates an equal `viewport` object doesn't restart it.
    const viewportAmount = $derived(viewportProp?.amount)
    const viewportMargin = $derived(viewportProp?.margin)
    const viewportRoot = $derived(viewportProp?.root)

    // ── Gestures (#449 plan 003, split per gesture in 2.14.1) ────────────────
    //
    // Thin attachers, each of which only flips
    // `animationState.setActive('whileX', …)`. The animationState owns priority
    // ordering (`variantPriorityOrder`) and protected keys, so the
    // `gestureCoordinator` that hand-approximated both — plus the per-gesture
    // animation stacks and the shared `gestureChannelValues` registry — are gone.
    //
    // Velocity handoff is structural now: hover and tap retarget the SAME
    // MotionValue and `animateMotionValue` seeds each new generation with
    // `value.getVelocity()`.
    //
    // One effect per gesture, as upstream keeps one Feature per gesture
    // (`framer-motion/src/gestures/hover.ts:36-50`, `gestures/focus.ts:4-42`,
    // `motion/features/viewport/index.ts` @ v14.14.0). Nothing a gesture reads
    // at event time is a dependency of its effect: the while* DEFINITIONS come
    // from `ve.getProps()` (which `buildMotionNodeProps` supplies raw, variant
    // labels included), and the callbacks through getters. That matters
    // because a re-attach is not harmless: cancelling motion-dom's `hover()`
    // aborts its pointerleave listener without running the hover-end half
    // (motion-dom/src/gestures/hover.ts:112-145), a fresh focus attacher has
    // forgotten it was active and ignores the next blur, and a fresh
    // IntersectionObserver re-fires `onInViewStart` on its initial report.
    // Each effect reads only element/visualElement/isLoaded/hasGestureFeatures
    // and its own latch — never a while* prop, a callback or `viewportProp`.
    $effect(() => {
        if (!(element && visualElement && isLoaded === 'ready' && hasGestureFeatures)) return
        if (!hoverEnabled) return
        // Callbacks are getters read at event time (as in the press effect), so a
        // new callback identity doesn't cancel an in-progress hover.
        return attachHoverGesture(element, visualElement, {
            get onHoverStart() {
                return onHoverStartProp
            },
            get onHoverEnd() {
                return onHoverEndProp
            }
        })
    })

    $effect(() => {
        if (!(element && visualElement && isLoaded === 'ready' && hasGestureFeatures)) return
        if (!focusEnabled) return
        return attachFocusGesture(element, visualElement, {
            get onFocusStart() {
                return onFocusStartProp
            },
            get onFocusEnd() {
                return onFocusEndProp
            }
        })
    })

    $effect(() => {
        if (!(element && visualElement && isLoaded === 'ready' && hasGestureFeatures)) return
        if (!inViewEnabled) return
        const gesture = createInViewGesture(element, visualElement, () => viewportProp, {
            get onViewportEnter() {
                return onViewportEnterProp
            },
            get onViewportLeave() {
                return onViewportLeaveProp
            },
            get onInViewStart() {
                return onInViewStartProp
            },
            get onInViewEnd() {
                return onInViewEndProp
            }
        })
        // Nested: re-runs only on an amount/margin/root change and restarts the
        // observer while keeping hasEnteredView/isInView, like upstream's
        // `startObserver()` from `update()`. It is torn down with the parent.
        $effect(() => {
            void viewportAmount
            void viewportMargin
            void viewportRoot
            untrack(() => gesture.startObserver())
        })
        return () => gesture.unmount()
    })

    // ── Press (Motion 14.10 `tap` options) ───────────────────────────────────
    //
    // Upstream `framer-motion/src/gestures/press.ts:23-27` (v14.10.1): "press()
    // reads its options on each press, so this object is kept and updated in
    // place when props change." motion-dom keeps a half-finished `count`
    // sequence per `press()` call, so re-attaching would silently drop it.
    // Hence ONE options object for the component's lifetime, synced in place
    // (upstream `update()`), and a press effect that depends on neither the
    // `tap` object nor callback identity.
    const pressOptions: PointerEventOptions = {}
    $effect.pre(() => {
        for (const key of Object.keys(pressOptions)) {
            delete pressOptions[key as keyof PointerEventOptions]
        }
        Object.assign(pressOptions, tapProp, {
            useGlobalTarget: globalTapTargetProp,
            stopPropagation: propagateProp?.tap === false
        })
    })

    // Feature gate as upstream `motion/features/definitions.ts:15`:
    // `tap` alone does not enable the gesture.
    const hasTapGesture = $derived(
        !!(whileTapProp || onTapStartProp || onTapProp || onTapCancelProp)
    )

    $effect(() => {
        if (!(element && visualElement && isLoaded === 'ready' && hasGestureFeatures)) return
        if (!hasTapGesture) return
        // Callbacks are getters, read at event time, so a new callback
        // identity does not re-attach `press()`.
        return attachPressGesture(
            element,
            visualElement,
            {
                get onTapStart() {
                    return onTapStartProp
                },
                get onTap() {
                    return onTapProp
                },
                get onTapCancel() {
                    return onTapCancelProp
                }
            },
            pressOptions
        )
    })

    // Legacy animation controls (`animate={controls}`) mirror upstream's
    // VisualElement subscription model with a small Svelte adapter. The
    // controls own when animations start; this component only resolves
    // variants/custom data and runs the resulting target on its element.
    $effect(() => {
        if (!(element && animateControls)) return

        const node = visualElement
        if (!node) return

        /** Live value for a relative offset: the node's own value, else the DOM. */
        const readControlsChannel = (key: string): number | undefined => {
            const live = node.getValue(key)?.get()
            if (typeof live === 'number') return live
            const parsed = Number.parseFloat(String(live))
            return Number.isFinite(parsed) ? parsed : readLiveChannelValue(key)
        }

        const resolveControlsRelatives = (definition: unknown): unknown => {
            if (!definition || typeof definition !== 'object' || Array.isArray(definition)) {
                return definition
            }
            return (
                resolveWildcardKeyframes(
                    definition as DOMKeyframesDefinition,
                    readControlsChannel
                ) ?? definition
            )
        }

        const subscriber: AnimationControlsSubscriber = {
            // Upstream's `animation-controls.ts` does exactly this: hand the
            // definition to `animateVisualElement`, which resolves variant
            // labels, lists and function-form definitions against the node's own
            // props, notifies AnimationStart/AnimationComplete, and RETARGETS the
            // same MotionValues (so an interrupting start keeps velocity).
            start: (definition, transitionOverride) =>
                animateVisualElement(
                    node,
                    // Resolve `'+=N'` / `'-=N'` relatives against the CURRENT live
                    // value first. They are a svelte-motion extension with no
                    // motion-dom equivalent (`fillWildcards` handles `null` only),
                    // so an unresolved relative reaching `animateTarget` silently
                    // holds the channel. Deliberately NOT memoized, unlike the
                    // declarative path: every imperative `start()` is a fresh
                    // command that must offset from wherever the value is NOW.
                    // Object targets only — a bare label keeps going through
                    // motion-dom so `animateVariant`'s label handling and child
                    // propagation stay intact.
                    resolveControlsRelatives(definition) as never,
                    {
                        transitionOverride: transitionOverride as never,
                        custom: effectiveCustom
                    } as never
                ),
            // `set` is a jump, not an animation: resolve to resting values and
            // write them straight onto the node.
            set: (definition) => {
                const resolved = resolveAnimationControlsDefinition(definition, node)
                if (!resolved) return
                // Split the orchestration keys out before collapsing: `transition`
                // is irrelevant to a jump, and `transitionEnd` values are applied
                // ON TOP of the target (upstream `setTarget` semantics).
                const target = { ...(resolved as Record<string, unknown>) }
                const transitionEnd = target.transitionEnd as Record<string, unknown> | undefined
                delete target.transition
                delete target.transitionEnd
                const resting = {
                    ...((resolveRestingValues(target as DOMKeyframesDefinition) ?? {}) as Record<
                        string,
                        unknown
                    >),
                    ...(transitionEnd ?? {})
                }
                if (!isNotEmpty(resting)) return
                for (const [key, value] of Object.entries(resting)) {
                    if (value === undefined || value === null) continue
                    const target = value as string | number
                    node.getValue(key)?.jump(target)
                    node.setStaticValue(key, target)
                }
                node.scheduleRenderMicrotask()
            },
            // Upstream's shape exactly (`animation-controls.ts`): stop each
            // MotionValue. No snapshot bookkeeping — two accelerated paths
            // freeze an interrupted channel where it is:
            // - opacity-style values: `MotionValue.stop()` routes into
            //   `NativeAnimation.stop()`, which syncs the value through its
            //   `updateMotionValue` hook when one is set, or commits the running
            //   WAAPI style, before cancelling, so the frozen value survives the
            //   post-`cancel()` gap (`animation/NativeAnimation.ts` @ v15.0.0).
            // - grouped independent transforms (Motion 14.2+): motion-dom's
            //   `TransformAnimation.stop()` syncs the MotionValue (value and
            //   velocity) from the running WAAPI group before stopping; from
            //   14.3.1 releasing the group's last animation commits the inline
            //   transform synchronously
            //   (`animation/waapi/transforms/TransformAnimation.ts`
            //   `release()`/`end()`).
            // Either way any follow-up animation inherits the velocity.
            stop: () => {
                node.values.forEach((value) => value.stop())
            }
        }

        return animateControls.subscribe(subscriber)
    })

    // The per-attachment "clear the settle state on detach" effect lived here.
    // It is gone with Step 7: there is no settle state to clear any more. Values
    // live on the VisualElement's MotionValues, which ARE the upstream
    // last-writer-wins store — swapping `animate={controls}` -> declarative ->
    // back to idle controls now leaves each value wherever its last completed
    // animation put it, because that is simply where the MotionValue is.

    // Handle key prop changes inside AnimatePresence (simulates React's
    // key-based remounting). A key change runs exit -> rewind -> enter on the
    // same element. A key change DURING that exit follows upstream
    // AnimatePresence (v14.14.0):
    // - to another key: keep exiting, then enter once with the latest props,
    //   as wait mode renders only the exiting child and mounts the latest one
    //   after it (AnimatePresence/index.tsx:155-179);
    // - back to the exiting key: reverse the exit with no rewind, as
    //   ExitAnimationFeature does when the child is present again
    //   (exit.ts:55).
    // A change after the exit has finished starts a fresh transition. This
    // effect returns no cleanup on purpose: Svelte runs an effect's cleanup
    // before every re-run, so a cleanup cannot tell "the key changed again"
    // from "unmounted". The teardown effect below handles unmount.
    $effect(() => {
        const currentKey = keyProp

        // Only handle key changes when:
        // 1. We're inside AnimatePresence (context exists)
        // 2. Element is ready (not during initial mount)
        // 3. Key actually changed (not undefined → value on mount)
        if (
            !shouldRegisterPresenceExit ||
            !element ||
            isLoaded !== 'ready' ||
            currentKey === keyTrackerPrev ||
            keyTrackerPrev === undefined
        ) {
            pwLog('[motion] key effect: early return', {
                currentKey,
                keyTrackerPrev,
                isLoaded,
                hasElement: !!element,
                hasContext: !!context,
                keyTransitionExiting
            })
            // Update prev for next comparison
            if (currentKey !== keyTrackerPrev) {
                keyTrackerPrev = currentKey
            }
            return
        }

        if (keyTransitionExiting && currentKey === keyTransitionFromKey) {
            pwLog('[motion] key changed back mid-exit, reversing', { currentKey })
            keyTransitionGeneration++
            keyTransitionExiting = false
            keyTrackerPrev = currentKey
            untrack(() => {
                void visualElement?.animationState?.setActive('exit', false)
            })
            return
        }

        if (keyTransitionExiting) {
            pwLog('[motion] key changed mid-exit, entering latest after exit', {
                currentKey
            })
            keyTrackerPrev = currentKey
            return
        }

        pwLog('[motion] key changed, running exit→initial→animate', {
            prevKey: keyTrackerPrev,
            newKey: currentKey
        })

        const generation = ++keyTransitionGeneration
        const isCurrent = () => generation === keyTransitionGeneration && !!element
        keyTransitionExiting = true
        keyTransitionFromKey = keyTrackerPrev
        keyTrackerPrev = currentKey

        // Run the key transition sequence
        const runKeyTransition = async () => {
            try {
                // A Svelte `key` change on the SAME element is upstream's
                // unmount+remount. Reproduce it as: exit -> rewind -> re-enter,
                // with the exit half driven by the animationState so it gets the
                // same priority/protected-keys semantics as everything else
                // (upstream `exit.ts:19-72`). (plan 004 Step 4)
                const animationState = visualElement?.animationState

                // 1. Exit, via setActive — not a bespoke `animate()` call.
                if (animationState && exitProp !== undefined) {
                    pwLog('[motion] key transition: setActive(exit, true)')
                    await animationState.setActive('exit', true)
                }

                pwLog('[motion] key transition: exit done', {
                    current: isCurrent(),
                    hasElement: !!element
                })

                // Reversed, superseded or unmounted while exiting.
                if (!isCurrent()) return
                keyTransitionExiting = false

                pwLog('[motion] key transition: rewinding to initial and re-entering')
                if (visualElement && animationState) {
                    // 2. Rewind to the CURRENTLY resolved `initial`. Keyframe
                    // arrays rewind to element [0] — the from-state.
                    for (const [key, value] of Object.entries(keyChangeInitialKeyframes ?? {})) {
                        const resolved = (Array.isArray(value) ? value[0] : value) as
                            string | number
                        if (resolved === undefined || resolved === null) continue
                        // `jump`, not `set`: a rewind must not leave velocity
                        // behind for the re-enter to inherit.
                        visualElement.getValue(key)?.jump(resolved)
                        visualElement.setStaticValue(key, resolved)
                    }
                    visualElement.scheduleRenderMicrotask()

                    // 3. Re-enter. `blockInitialAnimation` must be cleared first:
                    // it is set when `AnimatePresence initial={false}` suppressed
                    // the FIRST enter, but upstream scopes that to the first
                    // render only — a key change is a new mount and must animate.
                    // Left set, `animateChanges` swallows the re-enter after
                    // `reset()` restores `isInitialRender`, and the element stays
                    // on its exit target (measured on the rolling copy control:
                    // latestValues stuck at opacity 0 / y -14 / blur(5px)).
                    visualElement.blockInitialAnimation = false
                    // Release exit so it stops protecting those keys.
                    await animationState.setActive('exit', false)
                    // A key change during the re-enter started a new
                    // transition; it owns the element now.
                    if (!isCurrent()) return
                    // Clear `prevResolvedValues` so the re-enter is not deduped
                    // away as "already at target".
                    animationState.reset()
                }

                // The dash attributes used to be rewound here by hand. They are
                // composed by the VE now: the rewind above jumps the RAW
                // `pathLength`/`pathSpacing`/`pathOffset` values, and the node's
                // dash writer turns them into `stroke-dasharray`/
                // `stroke-dashoffset` (plus `pathLength="1"`) as it writes them,
                // so the `scheduleRenderMicrotask()` above already rewinds them.

                runAnimation()
            } finally {
                pwLog('[motion] key transition: finally', { current: isCurrent() })
                if (generation === keyTransitionGeneration) {
                    keyTransitionExiting = false
                }
            }
        }

        // Fire-and-forget: `$effect` bodies cannot be async. `untrack` keeps
        // the synchronous prefix (`visualElement`, `exitProp`) out of this
        // effect's dependencies, so only `keyProp`, `element` and `isLoaded`
        // re-run it.
        untrack(() => {
            void runKeyTransition()
        })
    })

    // Unmount teardown for the key transition. It reads nothing reactive, so
    // it runs once and its cleanup fires only when the component is destroyed.
    $effect(() => () => {
        keyTransitionGeneration++
        keyTransitionExiting = false
    })

    // The former JSON-dedup re-run effects lived here (`lastAnimatePropJson`,
    // `lastRanVariantKey`, `lastRanResolvedJson`, `objectAnimateRanOnMount`,
    // `mountedWithInitialFalse`, `initialAnimationTriggered`). They are gone:
    // the props effect above calls `animateChanges()` on every prop change and
    // upstream dedups internally against `prevResolvedValues`, so a re-run with
    // an unchanged target is a no-op rather than a duplicate animation.

    // Mount/enter lifecycle.
    //
    // The animation itself is `animationState.animateChanges()` now, so every
    // duration-0 "snap" is gone: `latestValues` is seeded with the resolved
    // `initial` (or, under `initial={false}`, with the `animate` target's LAST
    // keyframe) and the VisualElement has already flushed it to the DOM via
    // `scheduleRenderMicrotask()`. This effect owns only the `isLoaded` phase
    // machine and the enter ordering.
    $effect(() => {
        // A featureless `m` has no node, so it stays in `mounting` until its
        // LazyMotion bundle arrives (upstream runs the mount and the enter only
        // when a node exists, use-visual-element.ts:149-161).
        if (!(element && visualElement && isLoaded === 'mounting')) return
        markMotionMounted()

        pwLog('[motion] main effect running', {
            effectiveAnimate: !!effectiveAnimate,
            effectiveInitialProp,
            resolvedAnimate,
            initialKeyframes,
            hasInitialKeyframes: isNotEmpty(initialKeyframes)
        })

        if (effectiveAnimate) {
            if (effectiveInitialProp === false && resolvedAnimate) {
                // `initial={false}`: `blockInitialAnimation` is set and
                // `makeLatestValues` seeded from `animate`'s last keyframe, so the
                // element already renders at the target and nothing should move.
                //
                // The pass still has to RUN, though. `animateChanges` owns an
                // `isInitialRender` flag and swallows the first pass when
                // `props.initial === false` (animation-state.mjs:318-325); if we
                // skip that pass entirely the flag stays true, and the first REAL
                // variant change gets swallowed instead — the element records the
                // new target in `prevResolvedValues` and never animates to it.
                pwLog('[motion] path: initial=false, priming animationState at target')
                dataPath = 5
                isLoaded = 'ready'
                runAnimation()
            } else if (isNotEmpty(initialKeyframes)) {
                const canHandoffOptimizedAppear = hasOptimizedAppearAnimation(optimizedAppearId)
                if (canHandoffOptimizedAppear) {
                    pwLog('[motion] path: optimized appear handoff')
                    dataPath = 6
                    isLoaded = 'initial'
                    // Install Motion's browser bridge before the first
                    // animationState pass. Accelerated opacity/transform values
                    // adopt the compositor animation's start time, while
                    // non-accelerated values (for example filter) start normally.
                    // This also gives a later exit a live MotionValue animation to
                    // interrupt from its current frame.
                    prepareOptimizedAppearHandoff()
                    runAnimation()
                    queueMicrotask(() => {
                        completeOptimizedAppearHandoff(optimizedAppearId)
                    })
                    isLoaded = 'ready'
                    return
                }
                pwLog('[motion] path: has initialKeyframes, will animate to target')

                // The synchronous dash-attribute seed that used to live here is
                // gone. Three things now cover the mount flash it guarded against,
                // all of them earlier than it was:
                //   1. `svgFirstRenderAttrs` in `derivedAttrs` emits `pathLength`/
                //      `stroke-dasharray` (and `stroke-dashoffset` with a
                //      `pathOffset`) on the FIRST (and server) paint;
                //   2. the node's dash writer writes the same attributes from the
                //      seeded `latestValues` on its first render;
                //   3. the `visibility:hidden` hold in `inlineStyleBaseWithHolds`
                //      covers the `mounting` window regardless.

                // Expose 'initial': the seeded render already put the from-state on
                // the element, and this drops the pathLength visibility hold.
                isLoaded = 'initial'
                dataPath = 1

                // rAF expects a void return; an async callback hands it a Promise
                // nothing can await. Name the work and mark it fire-and-forget.
                const runEnterAnimation = async () => {
                    if (isPlaywright) {
                        await sleep(10)
                    }
                    // The rAF (and Playwright's diagnostic delay above) leaves
                    // a window where an owned child can begin exiting before its
                    // enter pass starts. Never let that stale enter retarget and
                    // cancel the live exit. Mark the mount pass handled so a
                    // later re-entry/prop update follows the normal update path.
                    if (presenceChildContext?.isPresent === false) {
                        pwLog('[motion] RAF: skip enter after exit started')
                        firstAnimatePassDone = true
                        isLoaded = 'ready'
                        return
                    }
                    pwLog('[motion] RAF: promoting to ready and running animation')

                    const wasDeferred = runAnimation()

                    // If the enter was deferred (wait mode) the unblock callback
                    // flips `isLoaded`; otherwise promote on the next frame.
                    if (!wasDeferred) {
                        requestAnimationFrame(() => {
                            isLoaded = 'ready'
                        })
                    }
                }
                requestAnimationFrame(() => void runEnterAnimation())
            } else {
                pwLog('[motion] path: no initialKeyframes, skip to ready')
                dataPath = 2
                isLoaded = 'ready'
                runAnimation()
            }
        } else if (isNotEmpty(initialKeyframes)) {
            // `initial` with no `animate`: the seeded render already applied it, so
            // there is nothing to write and nothing to animate.
            //
            // The first pass must actually RUN, not just be marked done. It is a
            // no-op animation-wise, but `animateChanges` flips its own private
            // `isInitialRender`, and while that stays true motion-dom swallows the
            // next pass whenever `props.initial === props.animate`
            // (animation-state.mjs:318-325) — which is trivially true for a node
            // with neither. Marking without running left gesture `setActive` calls
            // firing with `animState.whileHover === true` and NO animation
            // (measured on hover-velocity-continuity: latestValues stayed {}).
            runAnimation()
            dataPath = 3
            isLoaded = 'initial'
            // rAF expects a void return; see above.
            const promoteToReady = async () => {
                if (isPlaywright) {
                    await sleep(10)
                }
                isLoaded = 'ready'
            }
            requestAnimationFrame(() => void promoteToReady())
        } else {
            // Nothing to animate on mount, but the first pass must still RUN so
            // `isInitialRender` flips (see the dataPath 3 note above).
            runAnimation()
            dataPath = 4
            isLoaded = 'ready'
        }
    })
</script>

<!-- Keep each appear block adjacent to its element: separating whitespace becomes consumer text. -->
{#if isVoidTag}
    {#if isSVGTag(String(tag))}
        <svelte:element
            this={renderTag}
            bind:this={element}
            xmlns={SVG_NAMESPACE}
            {...derivedAttrs}
        />{#if renderedOptimizedAppearScript}
            <!-- trunk-ignore(eslint/svelte/no-at-html-tags): optimized appear emits a JSON-escaped SSR bootstrap script, not user-authored HTML. -->
            {@html renderedOptimizedAppearScript}
        {/if}
    {:else}
        <svelte:element
            this={tag}
            bind:this={element}
            {...derivedAttrs}
        />{#if renderedOptimizedAppearScript}
            <!-- trunk-ignore(eslint/svelte/no-at-html-tags): optimized appear emits a JSON-escaped SSR bootstrap script, not user-authored HTML. -->
            {@html renderedOptimizedAppearScript}
        {/if}
    {/if}
{:else if isSVGTag(String(tag))}
    <svelte:element this={renderTag} bind:this={element} xmlns={SVG_NAMESPACE} {...derivedAttrs}>
        {#if motionValueChild}
            {motionValueChildText ?? motionValueChildInitialText}
        {:else}
            {@render children?.()}
        {/if}
    </svelte:element>{#if renderedOptimizedAppearScript}
        <!-- trunk-ignore(eslint/svelte/no-at-html-tags): optimized appear emits a JSON-escaped SSR bootstrap script, not user-authored HTML. -->
        {@html renderedOptimizedAppearScript}
    {/if}
{:else}
    <svelte:element this={tag} bind:this={element} {...derivedAttrs}>
        {#if motionValueChild}
            {motionValueChildText ?? motionValueChildInitialText}
        {:else}
            {@render children?.()}
        {/if}
    </svelte:element>{#if renderedOptimizedAppearScript}
        <!-- trunk-ignore(eslint/svelte/no-at-html-tags): optimized appear emits a JSON-escaped SSR bootstrap script, not user-authored HTML. -->
        {@html renderedOptimizedAppearScript}
    {/if}
{/if}
