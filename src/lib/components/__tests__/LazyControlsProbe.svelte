<script lang="ts">
    import {
        LazyMotion,
        m,
        useMotionValue,
        type AnimationControls,
        type LazyFeatureBundle
    } from '$lib'
    import { useAnimationControls } from '$lib/m'

    type Props = {
        /** Async feature loader for the `<LazyMotion>` around both boxes. */
        loader: LazyFeatureBundle
        /** Receives the controls once the probe has mounted. */
        onReady: (controls: AnimationControls) => void
    }

    let { loader, onReady }: Props = $props()

    const x = useMotionValue(0)
    const y = useMotionValue(0)
    /** Reads the first box's style MotionValue `x`. */
    export const getX = () => x.get()
    /** Reads the second box's style MotionValue (its `x`). */
    export const getY = () => y.get()
    /** Whether the first box's MotionValue is animating. */
    export const isXAnimating = () => x.isAnimating()
    /** Whether the second box's MotionValue is animating. */
    export const isYAnimating = () => y.isAnimating()

    const controls = useAnimationControls()

    $effect(() => {
        onReady(controls)
    })
</script>

<LazyMotion features={loader}>
    <m.div data-testid="a" animate={controls} style={{ x }} />
    <m.div data-testid="b" animate={controls} style={{ x: y }} />
</LazyMotion>
