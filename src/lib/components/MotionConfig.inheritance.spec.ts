import type { MotionConfigProps } from '$lib/types'
import { render } from '@testing-library/svelte'
import { describe, expect, it } from 'vitest'
import MotionConfigInheritHarness from './__tests__/MotionConfigInheritHarness.svelte'

/**
 * Upstream merges configs with `config = { ...parentConfig, ...config }`
 * (framer-motion `components/MotionConfig/index.tsx:35`): an omitted prop
 * inherits, and a prop passed as an explicit `undefined` overrides the parent's
 * value with `undefined`.
 */
describe('MotionConfig inheritance', () => {
    const outer: MotionConfigProps = {
        transition: { duration: 0.5 },
        reducedMotion: 'always',
        skipAnimations: true,
        nonce: 'outer-nonce',
        isValidProp: (key) => key !== 'data-foo'
    }

    const probe = (inner: MotionConfigProps): DOMStringMap => {
        const { container } = render(MotionConfigInheritHarness, { props: { outer, inner } })
        return (container.querySelector('[data-testid="config-probe"]') as HTMLElement).dataset
    }

    it('inherits every prop the inner config omits', () => {
        const data = probe({})

        expect(data.transition).toBe(JSON.stringify({ duration: 0.5 }))
        expect(data.reduced).toBe('always')
        expect(data.skip).toBe('true')
        expect(data.nonce).toBe('outer-nonce')
        expect(data.validator).toBe('false')
    })

    it('overrides only the props the inner config sets', () => {
        const data = probe({ reducedMotion: 'never', nonce: 'inner-nonce' })

        expect(data.reduced).toBe('never')
        expect(data.nonce).toBe('inner-nonce')
        expect(data.skip).toBe('true')
        expect(data.validator).toBe('false')
    })

    it('clears an inherited reducedMotion with an explicit undefined', () => {
        expect(probe({ reducedMotion: undefined }).reduced).toBe('none')
    })

    it('clears an inherited skipAnimations with an explicit undefined', () => {
        expect(probe({ skipAnimations: undefined }).skip).toBe('none')
    })

    it('clears an inherited transition with an explicit undefined', () => {
        expect(probe({ transition: undefined }).transition).toBe('none')
    })

    it('clears an inherited nonce with an explicit undefined', () => {
        expect(probe({ nonce: undefined }).nonce).toBe('none')
    })

    it('clears an inherited isValidProp with an explicit undefined', () => {
        expect(probe({ isValidProp: undefined }).validator).toBe('none')
    })

    it('lets a sibling of the inner config keep the outer values', () => {
        const first = probe({ skipAnimations: undefined })
        const second = probe({})

        expect(first.skip).toBe('none')
        expect(second.skip).toBe('true')
    })
})
