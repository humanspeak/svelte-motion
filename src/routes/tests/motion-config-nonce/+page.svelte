<script lang="ts">
    /**
     * Port of upstream `dev/react/src/examples/MotionConfig-nonce.tsx`: a
     * MotionConfig with `nonce="abc123"` around an AnimatePresence in
     * popLayout mode that swaps box A for box B. Upstream sets the nonce on
     * the style element popLayout injects (`PopChild.tsx:135,207`).
     *
     * Each box sits in its own `present` + `child` boundary: that is the form
     * that pops the real element with an injected style rule. Keyed direct
     * children exit as a clone positioned with inline styles, which a
     * style-element policy does not touch.
     *
     * Added here: `?csp` enforces a real Content Security Policy, and two
     * server-rendered boxes show the nonce on the inline enter-animation
     * script element (a svelte-motion addition; upstream emits no such script).
     */
    import { AnimatePresence, MotionConfig, motion } from '$lib'
    import { onMount } from 'svelte'
    import TesterPanel, { type TesterStep } from '../layout/_parity/TesterPanel.svelte'

    let { data }: { data: { csp: boolean; policyNonce: string; nonce: string } } = $props()

    let toggle = $state(false)

    const boxStyle = 'width: 100px; height: 100px; border-radius: 20px;'
    const transition = { duration: 1 }

    // ---- Live readout (tester only; never under `@isPlaywright=true`) ----
    let isTester = $state(false)
    let styleNonce = $state<string | null>(null)
    let popped = $state<boolean | null>(null)

    /** Read the pop style element and the exiting box once the swap has rendered. */
    const inspect = () => {
        const exiting = document.querySelector<HTMLElement>('[data-motion-pop-id]')
        if (!exiting) return
        popped = getComputedStyle(exiting).position === 'absolute'
        const style = Array.from(document.head.querySelectorAll('style')).at(-1)
        styleNonce = style?.nonce ?? ''
    }

    onMount(() => {
        isTester = !window.location.search.includes('@isPlaywright=true')
    })

    const switchBox = () => {
        toggle = !toggle
        if (isTester) requestAnimationFrame(() => requestAnimationFrame(inspect))
    }

    const steps: TesterStep[] = [
        {
            text: 'Click Switch.',
            expected:
                'The old box fades out while the new one fades in on the same spot, over one second. The chip reads POPPED and shows the style nonce abc123.'
        },
        {
            text: 'Click "CSP on" (reloads the page with a Content Security Policy), then Switch.',
            expected: 'Same as step 1. The policy allows the style because its nonce matches.'
        },
        {
            text: 'Click "CSP on, wrong nonce" (reloads), then Switch.',
            expected:
                'The browser blocks the style, so the old box is not popped out: the new box appears below it and jumps up when the old one is removed. The chip reads IN FLOW. This is the failure the nonce prevents.'
        }
    ]
</script>

<svelte:head>
    <title>MotionConfig · nonce</title>
    {#if data.csp}
        <!-- Vite's dev client copies this nonce onto the styles it injects. -->
        <meta property="csp-nonce" {...{ nonce: data.policyNonce }} />
        <meta
            http-equiv="content-security-policy"
            content="style-src-elem 'self' 'nonce-{data.policyNonce}'"
        />
    {/if}
</svelte:head>

<div class="fixture">
    <nav class="bar">
        <button data-testid="switch" type="button" onclick={switchBox}>Switch</button>
        <a data-testid="csp-off" data-sveltekit-reload href="?">CSP off</a>
        <a data-testid="csp-on" data-sveltekit-reload href="?csp">CSP on</a>
        <a data-testid="csp-wrong" data-sveltekit-reload href="?csp&nonce=wrong">
            CSP on, wrong nonce
        </a>
    </nav>

    <MotionConfig nonce={data.nonce}>
        <div class="stage">
            <AnimatePresence mode="popLayout" present={toggle}>
                {#snippet child()}
                    <motion.div
                        data-testid="box-a"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        {transition}
                        style="{boxStyle} background: white;"
                    >
                        A
                    </motion.div>
                {/snippet}
            </AnimatePresence>
            <AnimatePresence mode="popLayout" present={!toggle}>
                {#snippet child()}
                    <motion.div
                        data-testid="box-b"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        {transition}
                        style="{boxStyle} background: blue;"
                    >
                        B
                    </motion.div>
                {/snippet}
            </AnimatePresence>
        </div>

        <motion.div
            data-testid="appear-inside"
            class="appear"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            {transition}
        >
            Server-rendered, inside MotionConfig
        </motion.div>
    </MotionConfig>

    <motion.div
        data-testid="appear-outside"
        class="appear"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        {transition}
    >
        Server-rendered, outside MotionConfig
    </motion.div>
</div>

<TesterPanel
    eyebrow="Motion 15.0.3 · MotionConfig-nonce.tsx"
    title="MotionConfig: nonce"
    {steps}
    status="Covered by e2e/utilities/motion-config-nonce.spec.ts."
>
    {#snippet checks()}
        <p>
            <code>AnimatePresence mode="popLayout"</code> injects a <code>&lt;style&gt;</code> to
            lift the exiting element out of the layout. Under a Content Security Policy that style
            only applies if it carries the policy's nonce, which
            <code>&lt;MotionConfig nonce&gt;</code> supplies.
        </p>
        <p>
            MotionConfig nonce on this load: <b>{data.nonce}</b>. Policy:
            <b>{data.csp ? `on (allows ${data.policyNonce})` : 'off'}</b>.
        </p>
    {/snippet}
    {#snippet summary()}
        {#if popped === null}
            Click Switch to measure.
        {:else}
            <span class="verdict" class:ok={popped} class:bad={!popped}>
                {popped ? 'POPPED' : 'IN FLOW'}
            </span>
            Style nonce: <b>{styleNonce || 'none'}</b>
        {/if}
    {/snippet}
</TesterPanel>

<style>
    .fixture {
        display: flex;
        flex-direction: column;
        gap: 24px;
        align-self: flex-start;
        padding: 24px;
        color: #e5e7eb;
    }
    .bar {
        display: flex;
        gap: 8px;
        align-items: center;
    }
    .bar button,
    .bar a {
        padding: 6px 12px;
        border: 1px solid #ccd6e2;
        border-radius: 8px;
        background: #fff;
        color: #182437;
        font-size: 14px;
        text-decoration: none;
        cursor: pointer;
    }
    .stage {
        position: relative;
        display: flex;
        flex-direction: column;
        min-height: 220px;
        color: #111827;
    }
    .fixture :global(.appear) {
        font-size: 14px;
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
