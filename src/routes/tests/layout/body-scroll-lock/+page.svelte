<script lang="ts">
    /**
     * Fixed-body scroll lock (Motion 15.0.3, upstream #4158): port of
     * upstream's `dev/react/src/tests/layout-body-scroll-lock.tsx` @ v15.0.3.
     *
     * Modal libraries lock page scroll with `body { position: fixed; top:
     * -<scrollY>px }`, which moves the scroll offset from the document to the
     * body (`window.scrollY` reads 0). A `layout` card measured across a lock
     * or unlock must not look as if it moved by the scroll offset. Moving the
     * card for real (Move) still animates.
     *
     * Deviation: a React re-render is not a Svelte update, so the card gets a
     * `layoutDependency` that changes with `locked` and `moved`. The body style
     * is applied in a page-level `$effect`, which runs between the card's
     * snapshot and its measurement, where upstream's `useLayoutEffect` runs.
     * The spacers and card sit in a block `.fixture`, because the root
     * layout's `#sandbox` is a centring flex row.
     *
     * Driven by `e2e/layout/body-scroll-lock.spec.ts`.
     *
     * @component
     */
    import { motion } from '$lib'
    import { onMount } from 'svelte'
    import TesterPanel, { type TesterStep } from '../_parity/TesterPanel.svelte'

    let locked = $state(false)
    let moved = $state(false)

    // Upstream's `useLayoutEffect`: lock with a fixed body, unlock and
    // restore the scroll position in the cleanup.
    $effect(() => {
        if (!locked) return
        const { scrollY } = window
        Object.assign(document.body.style, {
            position: 'fixed',
            top: `-${scrollY}px`,
            width: '100%'
        })
        return () => {
            Object.assign(document.body.style, { position: '', top: '', width: '' })
            window.scrollTo(0, scrollY)
        }
    })

    // ---- Live readout (tester only; never under `@isPlaywright=true`) ----
    let isTester = $state(false)
    let card = $state<HTMLElement | null>(null)
    let cardTop = $state(0)
    let maxJump = $state(0)
    /** `performance.now()` until which frame changes count towards the verdict. */
    let recordUntil = 0

    onMount(() => {
        if (window.location.search.includes('@isPlaywright=true')) return
        isTester = true
        let previous: number | null = null
        let raf = 0
        const sample = () => {
            if (card) {
                const top = card.getBoundingClientRect().top
                // Only the moment after a Lock/Unlock is judged: scrolling and
                // Move change the card's top on purpose.
                if (previous !== null && !moved && performance.now() < recordUntil) {
                    maxJump = Math.max(maxJump, Math.abs(top - previous))
                }
                previous = top
                cardTop = top
            }
            raf = requestAnimationFrame(sample)
        }
        raf = requestAnimationFrame(sample)
        return () => cancelAnimationFrame(raf)
    })

    /** Above this frame-to-frame change (px) just after a Lock/Unlock, the card jumped. */
    const JUMP_THRESHOLD = 2
    /** How long after a Lock/Unlock (ms) the card's top is watched. */
    const RECORD_MS = 600
    const jumped = $derived(maxJump > JUMP_THRESHOLD)

    const toggle = () => {
        maxJump = 0
        recordUntil = performance.now() + RECORD_MS
        locked = !locked
    }

    const steps: TesterStep[] = [
        {
            text: 'Scroll down until the purple card is in view. Click Lock, then Unlock. Then click Move.',
            expected:
                'Lock and Unlock: the card does not move at all and the chip stays STEADY. Move: the card glides down 100px over one second (the chip only watches the 0.6s after each Lock or Unlock, so scrolling and Move never trip it).'
        }
    ]
</script>

<svelte:head>
    <title>Layout · fixed-body scroll lock</title>
    <!-- Upstream's `html { padding-left: 30px } body { margin: 10px }`, with
         the specificity raised to beat app.css's `html, body` reset. -->
    <style>
        html:root {
            padding-left: 30px;
        }
        html body {
            margin: 10px;
        }
    </style>
</svelte:head>

<div class="fixture">
    <div style="height: {moved ? 1100 : 1000}px"></div>
    <motion.div
        bind:ref={card}
        layout
        layoutDependency={`${locked}-${moved}`}
        data-testid="card"
        style="width: 100px; height: 80px; background: #7c3aed"
        transition={{ duration: 1, ease: 'linear' }}
    />
    <div style="height: 1500px"></div>
</div>
<div class="bar">
    <button data-testid="toggle" type="button" onclick={toggle}>
        {locked ? 'Unlock' : 'Lock'}
    </button>
    <button data-testid="move" type="button" onclick={() => (moved = true)}>Move</button>
</div>

<TesterPanel
    eyebrow="Motion 15.0.3 · layout-body-scroll-lock.tsx"
    title="Layout: fixed-body scroll lock"
    {steps}
    status="Covered by e2e/layout/body-scroll-lock.spec.ts."
>
    {#snippet checks()}
        <p>
            Locking scroll with <code>body &#123; position: fixed; top: -scrollY &#125;</code> moves
            the scroll offset from the page to the body. A <code>layout</code> element measured across
            the lock or unlock must stay where it is, not animate by the scroll offset.
        </p>
        <p>A real change in position (Move) must still animate.</p>
    {/snippet}
    {#snippet summary()}
        {#if isTester}
            <span class="verdict" class:ok={!jumped} class:bad={jumped}>
                {jumped ? 'JUMPED' : 'STEADY'}
            </span>
            Card top: <b>{cardTop.toFixed(1)}px</b> · Largest frame change in the 0.6s after
            Lock/Unlock:
            <b>{maxJump.toFixed(1)}px</b>
        {/if}
    {/snippet}
</TesterPanel>

<style>
    /* The root layout's `#sandbox` is a centring flex row; stack the
       spacers and the card in normal block flow, as upstream's page does. */
    .fixture {
        display: block;
        align-self: flex-start;
        width: 100%;
    }
    .bar {
        position: fixed;
        top: 8px;
        display: flex;
        gap: 8px;
        z-index: 10;
    }
    .bar button {
        padding: 6px 12px;
        border: 1px solid #ccd6e2;
        border-radius: 8px;
        background: #fff;
        color: #182437;
        cursor: pointer;
    }
    .verdict {
        display: inline-block;
        padding: 1px 8px;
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
