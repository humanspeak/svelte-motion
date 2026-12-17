import type { MotionConfigProps } from '$lib/types'
import { render } from '@testing-library/svelte'
import { tick } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import NonceHarness from './__tests__/NonceHarness.svelte'

// Same set-up as `popLayoutContainerMove.spec.ts`.
vi.mock('motion', () => ({
    animate: vi.fn(() => ({ finished: Promise.resolve() }))
}))

/** Let the flush, then the microtask frameloop, run. */
const drain = async () => {
    await Promise.resolve()
    await Promise.resolve()
    await tick()
}

/**
 * Upstream sets `MotionConfig`'s `nonce` on the `<style>` that popLayout
 * injects: `if (nonce) style.nonce = nonce` (`PopChild.tsx:135,207`).
 */
describe('MotionConfig.nonce on the popLayout style', () => {
    beforeEach(() => {
        vi.stubGlobal(
            'ResizeObserver',
            class {
                observe() {}
                unobserve() {}
                disconnect() {}
            }
        )
        HTMLElement.prototype.getBoundingClientRect = () => ({ left: 20, top: 100 }) as DOMRect
    })

    afterEach(() => {
        delete (HTMLElement.prototype as Partial<HTMLElement>).getBoundingClientRect
        document.head.querySelectorAll('style').forEach((style) => style.remove())
    })

    /** Pop the harness's item and return the `<style>` holding its rule. */
    const popStyle = async (
        outer: MotionConfigProps,
        inner: MotionConfigProps = {}
    ): Promise<HTMLStyleElement> => {
        const { rerender, getByTestId } = render(NonceHarness, {
            props: { present: true, outer, inner }
        })
        await drain()
        await rerender({ present: false, outer, inner })
        await drain()

        expect(getByTestId('item').dataset.motionPopId).toBeDefined()
        const style = Array.from(document.head.querySelectorAll('style')).find((candidate) =>
            Array.from(candidate.sheet?.cssRules ?? []).some((rule) =>
                rule.cssText.includes('data-motion-pop-id')
            )
        )
        expect(style).toBeDefined()
        return style!
    }

    it('sets the nonce from MotionConfig', async () => {
        expect((await popStyle({ nonce: 'test-nonce' })).nonce).toBe('test-nonce')
    })

    it('sets no nonce when none is configured', async () => {
        const style = await popStyle({})

        expect(style.nonce).toBe('')
        expect(style.hasAttribute('nonce')).toBe(false)
    })

    it('sets no nonce for an empty string', async () => {
        expect((await popStyle({ nonce: '' })).hasAttribute('nonce')).toBe(false)
    })

    it('inherits the nonce through a nested config that omits it', async () => {
        expect((await popStyle({ nonce: 'outer' }, { skipAnimations: false })).nonce).toBe('outer')
    })

    it('uses the nested config override', async () => {
        expect((await popStyle({ nonce: 'outer' }, { nonce: 'inner' })).nonce).toBe('inner')
    })

    it('clears an inherited nonce with an explicit undefined', async () => {
        const style = await popStyle({ nonce: 'outer' }, { nonce: undefined })

        expect(style.hasAttribute('nonce')).toBe(false)
    })
})
