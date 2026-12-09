import { render } from '@testing-library/svelte'
import { tick } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PresenceInertHarness from './PresenceInertHarness.svelte'

/** Let the flush, then the microtask frameloop, run. */
const drain = async () => {
    await Promise.resolve()
    await Promise.resolve()
    await tick()
}

/**
 * Port of upstream `AnimatePresence/__tests__/inert.test.tsx` @ v15.0.0: an
 * exiting child is `inert` (can't be focused, clicked or read by assistive
 * tech) until it re-enters or is removed, in every mode. These go through the
 * real-node path (`PresenceChild.svelte`), not the exit clone.
 */
describe('AnimatePresence inert exiting children', () => {
    beforeEach(() => {
        vi.stubGlobal(
            'ResizeObserver',
            class {
                observe() {}
                unobserve() {}
                disconnect() {}
            }
        )
        // jsdom has no layout: give popLayout a box to pop.
        HTMLElement.prototype.getBoundingClientRect = function () {
            return { left: 0, top: 0, width: 50, height: 50, right: 50, bottom: 50 } as DOMRect
        }
    })

    afterEach(() => {
        delete (HTMLElement.prototype as Partial<HTMLElement>).getBoundingClientRect
        document.head.querySelectorAll('style').forEach((style) => style.remove())
        vi.unstubAllGlobals()
    })

    it.each(['sync', 'wait', 'popLayout'] as const)(
        'sets inert on an exiting child in %s mode and removes it on re-entry',
        async (mode) => {
            const { getByTestId, rerender } = render(PresenceInertHarness, {
                props: { present: true, mode }
            })
            await drain()
            const element = getByTestId('a')
            expect(element.hasAttribute('inert')).toBe(false)

            await rerender({ present: false, mode })
            await drain()
            expect(getByTestId('a')).toBe(element)
            expect(element.hasAttribute('inert')).toBe(true)

            await rerender({ present: true, mode })
            await drain()
            expect(getByTestId('a')).toBe(element)
            expect(element.hasAttribute('inert')).toBe(false)
        }
    )

    it('keeps an inert attribute the child already had after re-entry', async () => {
        const { getByTestId, rerender } = render(PresenceInertHarness, {
            props: { present: true, inert: true }
        })
        await drain()
        expect(getByTestId('a').hasAttribute('inert')).toBe(true)

        await rerender({ present: false, inert: true })
        await drain()
        expect(getByTestId('a').hasAttribute('inert')).toBe(true)

        await rerender({ present: true, inert: true })
        await drain()
        expect(getByTestId('a').hasAttribute('inert')).toBe(true)
    })

    it('sets inert on exiting children of nested AnimatePresence', async () => {
        const { getByTestId, rerender } = render(PresenceInertHarness, {
            props: { present: true, inner: true }
        })
        await drain()

        await rerender({ present: true, inner: false })
        await drain()
        expect(getByTestId('inner').hasAttribute('inert')).toBe(true)
        expect(getByTestId('outer').hasAttribute('inert')).toBe(false)

        await rerender({ present: false, inner: false })
        await drain()
        expect(getByTestId('outer').hasAttribute('inert')).toBe(true)
    })

    it('restores a removed inert when the wrapper unmounts mid-exit', async () => {
        const { getByTestId, rerender, unmount } = render(PresenceInertHarness, {
            props: { present: true }
        })
        await drain()
        const element = getByTestId('a')

        await rerender({ present: false })
        await drain()
        expect(element.hasAttribute('inert')).toBe(true)

        unmount()
        expect(element.hasAttribute('inert')).toBe(false)
    })
})
