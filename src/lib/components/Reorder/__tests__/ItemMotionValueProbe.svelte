<script lang="ts">
    import type { RawMotionValue } from '$lib/utils/motionValue.svelte'
    import { Reorder } from '$lib/reorder'

    let { x, y }: { x: RawMotionValue<number>; y?: RawMotionValue<number> } = $props()
</script>

<Reorder.Group values={[0]} onReorder={() => {}}>
    <Reorder.Item value={0} style={y ? { x, y } : { x }} data-testid="probe-item">zero</Reorder.Item
    >
</Reorder.Group>
