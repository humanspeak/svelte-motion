<script lang="ts">
    import { AnimatePresence, MotionConfig, motion } from '@humanspeak/svelte-motion'

    // In a real app the nonce comes from the server, fresh on every response,
    // and matches the one in the Content-Security-Policy header.
    const NONCE = 'abc123'

    let showA = $state(false)
    let styleNonce = $state<string | null>(null)

    const swap = () => {
        showA = !showA
        // popLayout appends its rule to <head>. Read the nonce it was given.
        requestAnimationFrame(() => {
            styleNonce = Array.from(document.head.querySelectorAll('style')).at(-1)?.nonce ?? ''
        })
    }
</script>

<!-- dk-strip: docs-kit positioning shell — stripped from the published code. -->
<div class="dk-demo-shell">
    <div class="strip">
        <div class="strip-head">
            <span class="micro">// motion-config · nonce</span>
            <span class="micro state">style nonce: {styleNonce ?? '…'}</span>
        </div>

        <div class="stage">
            <MotionConfig nonce={NONCE}>
                <AnimatePresence mode="popLayout" present={showA}>
                    {#snippet child()}
                        <motion.div
                            class="box"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.6 }}
                        >
                            A
                        </motion.div>
                    {/snippet}
                </AnimatePresence>
                <AnimatePresence mode="popLayout" present={!showA}>
                    {#snippet child()}
                        <motion.div
                            class="box alt"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.6 }}
                        >
                            B
                        </motion.div>
                    {/snippet}
                </AnimatePresence>
            </MotionConfig>
        </div>

        <div class="info">
            <button type="button" class="swap" onclick={swap}>Switch</button>
            <p class="hint">
                <code>popLayout</code> lifts the exiting box out of the layout with an injected
                <code>&lt;style&gt;</code>. Under a Content Security Policy that style only applies
                when it carries the policy's nonce.
            </p>
        </div>
    </div>
</div>

<style>
    .dk-demo-shell {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1.5rem;
        min-height: 460px;
    }

    .strip {
        width: 100%;
        max-width: 420px;
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
    }

    .micro {
        font-family: var(--brut-mono, monospace);
        font-size: 0.6875rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--brut-ink-3, #9a9a9a);
    }

    .state {
        color: var(--brut-accent, #247768);
    }

    .strip-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        border-bottom: 1px dashed var(--brut-rule-2, #bbc4c0);
        padding-bottom: 0.5rem;
    }

    .stage {
        position: relative;
        height: 11rem;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
    }

    .strip :global(.box) {
        display: grid;
        place-items: center;
        width: 108px;
        height: 108px;
        border: 1px solid var(--brut-ink, #0a0a0a);
        background: var(--brut-bg-2, #eef4f1);
        box-shadow: 6px 6px 0 var(--brut-rule, #d6dedb);
        font-family: var(--brut-mono, monospace);
        color: var(--brut-ink, #0a0a0a);
    }

    .strip :global(.box.alt) {
        background: var(--brut-accent, #247768);
        color: var(--brut-accent-ink, #f8fcfb);
    }

    .info {
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
        border-top: 1px dashed var(--brut-rule-2, #bbc4c0);
        padding-top: 0.75rem;
    }

    .swap {
        padding: 0.4rem 0.5rem;
        border: 1px solid var(--brut-rule-2, #bbc4c0);
        background: var(--brut-accent, #247768);
        font-family: var(--brut-mono, monospace);
        font-size: 0.6875rem;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: var(--brut-accent-ink, #f8fcfb);
        cursor: pointer;
    }

    .hint {
        margin: 0;
        font-size: 0.6875rem;
        color: var(--brut-ink-3, #9a9a9a);
    }

    .hint code {
        font-family: var(--brut-mono, monospace);
        color: var(--brut-ink-2, #525252);
    }
</style>
