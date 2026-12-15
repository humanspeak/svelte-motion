import { domAnimation, type AnimationControls } from '$lib'
import { flushTimers } from '$lib/__tests__/flushTimers'
import { render } from '@testing-library/svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import LazyControlsProbe from './__tests__/LazyControlsProbe.svelte'

// Plan 004 (Motion 15.0.3 parity). Upstream's `motion/react-m` exports
// `useAnimationControls` (`packages/framer-motion/src/m.ts` @ v15.0.3). Port
// of `animation/hooks/__tests__/animation-controls.test.tsx` "uses the
// animation feature once it loads and stops every subscriber".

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

const createDeferred = <T>() => {
    let resolve!: (value: T) => void
    const promise = new Promise<T>((promiseResolve) => {
        resolve = promiseResolve
    })
    return { promise, resolve }
}

describe('useAnimationControls from the m entry', () => {
    it('drives m components once their features load, and stops every subscriber', async () => {
        const features = createDeferred<typeof domAnimation>()
        let controls: AnimationControls | undefined
        const { component } = render(LazyControlsProbe, {
            props: {
                loader: async () => features.promise,
                onReady: (next: AnimationControls) => {
                    controls = next
                }
            }
        })
        const probe = component as unknown as {
            getX: () => number
            getY: () => number
            isXAnimating: () => boolean
            isYAnimating: () => boolean
        }
        const values = () => [probe.getX(), probe.getY()]
        await flushTimers()
        expect(controls).toBeDefined()

        // Before the bundle loads, the m components have not subscribed.
        controls!.set({ x: 5 })
        expect(values()).toEqual([0, 0])
        await expect(controls!.start({ x: 5 })).resolves.toEqual([])

        features.resolve(domAnimation)
        await flushTimers()
        await flushTimers()
        await flushTimers()

        controls!.set({ x: 10 })
        expect(values()).toEqual([10, 10])

        // The override must win over the definition's own `transition`, as in
        // upstream. `AnimationControlsDefinition` does not list `transition`,
        // so the definition is built outside the call to skip the
        // excess-property check.
        const slowTarget = { x: 20, transition: { duration: 60 } }
        let settled = false
        void controls!.start(slowTarget, { duration: 0.01 }).then(() => {
            settled = true
        })
        for (let i = 0; i < 20 && !settled; i++) await vi.advanceTimersByTimeAsync(50)
        expect(settled).toBe(true)
        expect(values()).toEqual([20, 20])

        void controls!.start({ x: 30 }, { duration: 60 })
        // `flushTimers` runs every timer, which never ends while a 60s
        // animation keeps requesting frames; step a few frames instead.
        await vi.advanceTimersByTimeAsync(50)
        expect(probe.isXAnimating() && probe.isYAnimating()).toBe(true)
        controls!.stop()
        expect(probe.isXAnimating() || probe.isYAnimating()).toBe(false)
    })
})
