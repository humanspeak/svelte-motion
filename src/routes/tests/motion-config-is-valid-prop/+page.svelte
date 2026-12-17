<script lang="ts">
    /**
     * `<MotionConfig isValidProp>` decides which props reach the DOM element.
     * The boxes mirror upstream's
     * `components/MotionConfig/__tests__/index.test.tsx:7-76`: one inside the
     * config, one in a nested config with its own validator, one after the
     * nested config, and one outside any config.
     */
    import { MotionConfig, motion, type IsValidProp } from '$lib'
    import { tick } from 'svelte'
    import TesterPanel, { type TesterStep } from '../layout/_parity/TesterPanel.svelte'

    type Mode = 'none' | 'block-foo' | 'block-bar' | 'dom-only'

    const validators: Record<Mode, IsValidProp | undefined> = {
        none: undefined,
        'block-foo': (key) => key !== 'data-foo',
        'block-bar': (key) => key !== 'data-bar',
        // Says no to the motion prop too, so `custom` stays off the element.
        'dom-only': (key) => key !== 'custom'
    }
    const labels: Record<Mode, string> = {
        none: 'No validator',
        'block-foo': 'Block data-foo',
        'block-bar': 'Block data-bar',
        'dom-only': 'Block custom'
    }
    const blockInner: IsValidProp = (key) => key !== 'data-inner'

    let mode = $state<Mode>('block-foo')
    let clicks = $state(0)

    const boxes = ['inside', 'nested', 'after', 'outside'] as const
    type Box = (typeof boxes)[number]
    const refs = $state<Record<Box, HTMLElement | null>>({
        inside: null,
        nested: null,
        after: null,
        outside: null
    })
    let attributes = $state<Record<Box, string>>({ inside: '', nested: '', after: '', outside: '' })

    /** The attributes worth showing: everything but the fixture's own plumbing. */
    const listAttributes = (element: HTMLElement | null): string =>
        element
            ? element
                  .getAttributeNames()
                  .filter((name) => !['style', 'class', 'data-testid'].includes(name))
                  .filter((name) => !name.startsWith('data-playwright') && name !== 'data-path')
                  .filter((name) => name !== 'data-is-loaded' && name !== 'tabindex')
                  .sort()
                  .join(' ')
            : ''

    $effect(() => {
        void mode
        void tick().then(() => {
            for (const box of boxes) attributes[box] = listAttributes(refs[box])
        })
    })

    const expected: Record<Mode, Record<Box, string>> = {
        none: {
            inside: 'data-bar data-foo data-inner',
            // The nested config keeps its own validator.
            nested: 'data-bar data-foo',
            after: 'data-bar data-foo data-inner',
            outside: 'data-bar data-foo data-inner'
        },
        'block-foo': {
            inside: 'custom data-bar data-inner',
            nested: 'data-bar data-foo',
            after: 'data-bar data-inner',
            outside: 'data-bar data-foo data-inner'
        },
        'block-bar': {
            inside: 'custom data-foo data-inner',
            nested: 'data-bar data-foo',
            after: 'data-foo data-inner',
            outside: 'data-bar data-foo data-inner'
        },
        'dom-only': {
            inside: 'data-bar data-foo data-inner',
            nested: 'data-bar data-foo',
            after: 'data-bar data-foo data-inner',
            outside: 'data-bar data-foo data-inner'
        }
    }
    const matches = $derived(boxes.every((box) => attributes[box] === expected[mode][box]))

    const steps: TesterStep[] = [
        {
            text: 'Click each validator button in turn and read the attribute list under every box.',
            expected:
                'Block data-foo removes data-foo from "Inside" and "After" only. Block data-bar removes data-bar from those two instead. "Nested" always loses data-inner and nothing else, because its own validator replaces the outer one. "Outside" never changes. The chip stays MATCH.'
        },
        {
            text: 'Compare the "Inside" list under No validator, Block data-foo and Block custom.',
            expected:
                'With no validator there is no custom attribute. Under Block data-foo and Block data-bar "Inside" gains custom="card": those validators say yes to every other key, motion props included, so the custom motion prop is rendered, as in Framer Motion. Block custom says no to it, so it is gone again.'
        },
        {
            text: 'With any validator selected, click the "Inside" box.',
            expected:
                'The click count goes up every time. Event listeners are never passed to the validator.'
        }
    ]
</script>

<svelte:head>
    <title>MotionConfig · isValidProp</title>
</svelte:head>

<div class="fixture">
    <div class="bar">
        {#each Object.keys(validators) as Mode[] as option (option)}
            <button
                type="button"
                data-testid="mode-{option}"
                aria-pressed={mode === option}
                onclick={() => (mode = option)}
            >
                {labels[option]}
            </button>
        {/each}
    </div>

    <p class="count">Clicks on "Inside": <b data-testid="clicks">{clicks}</b></p>

    <div class="boxes">
        <MotionConfig isValidProp={validators[mode]}>
            <div class="cell">
                <motion.div
                    bind:ref={refs.inside}
                    data-testid="inside"
                    class="box"
                    data-foo="bar"
                    data-bar="foo"
                    data-inner="inner"
                    custom="card"
                    onclick={() => (clicks += 1)}
                >
                    Inside
                </motion.div>
                <code data-testid="inside-attrs">{attributes.inside}</code>
            </div>
            <MotionConfig isValidProp={blockInner}>
                <div class="cell">
                    <motion.div
                        bind:ref={refs.nested}
                        data-testid="nested"
                        class="box"
                        data-foo="bar"
                        data-bar="foo"
                        data-inner="inner"
                    >
                        Nested
                    </motion.div>
                    <code data-testid="nested-attrs">{attributes.nested}</code>
                </div>
            </MotionConfig>
            <div class="cell">
                <motion.div
                    bind:ref={refs.after}
                    data-testid="after"
                    class="box"
                    data-foo="bar"
                    data-bar="foo"
                    data-inner="inner"
                >
                    After
                </motion.div>
                <code data-testid="after-attrs">{attributes.after}</code>
            </div>
        </MotionConfig>
        <div class="cell">
            <motion.div
                bind:ref={refs.outside}
                data-testid="outside"
                class="box"
                data-foo="bar"
                data-bar="foo"
                data-inner="inner"
            >
                Outside
            </motion.div>
            <code data-testid="outside-attrs">{attributes.outside}</code>
        </div>
    </div>
</div>

<TesterPanel
    eyebrow="Motion 15.0.3 · MotionConfig/__tests__/index.test.tsx"
    title="MotionConfig: isValidProp"
    {steps}
    status="Covered by e2e/utilities/motion-config-is-valid-prop.spec.ts."
>
    {#snippet checks()}
        <p>
            <code>&lt;MotionConfig isValidProp&gt;</code> is asked about every prop on the motion components
            below it and keeps the ones it rejects off the DOM element. A nested config replaces the validator
            for its own children only.
        </p>
        <p>The list under each box is the element's live attributes.</p>
    {/snippet}
    {#snippet summary()}
        <span class="verdict" class:ok={matches} class:bad={!matches}>
            {matches ? 'MATCH' : 'MISMATCH'}
        </span>
        Validator: <b>{labels[mode]}</b>
    {/snippet}
</TesterPanel>

<style>
    .fixture {
        display: flex;
        flex-direction: column;
        gap: 20px;
        align-self: flex-start;
        padding: 24px;
        color: #e5e7eb;
    }
    .bar {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }
    .bar button {
        padding: 6px 12px;
        border: 1px solid #ccd6e2;
        border-radius: 8px;
        background: #fff;
        color: #182437;
        cursor: pointer;
    }
    .bar button[aria-pressed='true'] {
        background: #182437;
        color: #fff;
    }
    .count {
        margin: 0;
        font-size: 14px;
    }
    .boxes {
        display: grid;
        grid-template-columns: repeat(2, 300px);
        gap: 24px;
    }
    .cell {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }
    .cell code {
        min-height: 2.6em;
        font-size: 13px;
    }
    .fixture :global(.box) {
        display: grid;
        place-items: center;
        width: 120px;
        height: 80px;
        border-radius: 12px;
        background: #7c3aed;
        color: #fff;
        cursor: pointer;
        user-select: none;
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
