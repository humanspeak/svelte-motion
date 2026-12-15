<script lang="ts">
    /**
     * Vanilla `drag()` releases through its own numeric driver (Motion
     * 15.0.3, `gestures/drag/release.ts`, `bd5027221`). A small port of
     * upstream's two fixtures for the browser tests added with it:
     *
     * - `?case=rotate` ↔ `dev/html/public/playwright/gestures/drag-animate.html?target=160`:
     *   an x-only drag whose release settles at 160px, while `animate()`
     *   rotates the same element. Both write the one transform.
     * - `?case=percentage` ↔ `dev/html/public/playwright/gestures/drag-basic.html?x=200&percentage=true&return=x`:
     *   the box starts at `x: '200%'`; a press without a drag snaps x back
     *   to 0 (`snapToOrigin: 'x'`) and fires no drag events.
     *
     * `window.dragEvents` records `'start'`, `'end'` and `'animated'`;
     * `window.animateBox` animates the box in the rotate case. The
     * `data-testid` and both globals are what `e2e/drag/vanilla-release.spec.ts`
     * reads; keep them stable.
     */
    import { page } from '$app/state'
    import { animate, drag } from '$lib'
    import { onMount } from 'svelte'
    import TesterPanel, { type TesterStep } from '../../layout/_parity/TesterPanel.svelte'

    type Case = 'rotate' | 'percentage'

    const testCase: Case =
        page.url.searchParams.get('case') === 'percentage' ? 'percentage' : 'rotate'

    let box = $state<HTMLElement | null>(null)

    /** A link to one case. Only the tester panel links here, never Playwright. */
    const caseHref = (next: Case) => `?case=${next}`

    onMount(() => {
        if (!box) return
        const el = box
        const events: string[] = []
        const target = window as unknown as {
            dragEvents: string[]
            animateBox?: (target: Record<string, number>, duration?: number) => Promise<void>
        }
        target.dragEvents = events
        const onStart = () => events.push('start')
        const onEnd = () => events.push('end')

        let stop: () => void
        if (testCase === 'rotate') {
            stop = drag(el, {
                axis: 'x',
                elastic: 0,
                momentum: false,
                transition: { modifyTarget: () => 160, timeConstant: 50 },
                onStart,
                onEnd
            })
            target.animateBox = (to, duration = 0.2) =>
                animate(el, to, { duration, ease: 'linear' }).then(() => {
                    events.push('animated')
                })
        } else {
            animate(el, { x: '200%', y: 0 }, { duration: 0 })
            stop = drag(el, { snapToOrigin: 'x', elastic: 0, momentum: false, onStart, onEnd })
        }

        return () => {
            stop()
            delete target.animateBox
        }
    })

    const steps: TesterStep[] = [
        {
            text: 'Rotate case: click “Rotate 90° over 1s”, then within that second drag the box about 40px right and release.',
            expected:
                'On release the box glides to 160px right while it turns 90°; it ends at 160px, rotated, with no jump back.',
            action: {
                label: 'Rotate 90° over 1s',
                run: () => {
                    const target = window as unknown as {
                        animateBox?: (to: Record<string, number>, duration?: number) => unknown
                    }
                    target.animateBox?.({ rotate: 90 }, 1)
                }
            }
        },
        {
            text: 'Percentage case: click the box once without moving the pointer.',
            expected:
                'The box, which starts 100px right of its slot (200% of its width), snaps back to its slot; no drag start or end is logged.'
        }
    ]
</script>

<div class="fixture">
    <div bind:this={box} class="box" data-testid="box"></div>
</div>

<TesterPanel
    eyebrow="Motion 15.0.3 · gestures/drag/release.ts"
    title="Drag: vanilla drag() release"
    {steps}
    status="Covered by e2e/drag/vanilla-release.spec.ts."
>
    {#snippet checks()}
        <p>
            Vanilla <code>drag()</code> releases through its own driver, sharing the element's
            transform with <code>animate()</code>.
        </p>
        <p>
            Cases: <a href={caseHref('rotate')}>rotate</a> (release settles at 160px while a
            rotation runs) · <a href={caseHref('percentage')}>percentage</a> (a click snaps a 200%
            offset back to 0). Current: <b>{testCase}</b>.
        </p>
    {/snippet}
</TesterPanel>

<style>
    .fixture {
        margin: 0;
        padding: 0;
    }

    .box {
        width: 50px;
        height: 50px;
        background: #f87171;
        touch-action: none;
        user-select: none;
    }
</style>
