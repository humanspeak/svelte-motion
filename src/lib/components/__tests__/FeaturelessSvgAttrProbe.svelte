<script lang="ts">
    import { LazyMotion, m, useMotionValue, type LazyFeatureBundle } from '$lib'

    type Props = {
        /** Async feature loader for `<LazyMotion>`. */
        loader: LazyFeatureBundle
        /** Optional `initial.cx` passed to `<m.circle>`. */
        initialCx?: number
    }

    let { loader, initialCx }: Props = $props()

    const cx = useMotionValue(0)
    /** Updates the circle's attribute MotionValue `cx`. */
    export const setCx = (value: number) => cx.set(value)
    /** Reads the circle's attribute MotionValue `cx`. */
    export const getCx = () => cx.get()
</script>

<LazyMotion features={loader}>
    <svg width="300" height="60">
        <m.circle
            data-testid="circle"
            {cx}
            cy={30}
            r={16}
            initial={initialCx !== undefined ? { cx: initialCx } : undefined}
        />
    </svg>
</LazyMotion>
