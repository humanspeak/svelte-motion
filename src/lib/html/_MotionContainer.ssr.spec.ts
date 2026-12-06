import { render } from '@testing-library/svelte'
import { motionValue } from 'motion-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import MotionContainer from './_MotionContainer.svelte'

describe('_MotionContainer SSR styles', () => {
    beforeEach(() => {
        window.MotionIsMounted = false
        window.MotionHasOptimisedAnimation = undefined
        window.MotionHandoffMarkAsComplete = undefined
        window.MotionHandoffIsComplete = undefined
        window.MotionCancelOptimisedAnimation = undefined
        window.__SvelteMotionAppear = undefined
    })

    it('reflects initial styles in SSR output (opacity/borderRadius)', () => {
        const { container } = render(MotionContainer as unknown as any, {
            props: {
                tag: 'div',
                initial: { opacity: 0.3, borderRadius: '12px' },
                style: 'width: 100px; height: 50px'
            }
        })
        const el = container.firstElementChild as HTMLElement
        const style = el.getAttribute('style') ?? ''
        expect(style).toMatch(/width: 100px/)
        expect(style).toMatch(/height: 50px/)
        expect(style).toMatch(/opacity: 0.3/)
        expect(style).toMatch(/border-radius: 12px/)
    })

    it('keeps a data URI containing `;` from a string style in SSR output', () => {
        const { container } = render(MotionContainer as unknown as any, {
            props: {
                tag: 'div',
                initial: { opacity: 0.5 },
                style: "width: 10px; background-image: url('data:image/png;base64,iVBORw0KGgo='); height: 5px; height: 6px"
            }
        })
        const el = container.firstElementChild as HTMLElement
        const style = el.getAttribute('style') ?? ''
        expect(style).toContain('base64,iVBORw0KGgo=')
        expect(style).toContain('opacity: 0.5')
    })

    // Upstream parity: framer-motion `makeLatestValues` (use-visual-state.ts) seeds only
    // from `initial`, or from `animate` when the initial animation is blocked
    // (`initial={false}`). An empty `initial` therefore renders nothing for animate keys.
    it('does not seed animate keyframes when initial is empty', () => {
        const { container } = render(MotionContainer as unknown as any, {
            props: {
                tag: 'div',
                initial: {},
                animate: { scale: [2], opacity: [0.8] },
                style: 'width: 100px; height: 50px'
            }
        })
        const el = container.firstElementChild as HTMLElement
        const style = el.getAttribute('style') ?? ''
        expect(style).not.toMatch(/opacity:/)
        expect(style).not.toMatch(/transform:/)
    })

    it('does not seed a CSS variable from animate when initial is absent', () => {
        const { container } = render(MotionContainer as unknown as any, {
            props: { tag: 'div', animate: { '--x': 100 } }
        })
        expect(container.firstElementChild?.getAttribute('style') ?? '').not.toMatch(/--x/)
    })

    it('does not seed a transform from animate when initial is absent', () => {
        const { container } = render(MotionContainer as unknown as any, {
            props: { tag: 'div', animate: { x: 100 } }
        })
        expect(container.firstElementChild?.getAttribute('style') ?? '').not.toMatch(/transform/)
    })

    it('does not seed opacity keyframes from animate when initial is absent', () => {
        const { container } = render(MotionContainer as unknown as any, {
            props: { tag: 'div', animate: { opacity: [0, 1] } }
        })
        expect(container.firstElementChild?.getAttribute('style') ?? '').not.toMatch(/opacity/)
    })

    it('control: initial={false} renders the animate value', () => {
        const { container } = render(MotionContainer as unknown as any, {
            props: { tag: 'div', initial: false, animate: { opacity: 0.5 } }
        })
        expect(container.firstElementChild?.getAttribute('style') ?? '').toMatch(/opacity: 0.5/)
    })

    it('control: initial={false} renders the last animate keyframe', () => {
        const { container } = render(MotionContainer as unknown as any, {
            props: { tag: 'div', initial: false, animate: { opacity: [0.2, 0.7] } }
        })
        expect(container.firstElementChild?.getAttribute('style') ?? '').toMatch(/opacity: 0.7/)
    })

    it('control: own initial wins over animate', () => {
        const { container } = render(MotionContainer as unknown as any, {
            props: { tag: 'div', initial: { opacity: 0.3 }, animate: { opacity: 1 } }
        })
        expect(container.firstElementChild?.getAttribute('style') ?? '').toMatch(/opacity: 0.3/)
    })

    it('does not emit invalid styles for null/undefined initial props', () => {
        const { container } = render(MotionContainer as unknown as any, {
            props: {
                tag: 'div',
                initial: { opacity: undefined, borderRadius: undefined },
                style: 'width: 10px'
            }
        })
        const el = container.firstElementChild as HTMLElement
        const style = el.getAttribute('style') ?? ''
        expect(style).toContain('width: 10px')
        expect(style).not.toMatch(/opacity:/)
        expect(style).not.toMatch(/border-radius:/)
    })

    it('emits optimized appear handoff metadata for SSR enter animations', () => {
        const { container } = render(MotionContainer as unknown as any, {
            props: {
                tag: 'div',
                initial: { opacity: 0, scale: 0.9 },
                animate: { opacity: 1, scale: 1 },
                transition: { duration: 0.5 }
            }
        })
        const el = container.firstElementChild as HTMLElement
        expect(el.getAttribute('data-framer-appear-id')).toMatch(/^svelte-motion-/)
        expect(container.innerHTML).toContain('MotionHasOptimisedAnimation')
    })

    // Upstream #1725 (`1a451de16`): the appear animation follows initial's
    // `transition.out` when set, otherwise animate's own transition.
    it("the appear script uses initial's transition.out", () => {
        const { container } = render(MotionContainer as unknown as any, {
            props: {
                tag: 'div',
                initial: { opacity: 0, transition: { out: { duration: 2.4, ease: 'linear' } } },
                animate: { opacity: 1 },
                transition: { duration: 0.6, ease: 'linear' }
            }
        })
        expect(container.innerHTML).toContain('"duration":2400')
        expect(container.innerHTML).not.toContain('"duration":600')
    })

    // Upstream motion-dom animation-state.ts `resolveInitial` reads `out` from
    // the FIRST label of a list.
    it('with a list of initial labels, out comes from the first label', () => {
        const { container } = render(MotionContainer as unknown as any, {
            props: {
                tag: 'div',
                variants: {
                    a: { opacity: 0, transition: { out: { duration: 1.5 } } },
                    b: { scale: 0.5, transition: { out: { duration: 9 } } },
                    shown: { opacity: 1, scale: 1 }
                },
                initial: ['a', 'b'],
                animate: 'shown',
                transition: { duration: 0.6 }
            }
        })
        expect(container.innerHTML).toContain('"duration":1500')
        expect(container.innerHTML).not.toContain('"duration":9000')
    })

    it("when the first initial label has no transition, a later label's out is ignored", () => {
        const { container } = render(MotionContainer as unknown as any, {
            props: {
                tag: 'div',
                variants: {
                    a: { opacity: 0 },
                    b: { scale: 0.5, transition: { out: { duration: 9 } } },
                    shown: { opacity: 1, scale: 1, transition: { duration: 1.2 } }
                },
                initial: ['a', 'b'],
                animate: 'shown',
                transition: { duration: 0.6 }
            }
        })
        expect(container.innerHTML).toContain('"duration":1200')
        expect(container.innerHTML).not.toContain('"duration":9000')
    })

    // Motion 15 renders initial opacity 0 as 0.001 (upstream
    // `motion/__tests__/ssr.test.tsx` @ v15.0.0): browsers don't count content
    // at opacity 0 as painted, so FCP/LCP would wait for the entrance.
    describe('initial opacity 0 (Motion 15)', () => {
        const styleOf = (props: Record<string, unknown>) => {
            const { container } = render(MotionContainer as unknown as any, {
                props: { tag: 'div', ...props }
            })
            return container.firstElementChild?.getAttribute('style') ?? ''
        }

        it('renders opacity 0 from initial as 0.001', () => {
            expect(styleOf({ initial: { opacity: 0 }, animate: { opacity: 1 } })).toBe(
                'opacity: 0.001;'
            )
        })

        it('renders opacity 0 from an initial variant as 0.001', () => {
            expect(
                styleOf({
                    initial: 'hidden',
                    animate: 'visible',
                    variants: { hidden: { opacity: 0 }, visible: { opacity: 1 } }
                })
            ).toBe('opacity: 0.001;')
        })

        it('keeps opacity 0 from style', () => {
            expect(styleOf({ style: { opacity: 0 } })).toBe('opacity: 0;')
        })

        it('keeps opacity 0 from initial when style has a motion value', () => {
            expect(
                styleOf({
                    initial: { opacity: 0 },
                    animate: { opacity: 1 },
                    style: { opacity: motionValue(0) }
                })
            ).toBe('opacity: 0;')
        })

        it('keeps opacity 0 from animate when initial is false', () => {
            expect(styleOf({ initial: false, animate: { opacity: 0 } })).toBe('opacity: 0;')
        })

        it('keeps non-zero opacity from initial', () => {
            expect(styleOf({ initial: { opacity: 0.5 } })).toBe('opacity: 0.5;')
        })
    })

    // Upstream `render/dom/utils/filter-props.ts:32-39` @ v14.14.0: `fx`
    // renders as an empty attribute in the server markup too.
    it('renders fx as an empty attribute on the server', () => {
        const { container } = render(MotionContainer as unknown as any, {
            props: { tag: 'div', fx: true }
        })
        expect(container.innerHTML).toContain(' fx=""')
        expect(container.innerHTML).not.toContain('fx="true"')
    })
})
