<script lang="ts">
    import {
        motion,
        useAnimationControls,
        useMotionValue,
        type AnimationControls,
        type Variants
    } from '$lib'

    type Props = {
        /** Receives the controls once the probe has mounted. */
        onReady: (controls: AnimationControls) => void
        /** Optional variants table for label and dynamic-variant tests. */
        variants?: Variants
        /** Optional `custom` value forwarded to resolvers and dynamic variants. */
        custom?: unknown
    }

    let { onReady, variants, custom }: Props = $props()

    const x = useMotionValue(0)
    /** Reads the box's style MotionValue `x`. */
    export const getX = () => x.get()

    const controls = useAnimationControls()

    $effect(() => {
        onReady(controls)
    })
</script>

<motion.div data-testid="box" animate={controls} {variants} {custom} style={{ x }} />
