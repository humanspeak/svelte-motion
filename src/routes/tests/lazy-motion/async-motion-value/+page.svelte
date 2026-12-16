<script lang="ts">
    /**
     * Motion 15.0.3 (#4160): an `m` under an async `LazyMotion` creates its
     * node late. A `style` motion value that changed while the features were
     * loading is kept, and it wins over `initial`; an unchanged one starts
     * from `initial`. Upstream: `packages/motion-dom/src/render/VisualElement.ts`
     * constructor @ v15.0.3, tests in
     * `packages/framer-motion/src/motion/__tests__/lazy.test.tsx`.
     *
     * The test ids are what `e2e/lazy-motion/async-motion-value.spec.ts`
     * reads; keep them stable.
     */
    import { page } from '$app/state'
    import { LazyMotion, domAnimation, m, useMotionValue, type FeatureBundle } from '$lib'
    import { onMount } from 'svelte'
    import TesterPanel, { type TesterStep } from '../../layout/_parity/TesterPanel.svelte'

    // `?delay=<ms>` stretches the loader so the pending state lasts longer.
    const requestedDelay = Number(page.url.searchParams.get('delay'))
    const delay = Number.isFinite(requestedDelay) && requestedDelay > 0 ? requestedDelay : 600

    let loaded = $state(false)

    /**
     * Resolves the feature bundle after `delay` ms and flags the page loaded.
     *
     * @returns The `domAnimation` bundle.
     */
    const loadFeatures = async (): Promise<FeatureBundle> => {
        await new Promise((resolve) => setTimeout(resolve, delay))
        loaded = true
        return domAnimation
    }

    const a = useMotionValue(0)
    const b = useMotionValue(0)
    const c = useMotionValue(0)
    const svgA = useMotionValue(0)
    const svgB = useMotionValue(0)
    const svgC = useMotionValue(0)

    let values = $state({ a: 0, b: 0, c: 0 })
    let svgValues = $state({ a: 0, b: 0, c: 0 })
    let isTester = $state(false)

    onMount(() => {
        // Changed while the features are still loading.
        a.set(200)
        c.set(200)
        svgA.set(200)
        svgC.set(200)
        isTester = !window.location.search.includes('@isPlaywright=true')
        const timer = setInterval(() => {
            values = { a: a.get(), b: b.get(), c: c.get() }
            svgValues = { a: svgA.get(), b: svgB.get(), c: svgC.get() }
        }, 50)
        return () => clearInterval(timer)
    })

    const keptOk = $derived(loaded && values.a === 200)
    const initialOk = $derived(loaded && values.b === 100)
    const winsOk = $derived(loaded && values.c === 200)
    const svgKeptOk = $derived(loaded && svgValues.a === 200)
    const svgInitialOk = $derived(loaded && svgValues.b === 100)
    const svgWinsOk = $derived(loaded && svgValues.c === 200)

    const steps: TesterStep[] = [
        {
            text: 'Reload the page and wait about a second.',
            expected: 'HTML boxes (x) and SVG circles (cx) both snap to 200px, 100px, 200px.',
            action: { label: 'Reload', run: () => window.location.reload() }
        }
    ]
</script>

<main class="fixture">
    <h1>LazyMotion: a motion value changed before features load</h1>
    <LazyMotion features={loadFeatures}>
        <div class="row">
            <span class="label">kept</span>
            <m.div data-testid="kept" class="box" style={{ x: a }} />
        </div>
        <div class="row">
            <span class="label">initial</span>
            <m.div data-testid="initial" class="box" initial={{ x: 100 }} style={{ x: b }} />
        </div>
        <div class="row">
            <span class="label">wins</span>
            <m.div data-testid="wins" class="box" initial={{ x: 100 }} style={{ x: c }} />
        </div>
        <h2 class="subheading">SVG attribute MotionValue (cx)</h2>
        <div class="row">
            <span class="label">svg kept</span>
            <svg class="svg-track" viewBox="-24 0 288 44" width="288" height="44">
                <m.circle data-testid="svg-kept" cx={svgA} cy={22} r={16} fill="#38bdf8" />
            </svg>
        </div>
        <div class="row">
            <span class="label">svg init</span>
            <svg class="svg-track" viewBox="-24 0 288 44" width="288" height="44">
                <m.circle
                    data-testid="svg-initial"
                    cx={svgB}
                    cy={22}
                    r={16}
                    fill="#38bdf8"
                    initial={{ cx: 100 }}
                />
            </svg>
        </div>
        <div class="row">
            <span class="label">svg wins</span>
            <svg class="svg-track" viewBox="-24 0 288 44" width="288" height="44">
                <m.circle
                    data-testid="svg-wins"
                    cx={svgC}
                    cy={22}
                    r={16}
                    fill="#38bdf8"
                    initial={{ cx: 100 }}
                />
            </svg>
        </div>
    </LazyMotion>
    <div class="readout" hidden>
        <span data-testid="loaded">{loaded}</span>
        <span data-testid="values">{`${values.a},${values.b},${values.c}`}</span>
        <span data-testid="svg-values">{`${svgValues.a},${svgValues.b},${svgValues.c}`}</span>
    </div>
</main>

<TesterPanel
    eyebrow="Motion 15.0.3 · lazy.test.tsx (#4160)"
    title="LazyMotion: a motion value changed before features load"
    {steps}
    status="The current build is expected to pass: all six verdicts green."
>
    {#snippet checks()}
        <p>
            The purple boxes bind <code>x</code> through <code>style</code>, and the blue SVG
            circles bind <code>cx</code> as a top-level attribute inside an async
            <code>LazyMotion</code>. The first and third of each set their value to 200 while the
            features are still loading; the second never changes it.
        </p>
        <p>
            Once the features arrive, a changed value is kept and wins over
            <code>initial</code>, and an unchanged one starts from <code>initial</code> (100).
        </p>
    {/snippet}
    {#snippet summary()}
        {#if isTester}
            {#if !loaded}
                Loading features…
            {:else}
                <div>
                    <span class="verdict" class:ok={keptOk} class:bad={!keptOk}>
                        {keptOk ? 'KEPT' : 'RESET'}
                    </span>
                    <span class="verdict" class:ok={initialOk} class:bad={!initialOk}>
                        {initialOk ? 'INITIAL' : 'WRONG'}
                    </span>
                    <span class="verdict" class:ok={winsOk} class:bad={!winsOk}>
                        {winsOk ? 'WINS' : 'RESET TO INITIAL'}
                    </span>
                    x: <b>{values.a}</b> · <b>{values.b}</b> · <b>{values.c}</b>
                </div>
                <div class="svg-summary">
                    <span class="verdict" class:ok={svgKeptOk} class:bad={!svgKeptOk}>
                        {svgKeptOk ? 'SVG KEPT' : 'SVG RESET'}
                    </span>
                    <span class="verdict" class:ok={svgInitialOk} class:bad={!svgInitialOk}>
                        {svgInitialOk ? 'SVG INITIAL' : 'SVG WRONG'}
                    </span>
                    <span class="verdict" class:ok={svgWinsOk} class:bad={!svgWinsOk}>
                        {svgWinsOk ? 'SVG WINS' : 'SVG RESET TO INITIAL'}
                    </span>
                    cx: <b>{svgValues.a}</b> · <b>{svgValues.b}</b> · <b>{svgValues.c}</b>
                </div>
            {/if}
        {/if}
    {/snippet}
</TesterPanel>

<style>
    .fixture {
        padding: 16px;
        max-width: 480px;
    }
    h1 {
        font-size: 1.1rem;
        font-weight: 600;
        margin-bottom: 16px;
    }
    .subheading {
        font-size: 0.9rem;
        font-weight: 600;
        margin: 20px 0 10px;
    }
    .row {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 16px;
    }
    .label {
        width: 68px;
        font-size: 0.85rem;
    }
    .svg-track {
        overflow: visible;
    }
    .svg-summary {
        margin-top: 6px;
    }
    .row :global(.box) {
        width: 80px;
        height: 80px;
        border-radius: 8px;
        background: #a78bfa;
    }
    .verdict {
        display: inline-block;
        padding: 1px 8px;
        margin-right: 6px;
        border-radius: 999px;
        font-weight: 700;
    }
    .verdict.ok {
        background: #dcfce7;
        color: #166534;
    }
    .verdict.bad {
        background: #fee2e2;
        color: #991b1b;
    }
</style>
