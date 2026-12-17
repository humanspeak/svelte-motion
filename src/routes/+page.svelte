<script lang="ts">
    import { resolve } from '$app/paths'
    import { PersistedState } from 'runed'

    let debug = new PersistedState('debug', false)

    let searchParams = $derived(debug.current ? '?@isPlaywright=true' : '')
</script>

<div class="mx-auto max-w-5xl px-4 py-8">
    <h1 class="mb-6 text-2xl font-semibold">@humanspeak/svelte-motion — Demos</h1>
    <button
        class="btn inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 active:bg-blue-700"
        onclick={() => {
            debug.current = !debug.current
        }}
    >
        {debug.current ? 'Debug Mode: On' : 'Debug Mode: Off'}
    </button>
    <div class="grid grid-cols-1 gap-8 md:grid-cols-2">
        <div>
            <h2 class="mb-3 text-xl font-medium">Motion</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a href={resolve('/tests/exact-text') + searchParams}
                        >Exact text preservation (#498)</a
                    >
                </li>
                <li>
                    <a
                        class="font-semibold text-amber-300 hover:underline"
                        href={resolve('/tests/ve-signoff') + searchParams}
                    >
                        VisualElement core — sign-off tour (#449)
                    </a>
                </li>
                <li>
                    <a
                        class="font-semibold text-orange-300 hover:underline"
                        href={resolve('/tests/drag-signoff') + searchParams}
                    >
                        Drag single-writer — sign-off tour (#449 follow-up)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/lazy-motion/basic') + searchParams}
                    >
                        LazyMotion — basic m.div
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/lazy-motion/feature-bundles') + searchParams}
                    >
                        LazyMotion — feature bundles
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/lazy-motion/dom-drag-layout') + searchParams}
                    >
                        LazyMotion — domDrag and domLayout bundles (Motion 15)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/lazy-motion/async') + searchParams}
                    >
                        LazyMotion — async features
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/lazy-motion/async-motion-value') + searchParams}
                    >
                        LazyMotion — a motion value changed before features load
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/lazy-motion/reorder-m') + searchParams}
                    >
                        LazyMotion — Reorder from the m entry (#2232)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/lazy-motion/reorder-strict') + searchParams}
                    >
                        LazyMotion — main Reorder in strict mode (#2094)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/lazy-motion/m-controls') + searchParams}
                    >
                        LazyMotion — useAnimationControls from the m entry
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/lazy-motion/featureless-m') + searchParams}
                    >
                        LazyMotion — m without features
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/lazy-motion/featureless-m-presence') + searchParams}
                    >
                        LazyMotion — featureless m in AnimatePresence
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/lazy-motion/featureless-m-props') + searchParams}
                    >
                        LazyMotion — featureless m tabindex, style and pathLength
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/enter-animation') + searchParams}
                    >
                        Enter Animation
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/html-content') + searchParams}
                    >
                        HTML Content (0→100)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/accelerated-remount') + searchParams}
                    >
                        Remount during an accelerated animation (#4027)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion-value-children') + searchParams}
                    >
                        MotionValue children
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/object-style-motion-values') + searchParams}
                    >
                        Object style MotionValues
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/transform-template') + searchParams}
                    >
                        transformTemplate
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/arc/keyframes') + searchParams}
                    >
                        arc() — transition.path keyframes
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/arc/use-animate') + searchParams}
                    >
                        arc() — via useAnimate() on a plain element (Motion 14.5)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/layout-enabled-after-mount') + searchParams}
                    >
                        layout enabled after mount (Motion 14.5)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/transform-template/stop') + searchParams}
                    >
                        transformTemplate — controls.stop() freeze (#402)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/transform-template/optimized-appear') + searchParams}
                    >
                        transformTemplate — optimized appear suppression (#402)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/conic-gradient') + searchParams}
                    >
                        useTransform (conic gradient / compute form)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/ai-gradient-card') + searchParams}
                    >
                        useMotionTemplate (AI gradient card / animated conic)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/ai-glow-border') + searchParams}
                    >
                        AI glow border (wavy Apple Intelligence ring / SVG filter MotionValues)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/will-change') + searchParams}
                    >
                        useWillChange
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/use-transform/scroll-accelerate') + searchParams}
                    >
                        useTransform scroll acceleration (compositor-driven scroll fades)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/use-scroll/view-timeline-offsets') + searchParams}
                    >
                        useScroll ViewTimeline offsets (element vs page offsets)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/use-scroll/scroll-length') + searchParams}
                    >
                        useScroll scrollXLength / scrollYLength (distance from the end)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/use-scroll/horizontal-target') + searchParams}
                    >
                        useScroll horizontal container + target (#2546)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/use-scroll/horizontal-target/reporter') +
                            searchParams}
                    >
                        useScroll horizontal container + target (#2546) reporter page
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-dependency') + searchParams}
                    >
                        layoutDependency
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/measure-state') + searchParams}
                    >
                        onLayoutMeasure writing $state
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/body-scroll-lock') + searchParams}
                    >
                        Layout — fixed-body scroll lock (Motion 15.0.3)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/aspect-ratio') + searchParams}
                    >
                        Aspect Ratio
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/hover-and-tap') + searchParams}
                    >
                        Hover + Tap
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/hover-authored-transforms') + searchParams}
                    >
                        Hover: whileHover over authored transforms
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/transform-page-point/pan') + searchParams}
                    >
                        MotionConfig transformPagePoint — pan
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/pan-window-scroll') + searchParams}
                    >
                        Pan: window scroll during a held pan
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/rapid-tap') + searchParams}
                    >
                        Rapid Tap (spring runaway guard)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/tap-options') + searchParams}
                    >
                        Tap options: double tap, long press, repeat
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/gesture-prop-change') + searchParams}
                    >
                        Gesture props changed mid-gesture
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/gesture-callback-args') + searchParams}
                    >
                        Gesture callback arguments (event, info, entry)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/fx-prop') + searchParams}
                    >
                        fx prop: renders an fx attribute (Motion 14.14)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/spring-velocity') + searchParams}
                    >
                        Spring velocity through an interrupt (Motion 14.12)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/while-focus') + searchParams}
                    >
                        While Focus
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/while-in-view') + searchParams}
                    >
                        While In View
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/while-string-variants') + searchParams}
                    >
                        whileX — variant string keys
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/keyframes') + searchParams}
                    >
                        Keyframes (shape + scale)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/initial-false') + searchParams}
                    >
                        initial={'{false}'}
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/svg-path-length') + searchParams}
                    >
                        SVG Path Length
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/transition-mixer') + searchParams}
                    >
                        transition.mixer (SVG path morph)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/animate-transform-persist') + searchParams}
                    >
                        Transform persistence (#377)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/waapi-color-interrupt') + searchParams}
                    >
                        Interrupted backgroundColor animation
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/optimized-appear') + searchParams}
                    >
                        Optimized appear animations
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/transition-out/mount') + searchParams}
                    >
                        transition.out — mount (#1725)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/transition-out/gestures') + searchParams}
                    >
                        transition.out — gestures (#1725)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/optimized-appear/initial-out') + searchParams}
                    >
                        Optimized appear — initial transition.out (#1725)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/armed-buttons/archive') + searchParams}
                    >
                        Armed buttons — archive confirm
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/armed-buttons/delete-wait') + searchParams}
                    >
                        Armed buttons — delete wait
                    </a>
                </li>
            </ul>
        </div>
        <div>
            <h2 class="mb-3 text-xl font-medium">Vanilla Values</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/transform-page-point/drag') + searchParams}
                    >
                        MotionConfig transformPagePoint — drag
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/vanilla-values') + searchParams}
                    >
                        Vanilla motion values (styleEffect, toMotionValue, no components)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/effects/custom-effect') + searchParams}
                    >
                        Custom effects (createEffect + animate.addEffect on a canvas dial)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/effects/three') + searchParams}
                    >
                        Three.js effect (animate(mesh) + shader uniform via threeEffect)
                    </a>
                </li>
            </ul>
        </div>
        <div>
            <h2 class="mb-3 text-xl font-medium">View Transitions</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/view/basic') + searchParams}
                    >
                        animateView Basic (root crossfade)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/view/shared-element') + searchParams}
                    >
                        animateView Shared Element (thumb → hero morph)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/view/filter-gallery') + searchParams}
                    >
                        animateView Filter Gallery (enter/exit)
                    </a>
                </li>
            </ul>
        </div>
        <div>
            <h2 class="mb-3 text-xl font-medium">animateLayout (vanilla layout)</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-layout/toggle') + searchParams}
                    >
                        animateLayout Toggle (data-layout knobs, scope, async update)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-layout/shared') + searchParams}
                    >
                        animateLayout Shared Underline (data-layout-id handoff)
                    </a>
                </li>
            </ul>
        </div>
        <div>
            <h2 class="mb-3 text-xl font-medium">scopeMotion (Motion 14.5)</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/scope-motion/basic') + searchParams}
                    >
                        useScopeMotion Basic (default transition, gestures, stop / cancel / refresh)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/scope-motion/media') + searchParams}
                    >
                        useScopeMotion Media (matchMedia breakpoints refresh the scope)
                    </a>
                </li>
            </ul>
        </div>
        <div>
            <h2 class="mb-3 text-xl font-medium">Independent transforms (Motion 14.2)</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/independent-transforms/basic') + searchParams}
                    >
                        Accelerated independent transforms (parity)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/independent-transforms/layout-idle') + searchParams}
                    >
                        Layout elements stay accelerated at rest
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/independent-transforms/layout-measure') +
                            searchParams}
                    >
                        Accelerated x + layout width change
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/independent-transforms/layout-mount-ready') +
                            searchParams}
                    >
                        Layout changes during the enter frames
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/independent-transforms/layout-toggle') + searchParams}
                    >
                        Re-enabling layout / layoutId is a mount
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/independent-transforms/layout-user-transform') +
                            searchParams}
                    >
                        Layout keeps user transform animations
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/independent-transforms/layout-hydration') +
                            searchParams}
                    >
                        Layout change right after hydration
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/independent-transforms/layout-sibling-rotating-3d') +
                            searchParams}
                    >
                        Looping rotation vs a sibling's layout update (#4022)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/independent-transforms/layout-ancestor-rotating-3d') +
                            searchParams}
                    >
                        Rotating ancestor vs a child's layout update (#4022)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/independent-transforms/speed-change') + searchParams}
                    >
                        Changing an accelerated animation's speed
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/on-update') + searchParams}
                    >
                        onUpdate prop (main thread + latest values)
                    </a>
                </li>
            </ul>
        </div>
        <div>
            <h2 class="mb-3 text-xl font-medium">Reorder</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/basic') + searchParams}
                    >
                        Reorder Basic (motion.dev parity)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/deferred') + searchParams}
                    >
                        Reorder Deferred (no duplicate onReorder, Motion 13.4.5)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/axis-x') + searchParams}
                    >
                        Reorder Axis X
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/axis-auto') + searchParams}
                    >
                        Reorder Automatic Axis Detection
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/grid') + searchParams}
                    >
                        Reorder Wrapped Grid (XY)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/rtl') + searchParams}
                    >
                        Reorder RTL
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/siblings-flip') + searchParams}
                    >
                        Reorder Siblings FLIP (live drag)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/custom-drag') + searchParams}
                    >
                        Reorder Custom Drag (both axes)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/scrollable') + searchParams}
                    >
                        Reorder in Scrollable Container (layoutScroll + auto-scroll)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/page-scroll') + searchParams}
                    >
                        Reorder with Window Scroll (below the fold)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/click-after-drag') + searchParams}
                    >
                        Reorder click after drag (#2682)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/wrap-axis-x') + searchParams}
                    >
                        Reorder wrapping axis="x" group, no stray translateY (#2255)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/keyboard') + searchParams}
                    >
                        Reorder keyboard (Space / arrows / Escape, #2658)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/keyboard-grid') + searchParams}
                    >
                        Reorder keyboard in a grid (one tab stop, rows as drawn, Motion 14.9)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/ref-constraints-scroll') + searchParams}
                    >
                        Reorder: ref dragConstraints in a scrolled layoutScroll group (#2024)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/board') + searchParams}
                    >
                        Reorder: Board, drag items between groups (Motion 14.10)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reorder/immutable-values') + searchParams}
                    >
                        Reorder: replaced value objects stay focusable and reorderable
                    </a>
                </li>
            </ul>
        </div>
        <div>
            <h2 class="mb-3 text-xl font-medium">Pinch (Motion 14.11)</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/pinch/vanilla') + searchParams}
                    >
                        Vanilla pinch()
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/pinch/prop') + searchParams}
                    >
                        pinch prop, whilePinch and pinchFeatures
                    </a>
                </li>
            </ul>
        </div>
        <div>
            <h2 class="mb-3 text-xl font-medium">Drag</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/basic') + searchParams}
                    >
                        Basic Drag
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/axis-x') + searchParams}
                    >
                        Drag Axis X
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/axis-y') + searchParams}
                    >
                        Drag Axis Y
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/constraints-ref') + searchParams}
                    >
                        Drag Constraints (ref)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/motion-dev-constraints') + searchParams}
                    >
                        Drag Constraints (Motion.dev parity)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/elastic') + searchParams}
                    >
                        Drag Elastic
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/momentum') + searchParams}
                    >
                        Drag Momentum
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/controls') + searchParams}
                    >
                        Drag Controls
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/lock-direction') + searchParams}
                    >
                        Drag: Lock Direction
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/snap-to-origin') + searchParams}
                    >
                        Drag: Snap To Origin
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/settle-cancel') + searchParams}
                    >
                        Drag: Release Cancel
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/brutalist-stage') + searchParams}
                    >
                        Drag: Brutalist Stage (docs FIG-002 repro)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/while-drag-transforms') + searchParams}
                    >
                        Drag: whileDrag transform composition
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/hover-during-glide') + searchParams}
                    >
                        Drag: hover during the momentum glide
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/axis-handoff') + searchParams}
                    >
                        Drag: axis ownership handoff (start + release)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/release-before-frame') + searchParams}
                    >
                        Drag: final pointermove in the same frame as release
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/vanilla') + searchParams}
                    >
                        Drag: vanilla drag() on plain elements (+ motion.* moves once)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/window-scroll-hold') + searchParams}
                    >
                        Drag: window scroll during a held drag
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/css-variable-origin') + searchParams}
                    >
                        Drag: start from a var() / % motion value
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/disable-from-ondrag') + searchParams}
                    >
                        Drag: turn drag off from onDrag (#2248)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/flick-from-standstill') + searchParams}
                    >
                        Drag: fast flick from a standstill keeps its velocity (#1747)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/ref-constraints-shift') + searchParams}
                    >
                        Drag: ref constraints hold when the page moves both boxes
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/release-animate-variants') + searchParams}
                    >
                        Drag: release doesn't fire onAnimationComplete per animate label (#1831)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/point-constraint') + searchParams}
                    >
                        Drag: function dragConstraints with getProps() (Motion 14.10)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/second-pointer') + searchParams}
                    >
                        Drag — a second pointer (Motion 15.0.3)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/drag/vanilla-release') + searchParams}
                    >
                        Drag — vanilla drag() release (Motion 15.0.3)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/mobile-drawer') + searchParams}
                    >
                        Drag Close Drawer (mobile drawer)
                    </a>
                </li>
            </ul>
        </div>
        <div>
            <h2 class="mb-3 text-xl font-medium">AnimatePresence</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/basic') + searchParams}
                    >
                        Basic (enter + exit)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/document-scroll') + searchParams}
                    >
                        Document scroll exit clone
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/nested-keys') + searchParams}
                    >
                        Nested Keys (no key required)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/modes') + searchParams}
                    >
                        Modes (sync/wait/popLayout)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/layout-button') + searchParams}
                    >
                        Layout button content swap
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/custom') + searchParams}
                    >
                        AnimatePresence custom
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/clone-fidelity') + searchParams}
                    >
                        Clone fidelity (PresenceChild, a11y, media)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/clone-parent-styles') + searchParams}
                    >
                        Clone keeps parent-dependent styles
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/owned-child') + searchParams}
                    >
                        Clone vs owned child (real-node exit)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/owned-pop-layout') + searchParams}
                    >
                        popLayout with an owned child (siblings reflow immediately)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/pop-layout-container-move') +
                            searchParams}
                    >
                        popLayout when popping moves the container (#2348)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/pop-layout-scroll-siblings') +
                            searchParams}
                    >
                        Layout siblings around exits in scroll containers (plan 015a/b)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/pop-layout-playground') +
                            searchParams}
                    >
                        popLayout playground (#2348)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/boundary-teardown') + searchParams}
                    >
                        Boundary teardown and navigation
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/mode-switch') + searchParams}
                    >
                        Runtime mode switch
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/clone-typography') + searchParams}
                    >
                        Exit typography and inheritance
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/grid-exit') + searchParams}
                    >
                        Grid exit (siblings hold slots)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/add-during-exit') + searchParams}
                    >
                        Add during exit (child added as an exit completes)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/wait-exit-key-change') +
                            searchParams}
                    >
                        Wait exit completion (latest requested key remains)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animate-presence/key-change-in-place') + searchParams}
                    >
                        In-place key change during a key transition
                    </a>
                </li>
            </ul>
        </div>
        <div>
            <h2 class="mb-3 text-xl font-medium">Variants</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/variants/stagger-interrupt') + searchParams}
                    >
                        Stagger interrupt
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/variants/dynamic-custom') + searchParams}
                    >
                        Dynamic custom
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/variants/notifications-stack') + searchParams}
                    >
                        Notifications stack
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/variants/inherit-false') + searchParams}
                    >
                        Variants: inherit={'{false}'}
                    </a>
                </li>
            </ul>
        </div>
        <div>
            <h2 class="mb-3 text-xl font-medium">Layout</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id') + searchParams}
                    >
                        layoutId (shared layout)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/arc/layout') + searchParams}
                    >
                        arc() — layout / layoutId path
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/scrolled') + searchParams}
                    >
                        layoutId — scrolled-page handoff (plain {'{#if}'} + AnimatePresence)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/card-switch') + searchParams}
                    >
                        layoutId — an open card that switches item still exits (#4042)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/read-budget') + searchParams}
                    >
                        layoutId — idle read budget and handoff after a layout shift
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/shift-swap') + searchParams}
                    >
                        layoutId — same-update shift + swap starts from the painted position
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/scale-handoff') + searchParams}
                    >
                        layoutId — shared element animating scale never overshoots (#2284)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/takeover-initial') + searchParams}
                    >
                        layoutId — a takeover doesn't replay its initial entrance (#2362)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/change-after-mount') + searchParams}
                    >
                        layoutId — changed after mount is honoured (#1411)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/move-to-sibling') + searchParams}
                    >
                        layoutId — moved to a sibling keeps it visible (#1411)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/tabs') + searchParams}
                    >
                        layoutId — tabs highlight moves between mounted elements (#1411)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/takeover') + searchParams}
                    >
                        layoutId — taking an on-screen element's id takes over instantly (#1411)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/open-change') + searchParams}
                    >
                        layoutId — changing an open card's id switches it instantly (#1411)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/presence-crossfade') + searchParams}
                    >
                        layoutId + AnimatePresence — an exiting element crossfades into the new one
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/exit-complete-once') + searchParams}
                    >
                        layoutId + AnimatePresence — onExitComplete fires once per exit (#3233)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/lightbox-crossfade') + searchParams}
                    >
                        layoutId + AnimatePresence — lightbox closes back into its gallery item
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/nested-crossfade') + searchParams}
                    >
                        layoutId + AnimatePresence — nested shared children of an exiting direct
                        child
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/exit-rerender') + searchParams}
                    >
                        LayoutId — exit with a re-render mid-animation (Motion 15.0.3)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/default-transition') + searchParams}
                    >
                        Default layout transition (0.45 s, upstream parity)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/scroll') + searchParams}
                    >
                        layoutScroll — single container
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/nested-scroll') + searchParams}
                    >
                        layoutScroll — nested containers
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/group') + searchParams}
                    >
                        LayoutGroup — scoped layoutId
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/layout-group') + searchParams}
                    >
                        LayoutGroup inherit="id" — button glides with its row when a sibling resizes
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/layout-group-interrupt') + searchParams}
                    >
                        LayoutGroup inherit="id" — interrupted slide keeps its offset from the row
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/layout-group-unmount') + searchParams}
                    >
                        LayoutGroup — removing a box animates its sibling into the gap
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/layout-group-unmount-list') + searchParams}
                    >
                        LayoutGroup — list sibling stays put when a neighbour is removed
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/layout-group-presence') + searchParams}
                    >
                        LayoutGroup + AnimatePresence — sibling holds still during the exit, then
                        glides into the gap once
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/relative-children') + searchParams}
                    >
                        LayoutGroup — relative children follow a re-laid-out parent
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/transform-origin-at-rest') + searchParams}
                    >
                        layout — transform-origin stays at the centre at rest
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-root') + searchParams}
                    >
                        layoutRoot — shared layoutId animates relative to its layout root (#1935)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-root/anchor') + searchParams}
                    >
                        layoutAnchor — a centered child stays centered while its parent resizes
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/overdamped-spring') + searchParams}
                    >
                        Slow overdamped spring layout animation (#1207)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/reflow-mid-animation') + searchParams}
                    >
                        layout — a reflow mid animation keeps sliding from the painted box
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout/velocity') + searchParams}
                    >
                        Layout velocity: an interrupted spring keeps its speed (Motion 14.13)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/layout-id/throw') + searchParams}
                    >
                        layoutId: a thrown card hands its velocity on (Motion 14.13)
                    </a>
                </li>
            </ul>
        </div>
        <div>
            <h2 class="mb-3 text-xl font-medium">SVG</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/svg/namespace') + searchParams}
                    >
                        SVG Namespace Test
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/svg/motion-value-attributes') + searchParams}
                    >
                        SVG MotionValue Attributes
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/svg/unresolved-origin') + searchParams}
                    >
                        SVG unresolved animation origins
                    </a>
                </li>
            </ul>
        </div>
        <div>
            <h2 class="mb-3 text-xl font-medium">Utilities</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/useAnimate') + searchParams}
                    >
                        useAnimate
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/useAnimate/timeline') + searchParams}
                    >
                        useAnimate — timelines (Motion 14.7)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion-reexports') + searchParams}
                    >
                        Motion re-exports — createScopedAnimate, inertia, animateMini,
                        resolveElements
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animation-controls') + searchParams}
                    >
                        useAnimationControls
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion/controls-definition') + searchParams}
                    >
                        useAnimationControls — full definition &amp; dynamic variants
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/animation-frame') + searchParams}
                    >
                        useAnimationFrame
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/cycle') + searchParams}
                    >
                        useCycle
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/inView') + searchParams}
                    >
                        useInView
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/inView/element-after-mount') + searchParams}
                    >
                        useInView: element rendered after mount
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/use-presence') + searchParams}
                    >
                        usePresence
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/use-presence-data') + searchParams}
                    >
                        usePresenceData
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reduced-motion') + searchParams}
                    >
                        useReducedMotion
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion-config-reduced-motion') + searchParams}
                    >
                        MotionConfig.reducedMotion
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion-config-skip-animations') + searchParams}
                    >
                        MotionConfig.skipAnimations
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion-config-is-valid-prop') + searchParams}
                    >
                        MotionConfig.isValidProp
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/motion-config-nonce') + searchParams}
                    >
                        MotionConfig.nonce
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/reactive-style') + searchParams}
                    >
                        styleString (Reactive Styles)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/style-string-declarations') + searchParams}
                    >
                        styleString declarations (data URIs, fallbacks)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/use-spring') + searchParams}
                    >
                        useSpring
                    </a>
                </li>
            </ul>
        </div>
        <div>
            <h2 class="mb-3 text-xl font-medium">Random</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/random/shiny-button') + searchParams}
                    >
                        Shiny Button
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/random/fancy-like-button') + searchParams}
                    >
                        Fancy Like Button
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/random/hover-opacity') + searchParams}
                    >
                        Hover Opacity
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/random/animated-border-gradient') + searchParams}
                    >
                        Animated Border Gradient
                    </a>
                </li>
            </ul>
        </div>
        <div>
            <h2 class="mb-3 text-xl font-medium">Projection (#379)</h2>
            <ul class="list-disc space-y-2 pl-5">
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/projection/sibling-swap') + searchParams}
                    >
                        Sibling swap (didUpdate delta)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/projection/nested-ancestor') + searchParams}
                    >
                        Nested ancestor (zeroing correctness)
                    </a>
                </li>
                <li>
                    <a
                        class="text-blue-300 hover:underline"
                        href={resolve('/tests/projection/scroll-during-layout') + searchParams}
                    >
                        Scroll during layout (#437 characterization)
                    </a>
                </li>
            </ul>
        </div>
    </div>
</div>
