<script lang="ts">
    import { MotionConfig, motion, type IsValidProp } from '@humanspeak/svelte-motion'
    import { tick } from 'svelte'

    // `isValidProp` is asked about every prop on the motion components below
    // the config, motion props included. Return `true` only for the props that
    // belong on the DOM element. Event listeners are never passed to it, so
    // they always reach the element.
    const BASE = new Set(['class', 'type'])
    const VALIDATORS = {
        'no validator': undefined,
        'allow data-*': (key) => BASE.has(key) || key.startsWith('data-'),
        'base only': (key) => BASE.has(key)
    } as const satisfies Record<string, IsValidProp | undefined>

    type Choice = keyof typeof VALIDATORS
    const CHOICES = Object.keys(VALIDATORS) as Choice[]

    let choice = $state<Choice>('allow data-*')
    let box = $state<HTMLElement | null>(null)
    let attributes = $state<string[]>([])
    let taps = $state(0)

    // Read the element's real attributes after each change.
    $effect(() => {
        void choice
        void tick().then(() => {
            attributes = (box?.getAttributeNames() ?? []).filter(
                (name) => name === 'variant' || name === 'tone' || name.startsWith('data-')
            )
        })
    })
</script>

<!-- dk-strip: docs-kit positioning shell — stripped from the published code. -->
<div class="dk-demo-shell">
    <div class="strip">
        <div class="strip-head">
            <span class="micro">// motion-config · isValidProp</span>
            <span class="micro state">taps: {taps}</span>
        </div>

        <div class="stage">
            <MotionConfig isValidProp={VALIDATORS[choice]}>
                <motion.button
                    bind:ref={box}
                    type="button"
                    class="box"
                    variant="primary"
                    tone="loud"
                    data-track="cta"
                    whileTap={{ scale: 0.94 }}
                    onclick={() => (taps += 1)}
                >
                    Tap me
                </motion.button>
            </MotionConfig>
        </div>

        <div class="info">
            <span class="micro">attributes on the element</span>
            <p class="attrs">
                {#each attributes as name (name)}
                    <code>{name}</code>
                {:else}
                    <span class="hint">none</span>
                {/each}
            </p>
            <fieldset class="segmented" aria-label="MotionConfig isValidProp">
                {#each CHOICES as option (option)}
                    <label class="seg">
                        <input type="radio" name="validator" value={option} bind:group={choice} />
                        <span>{option}</span>
                    </label>
                {/each}
            </fieldset>
            <p class="hint">
                The button is given <code>variant</code>, <code>tone</code> and
                <code>data-track</code>. Its <code>onclick</code> keeps working under every validator.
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
        height: 9rem;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .strip :global(.box) {
        padding: 0.9rem 1.6rem;
        border: 1px solid var(--brut-ink, #0a0a0a);
        background: var(--brut-bg-2, #eef4f1);
        box-shadow: 6px 6px 0 var(--brut-rule, #d6dedb);
        font-family: var(--brut-mono, monospace);
        font-size: 0.8125rem;
        color: var(--brut-ink, #0a0a0a);
        cursor: pointer;
    }

    .info {
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
        border-top: 1px dashed var(--brut-rule-2, #bbc4c0);
        padding-top: 0.75rem;
    }

    .attrs {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
        min-height: 1.6rem;
        margin: 0;
    }

    .attrs code {
        padding: 0.1rem 0.4rem;
        border: 1px solid var(--brut-rule-2, #bbc4c0);
        font-family: var(--brut-mono, monospace);
        font-size: 0.6875rem;
        color: var(--brut-ink-2, #525252);
    }

    .segmented {
        display: flex;
        margin: 0;
        padding: 0;
        border: 1px solid var(--brut-rule-2, #bbc4c0);
    }

    .seg {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0.4rem 0.5rem;
        font-family: var(--brut-mono, monospace);
        font-size: 0.6875rem;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: var(--brut-ink-2, #525252);
        cursor: pointer;
        border-left: 1px solid var(--brut-rule-2, #bbc4c0);
    }

    .seg:first-of-type {
        border-left: none;
    }

    .seg input {
        position: absolute;
        opacity: 0;
        pointer-events: none;
    }

    .seg:has(input:checked) {
        background: var(--brut-accent, #247768);
        color: var(--brut-accent-ink, #f8fcfb);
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
