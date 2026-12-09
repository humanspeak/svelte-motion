<script lang="ts">
    import { LazyMotion, domDrag, domLayout, m } from '$lib'
    import { onMount } from 'svelte'
    import TesterPanel, { type TesterStep } from '../../layout/_parity/TesterPanel.svelte'

    /**
     * The `domDrag` and `domLayout` LazyMotion bundles (Motion 15.0.0
     * `render/dom/features-drag.ts`, `features-layout.ts`).
     *
     * `domDrag` is `domAnimation` plus drag, without layout animations.
     * `domLayout` is `domAnimation` plus layout animations, without drag.
     *
     * Cards: a draggable `m.div` and a sibling `layout` `m.div` under
     * `domDrag` (the drag box follows the pointer; the layout box snaps to its
     * new width), and a `layout` `m.div` under `domLayout` (animates its width
     * change). "Toggle width" flips both layout boxes between 100px and 260px.
     *
     * The `data-testid`s are what `e2e/lazy-motion/dom-drag-layout.spec.ts`
     * drives; keep them stable.
     */
    type LayoutBox = 'drag-layout' | 'layout'

    const NARROW = 100
    const WIDE = 260

    let wide = $state(false)
    const toggle = () => {
        wide = !wide
    }

    // ---- Live verdicts (tester only; never under `@isPlaywright=true`) ----
    let isTester = $state(false)
    let dragX = $state(0)
    let sawMidWidth = $state<Partial<Record<LayoutBox, boolean>>>({})
    let toggled = $state(false)

    onMount(() => {
        isTester = !window.location.search.includes('@isPlaywright=true')
        if (!isTester) return
        let frame = 0
        const sample = () => {
            const dragBox = document.querySelector<HTMLElement>('[data-testid="drag-box"]')
            if (dragBox) {
                const transform = getComputedStyle(dragBox).transform
                dragX = !transform || transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).e
            }
            for (const box of ['drag-layout', 'layout'] as LayoutBox[]) {
                const el = document.querySelector<HTMLElement>(`[data-testid="${box}-box"]`)
                if (!el) continue
                const width = el.getBoundingClientRect().width
                if (width > NARROW + 4 && width < WIDE - 4) sawMidWidth[box] = true
            }
            frame = requestAnimationFrame(sample)
        }
        frame = requestAnimationFrame(sample)
        return () => cancelAnimationFrame(frame)
    })

    const testerToggle = () => {
        sawMidWidth = {}
        toggled = true
        toggle()
    }

    const steps: TesterStep[] = [
        {
            text: 'Drag the "drag" box in the domDrag card sideways and let go.',
            expected:
                'The box follows the pointer and stays where you drop it. The drag chip reads OK.'
        },
        {
            text: 'Press "Toggle width". Watch both layout boxes.',
            expected:
                'domLayout box: grows (or shrinks) smoothly over about a second. domDrag layout box: jumps to its new width at once, because domDrag has no layout animations. Both chips read OK.',
            action: { label: 'Toggle width', run: testerToggle }
        }
    ]
</script>

<svelte:head>
    <title>LazyMotion — domDrag and domLayout</title>
</svelte:head>

<main class="page">
    <header>
        <p class="kicker">LazyMotion · Motion 15.0.0 features-drag.ts / features-layout.ts</p>
        <h1>domDrag drags, domLayout animates layout.</h1>
        <p class="lede">
            <code>domDrag</code> is <code>domAnimation</code> plus drag, without layout animations.
            <code>domLayout</code> is <code>domAnimation</code> plus layout animations, without drag.
        </p>
    </header>

    <button type="button" data-testid="toggle" onclick={isTester ? testerToggle : toggle}>
        Toggle width
    </button>

    <LazyMotion features={domDrag}>
        <section class="card">
            <h2>
                domDrag
                {#if isTester}
                    <span class="verdict" class:ok={Math.abs(dragX) > 20}>
                        {Math.abs(dragX) > 20 ? 'OK' : 'WAITING'} · drag x {dragX.toFixed(0)}px
                    </span>
                    {#if toggled}
                        <span class="verdict" class:ok={!sawMidWidth['drag-layout']}>
                            {sawMidWidth['drag-layout'] ? 'WRONG · animated' : 'OK · snapped'}
                        </span>
                    {/if}
                {/if}
            </h2>
            <div class="track">
                <m.div data-testid="drag-box" class="box" drag="x">drag</m.div>
            </div>
            <m.div
                data-testid="drag-layout-box"
                class="box bar"
                layout
                style="width: {wide ? WIDE : NARROW}px"
                transition={{ duration: 1, ease: 'linear' }}
            >
                layout
            </m.div>
        </section>
    </LazyMotion>

    <LazyMotion features={domLayout}>
        <section class="card">
            <h2>
                domLayout
                {#if isTester && toggled}
                    <span class="verdict" class:ok={!!sawMidWidth.layout}>
                        {sawMidWidth.layout ? 'OK · animated' : 'WAITING · no mid-width yet'}
                    </span>
                {/if}
            </h2>
            <m.div
                data-testid="layout-box"
                class="box bar"
                layout
                style="width: {wide ? WIDE : NARROW}px"
                transition={{ duration: 1, ease: 'linear' }}
            >
                layout
            </m.div>
        </section>
    </LazyMotion>
</main>

<TesterPanel
    eyebrow="render/dom/features-drag.ts, features-layout.ts (Motion 15.0.0)"
    title="domDrag and domLayout bundles"
    status="Expected on this build: every chip reads OK."
    {steps}
>
    {#snippet checks()}
        <p>
            Under <code>domDrag</code> an <code>m.div drag</code> follows the pointer, but
            <code>layout</code> on a sibling does nothing: its size changes snap. Under
            <code>domLayout</code> a <code>layout</code> box animates its size change. Use
            <code>domMax</code> to combine drag with layout.
        </p>
    {/snippet}
</TesterPanel>

<style>
    .page {
        min-height: 100vh;
        padding: 48px 16px;
        background: #0f1115;
        color: #e5e7eb;
        font-family: system-ui, sans-serif;
    }

    header,
    .card,
    button {
        max-width: 560px;
    }

    .kicker {
        font-size: 12px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        opacity: 0.6;
    }

    h1 {
        margin: 4px 0 8px;
        font-size: 24px;
    }

    .lede {
        margin-bottom: 24px;
        opacity: 0.75;
    }

    .card {
        display: grid;
        gap: 16px;
        margin: 20px 0;
        padding: 24px;
        border-radius: 16px;
        background: #1a1d24;
    }

    h2 {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
        font-size: 16px;
    }

    .track {
        padding: 8px 0;
    }

    :global(.box) {
        display: grid;
        place-items: center;
        width: 100px;
        height: 64px;
        border-radius: 12px;
        background: #6366f1;
        font-family: monospace;
        touch-action: none;
    }

    :global(.box.bar) {
        background: #14b8a6;
    }

    .verdict {
        padding: 2px 8px;
        border-radius: 999px;
        background: #7f1d1d;
        font-size: 12px;
        font-weight: 600;
    }

    .verdict.ok {
        background: #14532d;
    }

    button {
        padding: 10px 18px;
        border: 0;
        border-radius: 8px;
        background: #6366f1;
        color: white;
        font-weight: 600;
        cursor: pointer;
    }
</style>
