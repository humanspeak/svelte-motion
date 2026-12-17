import { motionValue } from 'motion-dom'
import { describe, expect, it, vi } from 'vitest'
import { filterMotionProps, filterProps, isValidMotionProp, shouldForwardProp } from './filterProps'

describe('isValidMotionProp', () => {
    it.each([
        'animate',
        'whileHover',
        'drag',
        'dragConstraints',
        'layoutId',
        'onTapStart',
        'onPan'
    ])('treats %s as a motion prop', (key) => {
        expect(isValidMotionProp(key)).toBe(true)
    })

    it.each(['draggable', 'id', 'data-foo', 'onclick', 'class'])(
        'treats %s as a DOM prop',
        (key) => {
            expect(isValidMotionProp(key)).toBe(false)
        }
    )
})

describe('shouldForwardProp', () => {
    it('forwards non-motion props without a validator', () => {
        expect(shouldForwardProp('data-foo')).toBe(true)
        expect(shouldForwardProp('layoutId')).toBe(false)
    })

    it('never asks the validator about event listeners', () => {
        const isValidProp = vi.fn(() => false)

        expect(shouldForwardProp('onclick', isValidProp)).toBe(true)
        expect(shouldForwardProp('onTap', isValidProp)).toBe(false)
        expect(isValidProp).not.toHaveBeenCalled()
    })

    it('uses the validator result for other props', () => {
        expect(shouldForwardProp('data-foo', () => false)).toBe(false)
        expect(shouldForwardProp('layoutId', () => true)).toBe(true)
    })

    it('falls back to the default when the validator returns nothing', () => {
        const isValidProp = (() => undefined) as unknown as (key: string) => boolean

        expect(shouldForwardProp('data-foo', isValidProp)).toBe(true)
        expect(shouldForwardProp('layoutId', isValidProp)).toBe(false)
    })
})

describe('filterProps', () => {
    it('drops what the validator rejects and keeps the rest', () => {
        const onclick = () => {}

        expect(
            filterProps({ id: 'a', 'data-foo': 1, onclick }, (key) => key !== 'data-foo')
        ).toEqual({ id: 'a', onclick })
    })

    it('keeps fx and MotionValues whatever the validator says', () => {
        const cx = motionValue(1)

        expect(filterProps({ fx: true, cx, id: 'a' }, () => false)).toEqual({ fx: true, cx })
    })

    it('drops an object values prop but keeps a string one', () => {
        expect(filterProps({ values: {} }, () => true)).toEqual({})
        expect(filterProps({ values: '1 0' }, () => true)).toEqual({ values: '1 0' })
    })
})

describe('filterMotionProps', () => {
    it('forwards nothing when the validator rejects motion props', () => {
        expect(filterMotionProps({ layoutId: 'card', drag: 'x' }, () => false)).toEqual({})
    })

    it('forwards the strings, numbers and objects the validator accepts', () => {
        const animate = { opacity: 1 }

        expect(filterMotionProps({ layoutId: 'card', custom: 2, animate }, () => true)).toEqual({
            layoutId: 'card',
            custom: 2,
            animate
        })
    })

    it('leaves out values an attribute cannot hold', () => {
        expect(
            filterMotionProps(
                {
                    drag: true,
                    layout: undefined,
                    exit: null,
                    transformTemplate: () => '',
                    custom: motionValue(0)
                },
                () => true
            )
        ).toEqual({})
    })

    it('never forwards style or event listeners', () => {
        const isValidProp = vi.fn(() => true)

        expect(filterMotionProps({ style: 'color: red', onTap: () => {} }, isValidProp)).toEqual({})
        expect(isValidProp).not.toHaveBeenCalled()
    })
})
