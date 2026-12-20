<script lang="ts">
    import { motion } from '$lib'
    import type { Variants } from '$lib/types.js'

    let {
        parentVariants,
        childVariants,
        initial = 'hidden',
        animate = 'visible',
        count = 3
    }: {
        parentVariants: Variants
        childVariants: Variants
        initial?: string | false
        animate?: string
        count?: number
    } = $props()
</script>

<motion.ul data-testid="parent" variants={parentVariants} {initial} {animate}>
    {#each Array.from({ length: count }, (_, i) => i) as i (i)}
        <motion.li data-testid={`child-${i}`} variants={childVariants}></motion.li>
    {/each}
</motion.ul>
