<script lang="ts">
    import AnimatePresence from '$lib/components/AnimatePresence.svelte'
    import type { AnimatePresenceMode } from '$lib/types'
    import { motion } from '$lib/motion'

    /**
     * Owned `AnimatePresence` boundaries (`present` + `child`, which go
     * through `PresenceChild.svelte`) for the inert-exit spec. Port of the
     * components in upstream `AnimatePresence/__tests__/inert.test.tsx` @
     * v15.0.0.
     *
     * `inner` set: an outer exiting card holding a nested boundary whose own
     * child is toggled by `inner`. `inert`: the child already had `inert`.
     */
    let {
        present = true,
        mode = 'sync',
        inert = false,
        inner = undefined
    }: {
        present?: boolean
        mode?: AnimatePresenceMode
        inert?: boolean
        inner?: boolean
    } = $props()

    const exit = { opacity: 0, transition: { duration: 10 } }
</script>

{#if inner === undefined}
    <AnimatePresence {mode} {present}>
        {#snippet child()}
            <motion.div
                data-testid="a"
                style="width:50px;height:50px"
                inert={inert || undefined}
                {exit}
            />
        {/snippet}
    </AnimatePresence>
{:else}
    <AnimatePresence {present}>
        {#snippet child()}
            <motion.div data-testid="outer" {exit}>
                <AnimatePresence present={inner}>
                    {#snippet child()}
                        <motion.div data-testid="inner" {exit} />
                    {/snippet}
                </AnimatePresence>
            </motion.div>
        {/snippet}
    </AnimatePresence>
{/if}
