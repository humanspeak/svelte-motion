<script lang="ts">
    /**
     * Shared-layout exit with a re-render mid-animation (Motion 15.0.3,
     * upstream #4171): port of upstream's
     * `dev/react/src/tests/layout-shared-exit-rerender.tsx` @ v15.0.3.
     *
     * A shared element closes while its layout animation runs, and the page
     * re-renders while it animates back. The card has a CSS transition, so
     * its update sees no layout change and finishes the animation. Before the
     * fix, counting projection layers then read a missing `projectionDelta`
     * and threw.
     *
     * Deviations: a React re-render is not a Svelte update, so the card gets
     * `layoutDependency={renders}`; the panel inside `AnimatePresence` needs a
     * `key` and is shown with `{#if}`.
     *
     * Driven by `e2e/layout-id/exit-rerender.spec.ts`.
     *
     * @component
     */
    import { AnimatePresence, motion } from '$lib'
    import { onMount } from 'svelte'
    import TesterPanel, { type TesterStep } from '../../layout/_parity/TesterPanel.svelte'

    let open = $state(false)
    let renders = $state(0)

    /** Opens the panel, closes it 150 ms later, re-renders the card at 250 ms. */
    const run = () => {
        open = true
        setTimeout(() => (open = false), 150)
        setTimeout(() => (renders += 1), 250)
    }

    // ---- Live readout (tester only; never under `@isPlaywright=true`) ----
    let isTester = $state(false)
    let errorCount = $state(0)
    let lastError = $state('')

    onMount(() => {
        if (window.location.search.includes('@isPlaywright=true')) return
        isTester = true
        const onError = (event: ErrorEvent) => {
            errorCount += 1
            lastError = event.message
        }
        window.addEventListener('error', onError)
        return () => window.removeEventListener('error', onError)
    })

    const steps: TesterStep[] = [
        {
            text: 'Open the browser console. Click the card once.',
            expected:
                'The panel opens and closes within a quarter of a second, the counter reads 1, and the console shows no error'
        }
    ]
</script>

<svelte:head>
    <title>layoutId · exit with a re-render mid-animation</title>
</svelte:head>

<div class="fixture">
    <p data-testid="renders">{renders}</p>
    <motion.div
        data-testid="card"
        layoutId="card"
        layoutDependency={renders}
        onclick={run}
        style="width: 240px; padding: 16px; background: #333; color: #fff; transition: transform 150ms"
    >
        Card
    </motion.div>
    <AnimatePresence>
        {#if open}
            <motion.div
                key="panel"
                layoutId="card"
                style="position: fixed; top: 80px; left: 32px; right: 32px; height: 400px; background: #555; color: #fff"
            >
                Panel
            </motion.div>
        {/if}
    </AnimatePresence>
</div>

<TesterPanel
    eyebrow="Motion 15.0.3 · layout-shared-exit-rerender.tsx"
    title="layoutId: exit with a re-render mid-animation"
    {steps}
    status="Covered by e2e/layout-id/exit-rerender.spec.ts."
>
    {#snippet checks()}
        <p>
            A shared <code>layoutId</code> panel closes while its layout animation runs, and the card
            it closes into updates while it animates back. Counting projection layers must not throw.
        </p>
    {/snippet}
    {#snippet summary()}
        {#if isTester}
            <span class="verdict" class:ok={errorCount === 0} class:bad={errorCount > 0}>
                {errorCount === 0 ? 'NO ERRORS' : 'THREW'}
            </span>
            Errors: <b>{errorCount}</b>{#if lastError}
                · <b>{lastError}</b>{/if} · Renders: <b>{renders}</b>
        {/if}
    {/snippet}
</TesterPanel>

<style>
    .fixture {
        padding: 16px;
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
