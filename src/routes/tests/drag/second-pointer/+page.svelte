<script lang="ts">
    /**
     * A drag belongs to the pointer that started it (Motion 15.0.3).
     *
     * motion-dom's `PanSession` now records the `pointerId` of the press and
     * ignores moves and releases from any other pointer (upstream #4156,
     * `97811f406`). A press by a second pointer on the dragged element ends
     * the first drag instead of being lost (`8cc4c85be`). Touch and mouse can
     * each be "primary" at the same time, so before 15.0.3 a mouse click
     * elsewhere ended a finger's drag, and a mouse move dragged the card.
     *
     * Checking this by hand needs two real pointers (a touch screen plus a
     * mouse or trackpad). `e2e/drag/second-pointer.spec.ts` covers it with
     * synthetic pointer events; `e2e/drag/selection-scroll.spec.ts` uses the
     * card as its "drag outside a scroller" case.
     *
     * The `data-testid` and `data-drag-*` attributes are what the specs read;
     * keep them stable.
     */
    import { motion } from '$lib'
    import { onMount } from 'svelte'
    import TesterPanel, { type TesterStep } from '../../layout/_parity/TesterPanel.svelte'

    let starts = $state(0)
    let ends = $state(0)

    // Readouts are for human testers only; never shown under Playwright.
    let isTester = $state(false)
    onMount(() => {
        isTester = !window.location.search.includes('@isPlaywright=true')
    })

    const steps: TesterStep[] = [
        {
            text: 'Hold the card with one finger and drag. Click anywhere else with the mouse. Keep dragging with the finger.',
            expected:
                'The card keeps following the finger; the Ends counter stays at 0 until the finger lifts.'
        },
        {
            text: 'Lift the finger.',
            expected: 'Ends goes up by one.'
        },
        {
            text: 'Drag the card with a finger, then press the card with the mouse while the finger is still down.',
            expected:
                'The finger’s drag ends (Ends goes up by one) and moving the finger no longer moves the card.'
        }
    ]
</script>

<div class="fixture">
    <div class="stage">
        <motion.div
            drag
            dragMomentum={false}
            onDragStart={() => starts++}
            onDragEnd={() => ends++}
            data-drag-starts={starts}
            data-drag-ends={ends}
            data-testid="drag-card"
            style="width:100px;height:100px;background:#a3e635;border-radius:8px;cursor:grab;touch-action:none;user-select:none;"
        />
    </div>
    <p class="text" data-testid="selectable-text">
        This paragraph is selectable text. Pressing a pointer here while the card is being dragged
        by another pointer must not end or move that drag.
    </p>
</div>

<TesterPanel
    eyebrow="Motion 15.0.3 · PanSession pointer matching"
    title="Drag: a second pointer"
    {steps}
    status="Needs two real pointers to check by hand. Covered with synthetic pointer events by e2e/drag/second-pointer.spec.ts."
>
    {#snippet checks()}
        <p>
            A drag ends only on the release of the pointer that started it, and only that pointer
            moves the card. A press by another pointer on the card ends the first drag.
        </p>
    {/snippet}
    {#snippet summary()}
        {#if isTester}
            Starts: <b>{starts}</b> · Ends: <b>{ends}</b>
        {/if}
    {/snippet}
</TesterPanel>

<style>
    .stage {
        height: 320px;
        display: grid;
        place-items: center;
    }

    .text {
        max-width: 480px;
        margin: 0 auto;
    }
</style>
