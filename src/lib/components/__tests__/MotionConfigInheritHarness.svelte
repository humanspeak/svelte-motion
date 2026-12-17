<script lang="ts">
    import MotionConfig from '$lib/components/MotionConfig.svelte'
    import { getMotionConfig } from '$lib/components/motionConfig.context.js'
    import type { MotionConfigProps } from '$lib/types.js'

    /**
     * An outer `MotionConfig` around an inner one whose props are spread, so a
     * test can omit a prop (the key is absent from `inner`) or pass it as an
     * explicit `undefined` (the key is present).
     */
    let { outer = {}, inner = {} }: { outer?: MotionConfigProps; inner?: MotionConfigProps } =
        $props()
</script>

{#snippet probe()}
    {@const config = getMotionConfig()}
    <span
        data-testid="config-probe"
        data-transition={JSON.stringify(config?.transition) ?? 'none'}
        data-reduced={config?.reducedMotion ?? 'none'}
        data-skip={String(config?.skipAnimations ?? 'none')}
        data-nonce={config?.nonce ?? 'none'}
        data-validator={config?.isValidProp ? String(config.isValidProp('data-foo')) : 'none'}
    ></span>
{/snippet}

<MotionConfig {...outer}>
    <MotionConfig {...inner}>
        {@render probe()}
    </MotionConfig>
</MotionConfig>
