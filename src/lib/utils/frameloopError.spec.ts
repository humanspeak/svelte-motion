/**
 * Regression pin for a frameloop fix that arrives with Motion 15.0.3: a frame
 * callback that throws no longer leaves the loop marked as processing, so
 * later frames still run. The error is rethrown in a microtask.
 *
 * Upstream: `packages/motion-dom/src/frameloop/render-step.ts`. Upstream test:
 * `packages/motion-dom/src/frameloop/__tests__/throwing-callback.test.ts`
 * "isn't left processing, so the next frame runs".
 */
import { frame, frameData } from 'motion-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { processFrame } from '../index.js'

describe('Motion 15.0.3 frameloop survives a throwing callback', () => {
    beforeEach(() => vi.useRealTimers())
    afterEach(() => vi.restoreAllMocks())

    it("isn't left processing, so the next frame runs", async () => {
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0)
        const errors: unknown[] = []
        const original = globalThis.queueMicrotask
        globalThis.queueMicrotask = (callback) =>
            original(() => {
                try {
                    callback()
                } catch (error) {
                    errors.push(error)
                }
            })
        try {
            frame.update(() => {
                throw new Error('boom')
            })
            processFrame()
            expect(frameData.isProcessing).toBe(false)
            let hasRun = false
            frame.update(() => (hasRun = true))
            processFrame()
            expect(hasRun).toBe(true)
            await new Promise((resolve) => setTimeout(resolve))
            expect(errors).toHaveLength(1)
        } finally {
            globalThis.queueMicrotask = original
        }
    })
})
