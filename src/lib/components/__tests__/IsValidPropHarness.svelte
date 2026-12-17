<script lang="ts">
    import { domAnimation, LazyMotion, m, motion, MotionConfig } from '$lib'
    import type { IsValidProp } from '$lib/types.js'

    /**
     * Motion elements inside and outside a `MotionConfig isValidProp`, plus a
     * nested config. Port of the components in upstream
     * `components/MotionConfig/__tests__/index.test.tsx:7-76`, with SVG, `m`,
     * event-listener, `class` and motion-prop cases added.
     */
    // eslint-disable-next-line svelte/no-unused-props -- this harness must test omitted versus explicitly undefined props
    let props: {
        isValidProp?: IsValidProp
        innerIsValidProp?: IsValidProp
        onclick?: (event: MouseEvent) => void
    } = $props()

    const hasInner = $derived(Object.prototype.hasOwnProperty.call(props, 'innerIsValidProp'))
</script>

<MotionConfig isValidProp={props.isValidProp}>
    <motion.div
        data-testid="inside"
        id="inside"
        class="box"
        style="width: 10px"
        data-foo="bar"
        data-bar="foo"
        layoutId="card"
        drag="x"
        animate={{ opacity: 1 }}
        fx
        onclick={props.onclick}
    ></motion.div>
    <motion.svg data-testid="svg" data-foo="bar" data-bar="foo" viewBox="0 0 10 10">
        <motion.path data-testid="path" data-foo="bar" data-bar="foo" d="M0 0L10 10" />
    </motion.svg>
    <LazyMotion features={domAnimation}>
        <m.div data-testid="lazy" data-foo="bar" data-bar="foo"></m.div>
    </LazyMotion>
    {#if hasInner}
        <MotionConfig isValidProp={props.innerIsValidProp}>
            <motion.div data-testid="inner" data-foo="bar" data-bar="foo"></motion.div>
        </MotionConfig>
    {/if}
    <motion.div data-testid="after" data-foo="bar" data-bar="foo"></motion.div>
</MotionConfig>
<motion.div data-testid="outside" data-foo="bar" data-bar="foo" class="box"></motion.div>
