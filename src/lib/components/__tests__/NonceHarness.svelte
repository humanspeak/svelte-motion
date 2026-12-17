<script lang="ts">
    import AnimatePresence from '$lib/components/AnimatePresence.svelte'
    import MotionConfig from '$lib/components/MotionConfig.svelte'
    import { motion } from '$lib/motion'
    import type { MotionConfigProps } from '$lib/types.js'

    /**
     * An owned `AnimatePresence mode="popLayout"` boundary under two nested
     * `MotionConfig`s. `outer` and `inner` are spread, so a test can omit
     * `nonce` or pass it as an explicit `undefined`.
     */
    let {
        present,
        outer = {},
        inner = {}
    }: { present: boolean; outer?: MotionConfigProps; inner?: MotionConfigProps } = $props()
</script>

<MotionConfig {...outer}>
    <MotionConfig {...inner}>
        <AnimatePresence mode="popLayout" {present}>
            {#snippet child()}
                <motion.div
                    data-testid="item"
                    style="width:50px;height:50px"
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.5 }}
                />
            {/snippet}
        </AnimatePresence>
    </MotionConfig>
</MotionConfig>
