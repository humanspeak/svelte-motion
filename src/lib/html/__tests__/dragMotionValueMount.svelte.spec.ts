import type { MotionValue } from '$lib/utils/motionValue.svelte'
import { render, screen } from '@testing-library/svelte'
import { elementDragControls, visualElementStore } from 'motion-dom'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import DragMotionValueHarness from './DragMotionValueHarness.svelte'

// jsdom has no ResizeObserver.
class FakeResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
}

beforeAll(() => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
})

afterAll(() => {
    vi.unstubAllGlobals()
})

describe('a motion element bound to a reactive MotionValue', () => {
    // Motion 15 binds a value by reading it (`MotionNode.set`, which
    // `VisualElement.mount()` runs for every value). Run inside a tracked
    // Svelte effect, that read subscribes the effect to the `$state` behind
    // the value's `current`, so every change of the value remounted the
    // element: its projection node dropped the drag controls' layout-change
    // listener and `mount()` rewound the value.
    it('stays mounted, and keeps its drag listeners, as the value changes', async () => {
        let x!: MotionValue<number>
        render(DragMotionValueHarness, { props: { onValue: (value) => (x = value) } })
        const element = await screen.findByTestId('draggable')
        await vi.advanceTimersByTimeAsync(100)

        const visualElement = visualElementStore.get(element)!
        const unmount = vi.spyOn(visualElement, 'unmount')

        x.set(40)
        await vi.advanceTimersByTimeAsync(100)

        expect(unmount).not.toHaveBeenCalled()
        expect(x.get()).toBe(40)

        // The drag controls still follow layout changes of a live drag: their
        // "didUpdate" listener on the projection node moves the drag origin
        // and the value by the layout delta.
        const controls = elementDragControls.get(visualElement)!
        controls.isDragging = true
        const delta = { translate: -54, scale: 1, origin: 0.5, originPoint: 0 }
        visualElement.projection.notifyListeners('didUpdate', {
            delta: { x: delta, y: { ...delta, translate: 0 } },
            hasLayoutChanged: true
        })
        controls.isDragging = false

        expect(x.get()).toBe(-14)
    })
})
