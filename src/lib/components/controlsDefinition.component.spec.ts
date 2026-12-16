// Animation controls accept upstream's full definition: a target may carry
// `transition` and `transitionEnd`, and a resolver receives `custom`, the
// element's current values and their velocities
// (`packages/motion-dom/src/node/types.ts` `AnimationDefinition` @ v15.0.3).
import type { AnimationControls, AnimationControlsTarget, Variants } from '$lib'
import { flushTimers } from '$lib/__tests__/flushTimers'
import { render } from '@testing-library/svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ControlsDefinitionProbe from './__tests__/ControlsDefinitionProbe.svelte'

beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
        setTimeout(() => cb(0), 0)
        return 0 as unknown as number
    })
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
    )
})

afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

const mount = async (extra?: { variants?: Variants; custom?: unknown }) => {
    let controls: AnimationControls | undefined
    const { component } = render(ControlsDefinitionProbe, {
        props: { onReady: (next: AnimationControls) => (controls = next), ...extra }
    })
    await flushTimers()
    await flushTimers()
    return { controls: controls!, getX: (component as unknown as { getX: () => number }).getX }
}

const settle = async (promise: Promise<unknown>) => {
    let settled = false
    void promise.then(() => (settled = true))
    for (let i = 0; i < 20 && !settled; i++) await vi.advanceTimersByTimeAsync(50)
    return settled
}

describe('animation controls definitions', () => {
    it('start() takes a transition inside the definition', async () => {
        const { controls, getX } = await mount()
        const target: AnimationControlsTarget = { x: 20, transition: { duration: 0.01 } }
        expect(await settle(controls.start(target))).toBe(true)
        expect(getX()).toBe(20)
    })

    it('start() applies transitionEnd once the animation completes', async () => {
        const { controls, getX } = await mount()
        expect(
            await settle(
                controls.start({ x: 20, transition: { duration: 0.01 }, transitionEnd: { x: 5 } })
            )
        ).toBe(true)
        expect(getX()).toBe(5)
    })

    it('set() applies transitionEnd on top of the target', async () => {
        const { controls, getX } = await mount()
        controls.set({ x: 20, transitionEnd: { x: 5 } })
        expect(getX()).toBe(5)
    })

    it('start() gives a resolver the current values and velocity', async () => {
        const { controls, getX } = await mount()
        controls.set({ x: 10 })
        const seen: unknown[] = []
        expect(
            await settle(
                controls.start((custom, current, velocity) => {
                    seen.push(current.x, velocity.x)
                    return { x: (current.x as number) + 1, transition: { duration: 0.01 } }
                })
            )
        ).toBe(true)
        expect(seen).toEqual([10, 0])
        expect(getX()).toBe(11)
    })

    it('set() gives a resolver the current values and velocity', async () => {
        const { controls, getX } = await mount()
        controls.set({ x: 10 })
        const seen: unknown[] = []
        controls.set((custom, current, velocity) => {
            seen.push(current.x, velocity.x)
            return { x: (current.x as number) + 1 }
        })
        expect(seen).toEqual([10, 0])
        expect(getX()).toBe(11)
    })

    it('set() passes custom, current and velocity to a function-form variant label', async () => {
        const seen: unknown[] = []
        const variants: Variants = {
            step: (custom: number, current, velocity) => {
                seen.push(custom, current.x, velocity.x)
                return { x: (current.x as number) + custom }
            }
        }
        const { controls, getX } = await mount({ variants, custom: 5 })
        controls.set({ x: 10 })
        controls.set('step')
        expect(seen).toEqual([5, 10, 0])
        expect(getX()).toBe(15)
    })

    it('set() passes custom, current and velocity through a resolver returning a variant label', async () => {
        const seen: unknown[] = []
        const variants: Variants = {
            step: (custom: number, current, velocity) => {
                seen.push(custom, current.x, velocity.x)
                return { x: (current.x as number) + custom }
            }
        }
        const { controls, getX } = await mount({ variants, custom: 7 })
        controls.set({ x: 10 })
        controls.set((custom, current) => {
            expect(custom).toBe(7)
            expect(current.x).toBe(10)
            return 'step'
        })
        expect(seen).toEqual([7, 10, 0])
        expect(getX()).toBe(17)
    })

    it('set() passes custom, current and velocity to each entry in a variant label list', async () => {
        const seen: unknown[] = []
        const variants: Variants = {
            first: (custom: number, current, velocity) => {
                seen.push('first', custom, current.x, velocity.x)
                return { x: (current.x as number) + custom }
            },
            second: (custom: number, current, velocity) => {
                seen.push('second', custom, current.x, velocity.x)
                return { x: (current.x as number) + custom * 2 }
            }
        }
        const { controls, getX } = await mount({ variants, custom: 4 })
        controls.set({ x: 10 })
        controls.set(['first', 'second'])
        expect(seen).toEqual(['first', 4, 10, 0, 'second', 4, 10, 0])
        expect(getX()).toBe(18)
    })
})
