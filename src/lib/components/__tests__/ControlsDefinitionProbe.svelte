<script lang="ts">
    import { motion, useAnimationControls, useMotionValue, type AnimationControls } from '$lib'

    type Props = {
        /** Receives the controls once the probe has mounted. */
        onReady: (controls: AnimationControls) => void
    }

    let { onReady }: Props = $props()

    const x = useMotionValue(0)
    /** Reads the box's style MotionValue `x`. */
    export const getX = () => x.get()

    const controls = useAnimationControls()

    $effect(() => {
        onReady(controls)
    })
</script>

<motion.div data-testid="box" animate={controls} style={{ x }} />
