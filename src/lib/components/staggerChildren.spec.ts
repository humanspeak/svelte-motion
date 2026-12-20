import { stagger } from '$lib'
import { render, screen } from '@testing-library/svelte'
import { visualElementStore } from 'motion-dom'
import { tick } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import StaggerChildrenHarness from './__tests__/StaggerChildrenHarness.svelte'

let now = 1000

beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
        return setTimeout(() => {
            now += 16
            cb(now)
        }, 16) as unknown as number
    })
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
})

afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

const stepFrames = async (count = 2) => {
    for (let i = 0; i < count; i++) {
        vi.advanceTimersByTime(16)
        await Promise.resolve()
        await Promise.resolve()
        await tick()
    }
}

/**
 * Reads each child's `x` animation delay (in ms, normalizing `-0` to `0`).
 *
 * @param count Number of rendered children to inspect.
 * @returns Array of animation delays in milliseconds.
 */
const readChildDelaysMs = (count = 3) => {
    const delays: Array<number | undefined> = []
    for (let i = 0; i < count; i++) {
        const el = screen.getByTestId(`child-${i}`)
        const ve = visualElementStore.get(el)
        const mv = ve?.getValue('x')
        const anim = mv?.animation as { options?: { delay?: number } } | undefined
        const delay = anim?.options?.delay
        delays.push(delay === 0 ? 0 : delay)
    }
    return delays
}

describe('parent variant transition.staggerChildren', () => {
    it('staggers children on mount when parent has keyframes', async () => {
        render(StaggerChildrenHarness, {
            props: {
                parentVariants: {
                    hidden: { opacity: 0 },
                    visible: {
                        opacity: 1,
                        transition: { duration: 0.2, staggerChildren: 0.1 }
                    }
                },
                childVariants: {
                    hidden: { x: 0 },
                    visible: { x: 100, transition: { duration: 0.5 } }
                }
            }
        })

        await stepFrames(3)
        expect(readChildDelaysMs(3)).toEqual([0, 100, 200])
    })

    it('staggers children on mount when parent has empty hidden variant', async () => {
        render(StaggerChildrenHarness, {
            props: {
                parentVariants: {
                    hidden: {},
                    visible: {
                        transition: { staggerChildren: 0.1 }
                    }
                },
                childVariants: {
                    hidden: { x: 0 },
                    visible: { x: 100, transition: { duration: 0.5 } }
                }
            }
        })

        await stepFrames(3)
        expect(readChildDelaysMs(3)).toEqual([0, 100, 200])
    })

    it('staggers children on reactive variant toggle with staggerDirection -1', async () => {
        const { rerender } = render(StaggerChildrenHarness, {
            props: {
                initial: 'hidden',
                animate: 'hidden',
                parentVariants: {
                    hidden: {},
                    visible: {
                        transition: { staggerChildren: 0.1, staggerDirection: -1 }
                    }
                },
                childVariants: {
                    hidden: { x: 0 },
                    visible: { x: 100, transition: { duration: 0.5 } }
                }
            }
        })

        await stepFrames(3)
        await rerender({ animate: 'visible' })
        await stepFrames(2)

        expect(readChildDelaysMs(3)).toEqual([200, 100, 0])
    })

    it('supports delayChildren: stagger(...) on parent variants', async () => {
        const { rerender } = render(StaggerChildrenHarness, {
            props: {
                initial: 'hidden',
                animate: 'hidden',
                parentVariants: {
                    hidden: {},
                    visible: {
                        transition: { delayChildren: stagger(0.08) }
                    }
                },
                childVariants: {
                    hidden: { x: 0 },
                    visible: { x: 100, transition: { duration: 0.5 } }
                }
            }
        })

        await stepFrames(3)
        await rerender({ animate: 'visible' })
        await stepFrames(2)

        expect(readChildDelaysMs(3)).toEqual([0, 80, 160])
    })

    it('supports when: beforeChildren with staggerChildren on parent variants', async () => {
        const { rerender } = render(StaggerChildrenHarness, {
            props: {
                initial: 'hidden',
                animate: 'hidden',
                parentVariants: {
                    hidden: { opacity: 0 },
                    visible: {
                        opacity: 1,
                        transition: {
                            duration: 0.05,
                            when: 'beforeChildren',
                            staggerChildren: 0.05
                        }
                    }
                },
                childVariants: {
                    hidden: { x: 0 },
                    visible: { x: 100, transition: { duration: 0.5 } }
                }
            }
        })

        await stepFrames(3)
        await rerender({ animate: 'visible' })
        await stepFrames(1)
        // Parent is still animating (0.05s duration); children have not started yet.
        expect(readChildDelaysMs(3)).toEqual([undefined, undefined, undefined])

        const parentVe = visualElementStore.get(screen.getByTestId('parent'))
        const parentOpacityAnim = parentVe?.getValue('opacity')?.animation
        expect(parentOpacityAnim).toBeDefined()
        // Complete parent animation to verify when: 'beforeChildren' then dispatches children.
        parentOpacityAnim?.complete()
        await stepFrames(3)
        expect(readChildDelaysMs(3)).toEqual([0, 50, 100])
    })
})
