<script lang="ts">
    import { motion } from '$lib/motion'
    import { useMotionValue, type MotionValue } from '$lib/utils/motionValue.svelte'

    /**
     * Test harness for a draggable element whose drag axis is a reactive
     * (`$state`-backed) MotionValue passed through `style`, as `Reorder.Item`
     * and the mobile-drawer demo do. `onValue` hands the value to the spec.
     */
    let { onValue }: { onValue?: (x: MotionValue<number>) => void } = $props()

    const x = useMotionValue(0)
    // svelte-ignore state_referenced_locally
    onValue?.(x)
</script>

<motion.div data-testid="draggable" drag="x" style={{ x }}>drag</motion.div>
