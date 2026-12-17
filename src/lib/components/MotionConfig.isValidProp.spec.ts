import type { IsValidProp } from '$lib/types'
import { fireEvent, render } from '@testing-library/svelte'
import { describe, expect, it, vi } from 'vitest'
import IsValidPropHarness from './__tests__/IsValidPropHarness.svelte'

const notFoo: IsValidProp = (key) => key !== 'data-foo'
const notBar: IsValidProp = (key) => key !== 'data-bar'

describe('MotionConfig.isValidProp', () => {
    // Port of upstream `MotionConfig/__tests__/index.test.tsx:8-34`.
    it('is scoped to children', () => {
        const { getByTestId } = render(IsValidPropHarness, { props: { isValidProp: notFoo } })

        expect(getByTestId('inside').hasAttribute('data-foo')).toBe(false)
        expect(getByTestId('inside').hasAttribute('data-bar')).toBe(true)
        expect(getByTestId('outside').hasAttribute('data-foo')).toBe(true)
    })

    // Port of upstream `MotionConfig/__tests__/index.test.tsx:36-75`.
    it('restores the parent validator after a nested override', () => {
        const { getByTestId } = render(IsValidPropHarness, {
            props: { isValidProp: notFoo, innerIsValidProp: notBar }
        })

        expect(getByTestId('inside').hasAttribute('data-foo')).toBe(false)
        expect(getByTestId('inside').hasAttribute('data-bar')).toBe(true)
        expect(getByTestId('inner').hasAttribute('data-foo')).toBe(true)
        expect(getByTestId('inner').hasAttribute('data-bar')).toBe(false)
        expect(getByTestId('after').hasAttribute('data-foo')).toBe(false)
        expect(getByTestId('after').hasAttribute('data-bar')).toBe(true)
    })

    it('clears an inherited validator with an explicit undefined', () => {
        const { getByTestId } = render(IsValidPropHarness, {
            props: { isValidProp: notFoo, innerIsValidProp: undefined }
        })

        expect(getByTestId('inner').hasAttribute('data-foo')).toBe(true)
        expect(getByTestId('after').hasAttribute('data-foo')).toBe(false)
    })

    it('forwards everything when no validator is set', () => {
        const { getByTestId } = render(IsValidPropHarness)
        const inside = getByTestId('inside')

        expect(inside.getAttribute('data-foo')).toBe('bar')
        expect(inside.getAttribute('class')).toBe('box')
        expect(inside.hasAttribute('layoutid')).toBe(false)
    })

    it('forwards event listeners the validator rejects', async () => {
        const onclick = vi.fn()
        const isValidProp = vi.fn((key: string) => key === 'data-testid')
        const { getByTestId } = render(IsValidPropHarness, { props: { isValidProp, onclick } })

        await fireEvent.click(getByTestId('inside'))

        expect(onclick).toHaveBeenCalledTimes(1)
        expect(isValidProp).not.toHaveBeenCalledWith('onclick')
    })

    it('forwards a prop when the validator returns undefined', () => {
        const isValidProp = (() => undefined) as unknown as IsValidProp
        const { getByTestId } = render(IsValidPropHarness, { props: { isValidProp } })
        const inside = getByTestId('inside')

        expect(inside.getAttribute('data-foo')).toBe('bar')
        // The fallback is "not a motion prop", so motion props stay off.
        expect(inside.hasAttribute('layoutid')).toBe(false)
    })

    it('keeps rendered style, fx and test ids the validator rejects', () => {
        const { getByTestId, container } = render(IsValidPropHarness, {
            props: { isValidProp: (key) => key === 'data-testid' }
        })
        const inside = getByTestId('inside')

        expect(inside.style.width).toBe('10px')
        expect(inside.getAttribute('fx')).toBe('')
        expect(inside.hasAttribute('id')).toBe(false)
        expect(container.querySelector('#inside')).toBeNull()
    })

    it('lets the validator keep class off the element', () => {
        const { getByTestId } = render(IsValidPropHarness, {
            props: { isValidProp: (key) => key !== 'class' }
        })

        expect(getByTestId('inside').hasAttribute('class')).toBe(false)
        expect(getByTestId('outside').getAttribute('class')).toBe('box')
    })

    // Upstream runs motion props through the validator too
    // (`filter-props.ts:6-10`), so `() => true` renders them as attributes.
    it('renders a motion prop the validator accepts as an attribute', () => {
        const { getByTestId } = render(IsValidPropHarness, { props: { isValidProp: () => true } })
        const inside = getByTestId('inside')

        expect(inside.getAttribute('layoutid')).toBe('card')
        expect(inside.getAttribute('drag')).toBe('x')
        expect(inside.getAttribute('animate')).toBe('[object Object]')
    })

    it('applies to SVG elements and to m components', () => {
        const { getByTestId } = render(IsValidPropHarness, { props: { isValidProp: notFoo } })

        for (const id of ['svg', 'path', 'lazy']) {
            expect(getByTestId(id).hasAttribute('data-foo')).toBe(false)
            expect(getByTestId(id).hasAttribute('data-bar')).toBe(true)
        }
        expect(getByTestId('svg').getAttribute('viewBox')).toBe('0 0 10 10')
        expect(getByTestId('path').getAttribute('d')).toBe('M0 0L10 10')
    })

    it('updates a mounted element when the validator changes', async () => {
        const { getByTestId, rerender } = render(IsValidPropHarness, {
            props: { isValidProp: notFoo }
        })
        const inside = getByTestId('inside')
        expect(inside.hasAttribute('data-foo')).toBe(false)

        await rerender({ isValidProp: notBar })

        expect(getByTestId('inside')).toBe(inside)
        expect(inside.hasAttribute('data-foo')).toBe(true)
        expect(inside.hasAttribute('data-bar')).toBe(false)
    })
})
