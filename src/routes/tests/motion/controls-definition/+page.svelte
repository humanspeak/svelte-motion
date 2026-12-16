<script lang="ts">
    /**
     * Motion 15.0.3 parity: `controls.start()` and `controls.set()` accept
     * `transition`, `transitionEnd`, and resolver / dynamic-variant functions
     * receiving `(custom, current, velocity)`.
     *
     * The test ids are what `e2e/motion/controls-definition.spec.ts` drives;
     * keep them stable.
     */
    import {
        motion,
        useAnimationControls,
        useMotionValue,
        type AnimationControlsTarget,
        type Variants
    } from '$lib'
    import { onMount } from 'svelte'
    import TesterPanel, { type TesterStep } from '../../layout/_parity/TesterPanel.svelte'

    const controls = useAnimationControls()
    const x = useMotionValue(0)
    const stepAmount = 40

    let lastVariantArgs = $state('none')
    let liveX = $state(0)
    let liveOpacity = $state('1')
    let isTester = $state(false)

    const variants: Variants = {
        step: (custom: number, current, velocity) => {
            const currentX = Number(current.x ?? 0)
            const velocityX = Number(velocity.x ?? 0)
            lastVariantArgs = `custom=${custom}, current.x=${Math.round(currentX)}, velocity.x=${Math.round(velocityX)}`
            return { x: currentX + custom }
        }
    }

    const startTarget: AnimationControlsTarget = {
        x: 120,
        transition: { duration: 0.3 },
        transitionEnd: { opacity: 0.5 }
    }

    const runStart = () => {
        void controls.start(startTarget)
    }

    const runSetVariant = () => {
        controls.set('step')
    }

    const runSetResolverToVariant = () => {
        controls.set(() => 'step')
    }

    const runReset = () => {
        controls.set({ x: 0, opacity: 1 })
        lastVariantArgs = 'none'
    }

    onMount(() => {
        isTester = !window.location.search.includes('@isPlaywright=true')
        const timer = setInterval(() => {
            liveX = Math.round(x.get())
            const box = document.querySelector<HTMLElement>('[data-testid="box"]')
            liveOpacity = box ? getComputedStyle(box).opacity : ''
        }, 50)
        return () => clearInterval(timer)
    })

    const click = (testId: string) =>
        document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)?.click()

    const steps: TesterStep[] = [
        {
            text: 'Click Start (transitionEnd).',
            expected: 'Box glides to x=120px over 0.3s, then drops to 50% opacity at the end.',
            action: { label: 'Start', run: () => click('start') }
        },
        {
            text: "Click Set 'step' variant.",
            expected:
                'Box snaps +40px further right (to x=160px). Readout shows custom=40, current.x=120.',
            action: { label: "Set 'step'", run: () => click('set-variant') }
        },
        {
            text: "Click Set () => 'step'.",
            expected:
                'Resolver returns the label, which snaps +40px again (to x=200px) with current.x=160.',
            action: { label: "Set () => 'step'", run: () => click('set-resolver') }
        },
        {
            text: 'Click Reset.',
            expected: 'Box snaps back to x=0px and full opacity.',
            action: { label: 'Reset', run: () => click('reset') }
        }
    ]
</script>

<main class="fixture">
    <h1>Animation controls: full definition & dynamic variants</h1>
    <div class="controls">
        <button data-testid="start" onclick={runStart}>Start (transitionEnd)</button>
        <button data-testid="set-variant" onclick={runSetVariant}>Set 'step' variant</button>
        <button data-testid="set-resolver" onclick={runSetResolverToVariant}>
            Set () =&gt; 'step'
        </button>
        <button data-testid="reset" onclick={runReset}>Reset</button>
    </div>
    <div class="track">
        <motion.div
            data-testid="box"
            class="box"
            animate={controls}
            {variants}
            custom={stepAmount}
            style={{ x }}
        >
            Target
        </motion.div>
    </div>
    <div class="readout" hidden>
        <span data-testid="live-x">{liveX}</span>
        <span data-testid="live-opacity">{liveOpacity}</span>
        <span data-testid="variant-args">{lastVariantArgs}</span>
    </div>
</main>

<TesterPanel
    eyebrow="Motion 15.0.3 · AnimationDefinition parity"
    title="Animation controls: transition, transitionEnd & dynamic variants"
    {steps}
    status="Every button exercises AnimationControlsTarget or dynamic variant (custom, current, velocity) args."
>
    {#snippet checks()}
        <p>
            <code>Start</code> passes an <code>AnimationControlsTarget</code> with inline
            <code>transition</code> and <code>transitionEnd</code>.
        </p>
        <p>
            <code>Set 'step'</code> and <code>Set () =&gt; 'step'</code> resolve a function-form
            variant receiving <code>(custom, current, velocity)</code>, stepping +40px from the
            box's live <code>x</code>.
        </p>
    {/snippet}
    {#snippet summary()}
        {#if isTester}
            <div>
                x: <b>{liveX}px</b> · opacity: <b>{liveOpacity}</b>
            </div>
            <div class="args">
                last variant args: <code>{lastVariantArgs}</code>
            </div>
        {/if}
    {/snippet}
</TesterPanel>

<style>
    .fixture {
        padding: 16px;
        max-width: 560px;
    }
    h1 {
        font-size: 1.1rem;
        font-weight: 600;
        margin-bottom: 16px;
    }
    .controls {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 20px;
    }
    .controls button {
        padding: 6px 12px;
        border: 1px solid #888;
        border-radius: 6px;
        background: #eee;
        color: #111;
    }
    .track {
        min-height: 96px;
        display: flex;
        align-items: center;
    }
    .track :global(.box) {
        width: 96px;
        height: 64px;
        border-radius: 8px;
        background: #a78bfa;
        color: #0f172a;
        font-weight: 600;
        display: flex;
        align-items: center;
        justify-content: center;
    }
    .args {
        margin-top: 6px;
        font-size: 0.8rem;
    }
</style>
