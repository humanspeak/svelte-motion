<script lang="ts">
    import { motion, motionValue } from '$lib'

    /**
     * Written as an inline `cx` STYLE by the SVGVisualElement (Motion 15 styles
     * every value with a CSS property). The same MotionValue also drives `x2`
     * on the chart line, which has no CSS property and stays an attribute.
     */
    const cx = motionValue(40)

    /** Kebab-cased — the spelling a Svelte author actually writes. */
    const strokeWidth = motionValue(4)

    /** The ring sweeps by shrinking its `stroke-dashoffset` (an inline style). */
    const RING_CIRCUMFERENCE = 2 * Math.PI * 30
    const dashOffset = motionValue(RING_CIRCUMFERENCE * 0.35)

    /** Rendered as the `x` / `y` attributes on the rect (attr-prefixed to avoid the transform channel). */
    const attrX = motionValue(10)
    const attrY = motionValue(10)

    /**
     * `scale` is not a presentation attribute on shape elements —
     * writing it to a rect is inert, which is upstream's behavior too. It is a real
     * attribute on `<feDisplacementMap>`, where it drives the warp below.
     *
     * `attrScale` exists because a plain `scale` prop would collide with the CSS
     * transform channel that Motion already owns.
     */
    const attrScale = motionValue(12)

    /**
     * CamelCase filter key. `stdDeviation` is claimed via
     * motion-dom's `camelCaseAttributes`, not our hand-written allowlist — an
     * unclaimed key would render `stdDeviation="[object Object]"`.
     */
    const blurStdDeviation = motionValue(2)
    const boundFill = motionValue('#ef4444')
    const boundStroke = motionValue('#f8fafc')
    const boundOpacity = motionValue(1)
    const boundTransform = motionValue('translateX(0px)')

    // Buttons (used by e2e) and sliders both drive the same MotionValues.
    const bumpCx = () => cx.set(Math.min(280, cx.get() + 20))
    const bumpStrokeWidth = () => strokeWidth.set(Math.min(20, strokeWidth.get() + 3))
    const advanceProgress = () => dashOffset.set(Math.max(0, dashOffset.get() - 40))
    const bumpAttrX = () => attrX.set(Math.min(240, attrX.get() + 15))
    const updateArbitraryProps = () => {
        boundFill.set('#a855f7')
        boundStroke.set('#facc15')
        boundOpacity.set(0.5)
        boundTransform.set('translateX(24px)')
    }

    const reset = () => {
        cx.set(40)
        circleShift.set(0)
        strokeWidth.set(4)
        dashOffset.set(RING_CIRCUMFERENCE * 0.35)
        attrX.set(10)
        attrY.set(10)
        attrScale.set(12)
        blurStdDeviation.set(2)
        boundFill.set('#ef4444')
        boundStroke.set('#f8fafc')
        boundOpacity.set(1)
        boundTransform.set('translateX(0px)')
    }

    /** Toggle: unmount/remount the whole SVG to exercise subscription teardown. */
    let mounted = $state(true)

    /**
     * Toggle: force an unrelated Svelte re-render (a class change). The attribute
     * spread must not clobber a value the SVGVisualElement owns.
     */
    let highlight = $state(false)

    /**
     * Toggle: change an UNRELATED inline style on the bound circle. Svelte
     * rewrites the whole `style` attribute (`cssText`), and under Motion 15 the
     * bound `cx` lives in inline style, so the rewrite must carry it along.
     */
    let circleStyleNudged = $state(false)

    /**
     * A transform bound through the circle's object-form `style`. Changing it
     * rewrites the style attribute WITHOUT a props commit, so the node does not
     * re-render every key afterwards: whatever the declarative slot leaves out
     * stays erased.
     */
    const circleShift = motionValue(0)
    const shiftCircle = () => circleShift.set(circleShift.get() === 0 ? 8 : 0)

    /** Motion 13 fix: accelerated SVG styles must commit exact final values. */
    let svgHidden = $state(false)
    let acceleratedOpacity = $state('1')
    let acceleratedTransform = $state('none')
    let acceleratedFill = $state('rgb(34, 197, 94)')

    /** Samples the actual DOM result so manual review sees what the browser committed. */
    $effect(() => {
        let raf = 0
        const sample = () => {
            const element = document.querySelector('[data-testid="accelerated-svg"]')
            if (element) {
                const style = getComputedStyle(element)
                acceleratedOpacity = style.opacity
                acceleratedTransform = style.transform
                acceleratedFill = style.fill
            }
            raf = requestAnimationFrame(sample)
        }
        sample()
        return () => cancelAnimationFrame(raf)
    })

    /** Live readout of both DOM channels, sampled every frame. */
    type Row = { label: string; prop: string; channel: string; attr: string; style: string }
    let rows = $state<Row[]>([])

    const WATCHED: { testid: string; label: string; prop: string; channel: string }[] = [
        { testid: 'arbitrary-mv-svg', label: 'rect (bound)', prop: 'fill', channel: 'style' },
        {
            testid: 'arbitrary-mv-svg',
            label: 'rect (bound)',
            prop: 'stroke',
            channel: 'style'
        },
        {
            testid: 'arbitrary-mv-svg',
            label: 'rect (bound)',
            prop: 'opacity',
            channel: 'style'
        },
        {
            testid: 'arbitrary-mv-svg',
            label: 'rect (bound)',
            prop: 'transform',
            channel: 'style'
        },
        { testid: 'mv-circle', label: 'circle (bound)', prop: 'cx', channel: 'style' },
        { testid: 'static-circle', label: 'circle (plain 5)', prop: 'cx', channel: 'attribute' },
        { testid: 'kebab-circle', label: 'circle', prop: 'stroke-width', channel: 'style' },
        { testid: 'progress-ring', label: 'ring', prop: 'stroke-dashoffset', channel: 'style' },
        { testid: 'chart-line', label: 'line', prop: 'x2', channel: 'attribute' },
        { testid: 'attr-rect', label: 'rect (attrX)', prop: 'x', channel: 'attribute' },
        { testid: 'attr-rect', label: 'rect (attrY)', prop: 'y', channel: 'attribute' },
        {
            testid: 'attr-rect',
            label: 'rect (attrScale) — inert',
            prop: 'scale',
            channel: 'attribute'
        },
        {
            testid: 'displacement-map',
            label: 'feDisplacementMap (attrScale)',
            prop: 'scale',
            channel: 'attribute'
        },
        {
            testid: 'blur-filter',
            label: 'feGaussianBlur',
            prop: 'stdDeviation',
            channel: 'attribute'
        }
    ]

    $effect(() => {
        let raf = 0
        const tick = () => {
            rows = WATCHED.map(({ testid, label, prop, channel }) => {
                const el = document.querySelector(`[data-testid="${testid}"]`)
                return {
                    label,
                    prop,
                    channel,
                    attr: el?.getAttribute(prop) ?? '—',
                    style: el ? getComputedStyle(el).getPropertyValue(prop) || '—' : '—'
                }
            })
            raf = requestAnimationFrame(tick)
        }
        tick()
        return () => cancelAnimationFrame(raf)
    })

    const hasObjectObject = $derived(rows.some((r) => r.attr.includes('[object Object]')))
</script>

<svelte:head>
    <title>SVG MotionValue attributes</title>
</svelte:head>

<main class="min-h-screen bg-slate-950 p-8 text-slate-100">
    <h1 class="mb-2 text-2xl font-semibold">SVG MotionValue attributes</h1>

    <div class="mb-6 max-w-3xl space-y-3 text-sm leading-relaxed text-slate-300">
        <p>
            <strong class="text-slate-100">What this page tests.</strong> Binding a
            <code class="rounded bg-slate-800 px-1">MotionValue</code> straight to an SVG
            presentation attribute — <code class="rounded bg-slate-800 px-1">cx</code>,
            <code class="rounded bg-slate-800 px-1">stroke-width</code>,
            <code class="rounded bg-slate-800 px-1">attrX</code>, or any other prop such as
            <code class="rounded bg-slate-800 px-1">fill</code> — instead of animating it. Before
            this feature the value was spread raw onto the element and rendered as the literal
            string <code class="rounded bg-slate-800 px-1">[object Object]</code>.
        </p>
        <p>
            <strong class="text-slate-100">The subtlety.</strong>
            Motion 15 writes a bound value with a CSS property (<code
                class="rounded bg-slate-800 px-1">cx</code
            >,
            <code class="rounded bg-slate-800 px-1">r</code>,
            <code class="rounded bg-slate-800 px-1">stroke-*</code>,
            <code class="rounded bg-slate-800 px-1">fill</code>) as an <em>inline style</em>, and
            everything else (<code class="rounded bg-slate-800 px-1">x2</code>,
            <code class="rounded bg-slate-800 px-1">attrX</code>,
            <code class="rounded bg-slate-800 px-1">stdDeviation</code>) as an <em>attribute</em>,
            matching React Framer Motion. Server-rendered markup carries attributes, so for a
            style-routed key the attribute keeps its first-paint value while computed style moves.
        </p>
    </div>

    <!-- Verdict banner -->
    <div
        data-testid="verdict"
        class="mb-6 inline-block rounded px-3 py-2 text-sm font-medium {hasObjectObject
            ? 'bg-red-900 text-red-100'
            : 'bg-emerald-900 text-emerald-100'}"
    >
        {hasObjectObject
            ? '✗ FAIL — [object Object] found in the DOM'
            : '✓ PASS — no [object Object] in any watched attribute'}
    </div>

    <div class="flex flex-wrap gap-8">
        <!-- Controls -->
        <section class="w-80 shrink-0 space-y-4 rounded-lg bg-slate-900 p-4">
            <h2 class="text-lg font-medium">Controls</h2>

            <label class="block text-sm">
                <span class="mb-1 flex justify-between">
                    <span>cx (and line x2)</span>
                    <span class="font-mono text-slate-400">{rows[0]?.style ?? ''}</span>
                </span>
                <input
                    data-testid="slider-cx"
                    type="range"
                    min="10"
                    max="280"
                    value="40"
                    class="w-full"
                    oninput={(e) => cx.set(Number(e.currentTarget.value))}
                />
            </label>

            <label class="block text-sm">
                <span class="mb-1 block">stroke-width (kebab-case prop)</span>
                <input
                    data-testid="slider-stroke-width"
                    type="range"
                    min="1"
                    max="20"
                    value="4"
                    class="w-full"
                    oninput={(e) => strokeWidth.set(Number(e.currentTarget.value))}
                />
            </label>

            <label class="block text-sm">
                <span class="mb-1 block">progress (stroke-dashoffset)</span>
                <input
                    data-testid="slider-progress"
                    type="range"
                    min="0"
                    max={RING_CIRCUMFERENCE}
                    value={RING_CIRCUMFERENCE * 0.35}
                    step="0.1"
                    class="w-full"
                    oninput={(e) => dashOffset.set(Number(e.currentTarget.value))}
                />
            </label>

            <label class="block text-sm">
                <span class="mb-1 block">attrX → x attribute</span>
                <input
                    data-testid="slider-attr-x"
                    type="range"
                    min="0"
                    max="240"
                    value="10"
                    class="w-full"
                    oninput={(e) => attrX.set(Number(e.currentTarget.value))}
                />
            </label>

            <label class="block text-sm">
                <span class="mb-1 block">attrY → y attribute</span>
                <input
                    data-testid="slider-attr-y"
                    type="range"
                    min="0"
                    max="70"
                    value="10"
                    class="w-full"
                    oninput={(e) => attrY.set(Number(e.currentTarget.value))}
                />
            </label>

            <label class="block text-sm">
                <span class="mb-1 block">attrScale → feDisplacementMap warp</span>
                <input
                    data-testid="slider-attr-scale"
                    type="range"
                    min="0"
                    max="40"
                    step="1"
                    value="12"
                    class="w-full"
                    oninput={(e) => attrScale.set(Number(e.currentTarget.value))}
                />
            </label>

            <label class="block text-sm">
                <span class="mb-1 block">stdDeviation → feGaussianBlur</span>
                <input
                    data-testid="slider-blur"
                    type="range"
                    min="0"
                    max="10"
                    step="1"
                    value="2"
                    class="w-full"
                    oninput={(e) => blurStdDeviation.set(Number(e.currentTarget.value))}
                />
            </label>

            <div class="grid grid-cols-2 gap-2 pt-2">
                <button
                    data-testid="bump-cx"
                    class="rounded bg-blue-600 px-2 py-1 text-sm hover:bg-blue-500"
                    onclick={bumpCx}>Bump cx</button
                >
                <button
                    data-testid="bump-stroke-width"
                    class="rounded bg-pink-600 px-2 py-1 text-sm hover:bg-pink-500"
                    onclick={bumpStrokeWidth}>Bump stroke-width</button
                >
                <button
                    data-testid="advance-progress"
                    class="rounded bg-amber-600 px-2 py-1 text-sm hover:bg-amber-500"
                    onclick={advanceProgress}>Advance progress</button
                >
                <button
                    data-testid="bump-attr-x"
                    class="rounded bg-violet-600 px-2 py-1 text-sm hover:bg-violet-500"
                    onclick={bumpAttrX}>Bump attrX</button
                >
                <button
                    data-testid="nudge-circle-style"
                    class="col-span-2 rounded bg-sky-700 px-2 py-1 text-sm hover:bg-sky-600"
                    onclick={() => (circleStyleNudged = !circleStyleNudged)}
                    >Change an unrelated style on the cx circle</button
                >
                <button
                    data-testid="shift-circle"
                    class="col-span-2 rounded bg-sky-800 px-2 py-1 text-sm hover:bg-sky-700"
                    onclick={shiftCircle}>Shift the cx circle (bound style x)</button
                >
                <button
                    data-testid="update-arbitrary-svg-values"
                    class="col-span-2 rounded bg-fuchsia-700 px-2 py-1 text-sm hover:bg-fuchsia-600"
                    onclick={updateArbitraryProps}>Update fill/stroke/opacity/transform</button
                >
                <button
                    data-testid="reset"
                    class="col-span-2 rounded bg-slate-700 px-2 py-1 text-sm hover:bg-slate-600"
                    onclick={reset}>Reset all</button
                >
                <button
                    data-testid="toggle-svg-final"
                    class="col-span-2 rounded bg-emerald-700 px-2 py-1 text-sm hover:bg-emerald-600"
                    onclick={() => (svgHidden = !svgHidden)}
                    >{svgHidden ? 'Restore SVG source' : 'Commit SVG destination'}</button
                >
            </div>

            <div class="space-y-2 border-t border-slate-700 pt-3 text-sm">
                <label class="flex items-center gap-2">
                    <input data-testid="toggle-mounted" type="checkbox" bind:checked={mounted} />
                    <span>Mounted <span class="text-slate-400">(tests teardown)</span></span>
                </label>
                <label class="flex items-center gap-2">
                    <input
                        data-testid="toggle-highlight"
                        type="checkbox"
                        bind:checked={highlight}
                    />
                    <span>
                        Force re-render
                        <span class="text-slate-400">(class change must not clobber attrs)</span>
                    </span>
                </label>
            </div>
        </section>

        <!-- Live figures -->
        <section class="space-y-6">
            {#if mounted}
                <div>
                    <h3 class="mb-1 text-sm font-medium text-slate-300">
                        Motion 13 accelerated SVG final-style commitment
                    </h3>
                    <p
                        data-testid="accelerated-svg-explainer"
                        class="mb-3 max-w-xl text-xs leading-relaxed text-slate-400"
                    >
                        Upstream fixed accelerated SVG animations that looked finished but left
                        stale inline styles behind. Launch the block: it must dock at the dashed
                        marker and promptly commit <code>opacity: 0</code> plus a 50px transform. Fill
                        changes alongside those accelerated CSS channels, as an inline style too. Restore
                        must commit the exact green, opaque source state—with no flash or stale frame.
                    </p>
                    <svg width="220" height="70" viewBox="0 0 220 70" class="rounded bg-slate-800">
                        <rect
                            data-testid="accelerated-svg-destination"
                            x={60}
                            y={15}
                            width={40}
                            height={40}
                            rx={6}
                            fill="none"
                            stroke="#a855f7"
                            stroke-width="2"
                            stroke-dasharray="5 4"
                        />
                        <motion.rect
                            data-testid="accelerated-svg"
                            x={10}
                            y={15}
                            width={40}
                            height={40}
                            rx={6}
                            fill="#22c55e"
                            initial={false}
                            animate={{
                                opacity: svgHidden ? 0 : 1,
                                transform: svgHidden ? 'translateX(50px)' : 'translateX(0px)',
                                fill: svgHidden ? '#a855f7' : '#22c55e'
                            }}
                            transition={svgHidden
                                ? { duration: 0.3 }
                                : {
                                      duration: 0.3,
                                      opacity: { duration: 0 },
                                      transform: { duration: 0 }
                                  }}
                        />
                    </svg>
                    <div
                        data-testid="accelerated-svg-diagnostics"
                        class="mt-3 grid max-w-xl grid-cols-1 gap-2 font-mono text-xs sm:grid-cols-3"
                    >
                        <div class="rounded bg-slate-900 p-2">
                            <span class="block text-slate-500">opacity</span>
                            <strong data-testid="accelerated-svg-opacity"
                                >{acceleratedOpacity}</strong
                            >
                        </div>
                        <div class="rounded bg-slate-900 p-2">
                            <span class="block text-slate-500">transform</span>
                            <strong data-testid="accelerated-svg-transform"
                                >{acceleratedTransform}</strong
                            >
                        </div>
                        <div class="rounded bg-slate-900 p-2">
                            <span class="block text-slate-500">fill</span>
                            <strong data-testid="accelerated-svg-fill">{acceleratedFill}</strong>
                        </div>
                    </div>
                    <p data-testid="accelerated-svg-state" class="mt-2 text-xs text-slate-400">
                        State: {svgHidden ? 'destination committed' : 'source restored'}
                    </p>
                </div>

                <div>
                    <h3 class="mb-1 text-sm font-medium text-slate-300">
                        Every MotionValue prop is claimed
                    </h3>
                    <p class="mb-3 max-w-xl text-xs leading-relaxed text-slate-400">
                        This deliberately includes names outside the old geometry allowlist. None
                        may reach Svelte's attribute spread as <code>[object Object]</code>.
                    </p>
                    <svg width="180" height="70" viewBox="0 0 180 70" class="rounded bg-slate-800">
                        <motion.rect
                            data-testid="arbitrary-mv-svg"
                            x={20}
                            y={15}
                            width={50}
                            height={40}
                            rx={6}
                            fill={boundFill}
                            stroke={boundStroke}
                            stroke-width={3}
                            opacity={boundOpacity}
                            transform={boundTransform}
                        />
                    </svg>
                </div>

                <div>
                    <h3 class="mb-1 text-sm font-medium text-slate-300">
                        Styles and attributes: cx, stroke-width (style), x2 (attribute)
                    </h3>
                    <svg
                        width="300"
                        height="120"
                        viewBox="0 0 300 120"
                        class="rounded bg-slate-800"
                    >
                        <motion.circle
                            data-testid="mv-circle"
                            {cx}
                            cy={45}
                            r={12}
                            fill="#60a5fa"
                            style={{
                                cursor: circleStyleNudged ? 'crosshair' : 'default',
                                x: circleShift
                            }}
                        />
                        <motion.circle
                            data-testid="kebab-circle"
                            cx={250}
                            cy={45}
                            r={20}
                            fill="none"
                            stroke="#f472b6"
                            stroke-width={strokeWidth}
                        />
                        <motion.line
                            data-testid="chart-line"
                            x1={10}
                            y1={95}
                            x2={cx}
                            y2={95}
                            stroke="#34d399"
                            stroke-width="3"
                        />
                        <motion.circle
                            data-testid="static-circle"
                            cx={5}
                            cy={112}
                            r={3}
                            fill="#94a3b8"
                        />
                    </svg>
                </div>

                <div>
                    <h3 class="mb-1 text-sm font-medium text-slate-300">
                        Progress ring: stroke-dashoffset (style-routed)
                    </h3>
                    <svg
                        width="140"
                        height="140"
                        viewBox="0 0 120 120"
                        class="rounded bg-slate-800"
                    >
                        <circle
                            cx="60"
                            cy="60"
                            r="30"
                            fill="none"
                            stroke="#334155"
                            stroke-width="8"
                        />
                        <motion.circle
                            data-testid="progress-ring"
                            cx={60}
                            cy={60}
                            r={30}
                            fill="none"
                            stroke="#fbbf24"
                            stroke-width="8"
                            stroke-linecap="round"
                            stroke-dasharray={RING_CIRCUMFERENCE}
                            stroke-dashoffset={dashOffset}
                            transform="rotate(-90 60 60)"
                        />
                    </svg>
                </div>

                <div>
                    <h3 class="mb-1 text-sm font-medium text-slate-300">
                        Attribute-routed: attrX / attrY / attrScale
                    </h3>
                    <p class="mb-2 max-w-md text-xs text-slate-400">
                        <code class="rounded bg-slate-800 px-1">attrX</code> and
                        <code class="rounded bg-slate-800 px-1">attrY</code> move the rect.
                        <code class="rounded bg-slate-800 px-1">attrScale</code> writes a
                        <code class="rounded bg-slate-800 px-1">scale</code> attribute that the rect
                        <strong class="text-amber-300">deliberately ignores</strong> — watch it track
                        in the table while the box never resizes.
                    </p>
                    <!--
                      The highlight toggle must re-render the element under test.
                      `data-highlight` marks the subtree for the e2e assertion, and the
                      `class` prop on the motion element is what actually re-evaluates
                      its attribute spread — a class change on an ancestor alone would
                      leave `attr-rect`'s props untouched, and the clobber test vacuous.
                    -->
                    <svg
                        width="300"
                        height="120"
                        viewBox="0 0 300 120"
                        data-highlight={highlight}
                        class="rounded bg-slate-800 {highlight ? 'ring-2 ring-yellow-400' : ''}"
                    >
                        <motion.rect
                            data-testid="attr-rect"
                            {attrX}
                            {attrY}
                            {attrScale}
                            width={40}
                            height={40}
                            fill="#a78bfa"
                            class={highlight ? 'opacity-80' : ''}
                        />
                    </svg>
                </div>

                <div>
                    <h3 class="mb-1 text-sm font-medium text-slate-300">
                        Attribute-routed: attrScale (feDisplacementMap's scale)
                    </h3>
                    <p class="mb-2 max-w-md text-xs text-slate-400">
                        <code class="rounded bg-slate-800 px-1">scale</code> is inert on a
                        <code class="rounded bg-slate-800 px-1">&lt;rect&gt;</code> — it is not a
                        presentation attribute there. On
                        <code class="rounded bg-slate-800 px-1">&lt;feDisplacementMap&gt;</code> it
                        is real, and drives this warp. A plain
                        <code class="rounded bg-slate-800 px-1">scale</code> prop would be routed to
                        the CSS transform instead, so
                        <code class="rounded bg-slate-800 px-1">attrScale</code> is the only way to reach
                        it. Drag the slider to 0 to flatten the warp.
                    </p>
                    <svg
                        width="300"
                        height="120"
                        viewBox="0 0 300 120"
                        class="rounded bg-slate-800"
                    >
                        <filter id="warp" x="-20%" y="-20%" width="140%" height="140%">
                            <feTurbulence
                                type="turbulence"
                                baseFrequency="0.04"
                                numOctaves="2"
                                result="noise"
                            />
                            <motion.fedisplacementmap
                                data-testid="displacement-map"
                                in="SourceGraphic"
                                in2="noise"
                                {attrScale}
                                xChannelSelector="R"
                                yChannelSelector="G"
                            />
                        </filter>
                        <rect
                            x="40"
                            y="25"
                            width="220"
                            height="70"
                            rx="8"
                            fill="#38bdf8"
                            filter="url(#warp)"
                        />
                    </svg>
                </div>

                <div>
                    <h3 class="mb-1 text-sm font-medium text-slate-300">
                        Attribute-routed: stdDeviation (feGaussianBlur)
                    </h3>
                    <p class="mb-2 max-w-md text-xs text-slate-400">
                        <code class="rounded bg-slate-800 px-1">stdDeviation</code> is claimed via
                        motion-dom's
                        <code class="rounded bg-slate-800 px-1">camelCaseAttributes</code>, not a
                        hand-written list. Before that, it fell through to the raw spread and
                        rendered
                        <code class="rounded bg-slate-800 px-1">[object Object]</code>. Drag the
                        slider to 0 for a sharp edge.
                    </p>
                    <svg
                        width="300"
                        height="120"
                        viewBox="0 0 300 120"
                        class="rounded bg-slate-800"
                    >
                        <filter id="soften" x="-20%" y="-20%" width="140%" height="140%">
                            <motion.fegaussianblur
                                data-testid="blur-filter"
                                in="SourceGraphic"
                                stdDeviation={blurStdDeviation}
                            />
                        </filter>
                        <rect
                            x="40"
                            y="25"
                            width="220"
                            height="70"
                            rx="8"
                            fill="#4ade80"
                            filter="url(#soften)"
                        />
                    </svg>
                </div>
            {:else}
                <p class="rounded bg-slate-900 p-8 text-sm text-slate-400">
                    Unmounted. Re-check the box to remount — values should reattach without
                    <code>[object Object]</code> and without a flash.
                </p>
            {/if}
        </section>

        <!-- Metrics -->
        <section class="min-w-[26rem] flex-1">
            <h2 class="mb-2 text-lg font-medium">Live DOM channels</h2>
            <p class="mb-3 text-xs text-slate-400">
                Sampled every animation frame. A style-routed key moves in the
                <strong>computed style</strong> column while its attribute keeps the first paint; an attribute-routed
                key moves in both (presentation attributes reflect into computed style).
            </p>
            <table class="w-full border-collapse text-left font-mono text-xs">
                <thead>
                    <tr class="border-b border-slate-700 text-slate-400">
                        <th class="py-2 pr-3 font-medium">element</th>
                        <th class="py-2 pr-3 font-medium">prop</th>
                        <th class="py-2 pr-3 font-medium">channel</th>
                        <th class="py-2 pr-3 font-medium">getAttribute()</th>
                        <th class="py-2 font-medium">computed style</th>
                    </tr>
                </thead>
                <tbody>
                    {#each rows as row (row.label + row.prop)}
                        <tr class="border-b border-slate-800/60">
                            <td class="py-1.5 pr-3 text-slate-300">{row.label}</td>
                            <td class="py-1.5 pr-3 text-slate-100">{row.prop}</td>
                            <td class="py-1.5 pr-3">
                                <span
                                    class={row.channel === 'style'
                                        ? 'text-sky-400'
                                        : 'text-violet-400'}
                                >
                                    {row.channel}
                                </span>
                            </td>
                            <td
                                class="py-1.5 pr-3 {row.attr.includes('[object Object]')
                                    ? 'bg-red-900 text-red-100'
                                    : 'text-slate-300'}"
                            >
                                {row.attr}
                            </td>
                            <td class="py-1.5 text-emerald-300">{row.style}</td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </section>
    </div>
</main>
