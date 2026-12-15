<script lang="ts">
    /**
     * `useAnimationControls` from the `m` entry (Motion 15.0.3): port of
     * upstream's `dev/react/src/tests/lazy-motion-controls.tsx`. The features
     * load asynchronously; once they have, Start animates the target to full
     * opacity through the controls and Reset sets it back to 25% at once.
     *
     * The test ids are what `e2e/lazy-motion/m-controls.spec.ts` drives; keep
     * them stable.
     */
    import { page } from '$app/state'
    import { LazyMotion, domAnimation, type FeatureBundle } from '$lib'
    import { m, useAnimationControls } from '$lib/m'
    import { onMount } from 'svelte'
    import TesterPanel, { type TesterStep } from '../../layout/_parity/TesterPanel.svelte'

    // `?delay=<ms>` stretches the loader so the pending state can be probed.
    const requestedDelay = Number(page.url.searchParams.get('delay'))
    const delay = Number.isFinite(requestedDelay) && requestedDelay > 0 ? requestedDelay : 300

    const loadFeatures = async (): Promise<FeatureBundle> => {
        await new Promise((resolve) => setTimeout(resolve, delay))
        return domAnimation
    }

    const controls = useAnimationControls()
    let ready = $state(false)

    // ---- Live readout (tester only; never under `@isPlaywright=true`) ----
    let isTester = $state(false)
    let opacity = $state('')

    onMount(() => {
        if (window.location.search.includes('@isPlaywright=true')) return
        isTester = true
        const timer = setInterval(() => {
            const box = document.querySelector<HTMLElement>('[data-testid="box"]')
            opacity = box ? getComputedStyle(box).opacity : ''
        }, 50)
        return () => clearInterval(timer)
    })

    const verdict = $derived(opacity === '1' ? 'OPAQUE' : opacity === '0.25' ? 'DIM' : '')

    const click = (testId: string) =>
        document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)?.click()

    const steps: TesterStep[] = [
        {
            text: 'Wait for Start to enable.',
            expected:
                'Start fades in and becomes clickable once the features load. Target is at 25%.'
        },
        {
            text: 'Click Start.',
            expected: 'Target goes fully opaque over 0.1s. The readout says OPAQUE.',
            action: { label: 'Start', run: () => click('start') }
        },
        {
            text: 'Click Reset.',
            expected: 'Target drops back to 25% at once. The readout says DIM.',
            action: { label: 'Reset', run: () => click('reset') }
        }
    ]
</script>

<div class="fixture">
    <LazyMotion features={loadFeatures}>
        <div class="row">
            <m.button
                data-testid="start"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                onAnimationComplete={() => (ready = true)}
                disabled={!ready}
                onclick={() => controls.start({ opacity: 1 }, { duration: 0.1 })}
            >
                Start
            </m.button>
            <button data-testid="reset" onclick={() => controls.set({ opacity: 0.25 })}>
                Reset
            </button>
        </div>
        <m.div
            data-testid="box"
            class="w-40 rounded-md bg-violet-300 px-5 py-6 text-center font-semibold text-slate-950"
            initial={{ opacity: 0.25 }}
            animate={controls}
        >
            Target
        </m.div>
    </LazyMotion>
</div>

<TesterPanel
    eyebrow="Motion 15.0.3 · lazy-motion-controls.tsx"
    title="LazyMotion: useAnimationControls from the m entry"
    {steps}
    status="The current build is expected to pass. Covered by e2e/lazy-motion/m-controls.spec.ts."
>
    {#snippet checks()}
        <p>
            <code>useAnimationControls</code> is imported from
            <code>@humanspeak/svelte-motion/m</code>, as Motion 15.0.3 exports it from
            <code>motion/react-m</code>. The features load asynchronously; an <code>m</code> component
            subscribes to the controls once they have.
        </p>
        <p>
            Start runs <code
                >controls.start(&#123; opacity: 1 &#125;, &#123; duration: 0.1 &#125;)</code
            >; Reset runs <code>controls.set(&#123; opacity: 0.25 &#125;)</code>.
        </p>
    {/snippet}
    {#snippet summary()}
        {#if isTester}
            <span class="verdict" class:ok={verdict !== ''} class:bad={verdict === ''}>
                {verdict || 'ANIMATING'}
            </span>
            Target opacity: <b>{opacity || '—'}</b>
        {/if}
    {/snippet}
</TesterPanel>

<style>
    .fixture {
        padding: 16px;
        max-width: 400px;
        display: flex;
        flex-direction: column;
        gap: 16px;
    }
    .row {
        display: flex;
        gap: 8px;
    }
    .row :global(button) {
        padding: 6px 14px;
        border: 1px solid #888;
        border-radius: 6px;
        background: #eee;
        color: #111;
    }
    .row :global(button:disabled) {
        cursor: not-allowed;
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
