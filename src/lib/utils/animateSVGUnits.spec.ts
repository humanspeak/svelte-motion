import { animate as animateCore } from 'motion'
import { numberValueTypes } from 'motion-dom'
import { describe, expect, it } from 'vitest'
import { animate, createScopedAnimate } from './animateValue.js'

/**
 * `animate()` and `createScopedAnimate()` write SVG values through
 * motion-dom's own effects, never through a motion component or our
 * `svgEffect`, so they install the `px` unit themselves (Motion 15.0.0–15.0.2,
 * motiondivision/motion#4159). Kept in its own file: no other import here
 * installs it first.
 */
describe('animate on SVG geometry', () => {
    it('installs px for cx, cy, r, rx and ry once animate is imported', () => {
        for (const key of ['cx', 'cy', 'r', 'rx', 'ry']) {
            expect(numberValueTypes[key as keyof typeof numberValueTypes]).toBeDefined()
        }
    })

    it("is still motion's animate, with its statics", () => {
        expect(animate).toBe(animateCore)
        expect(typeof createScopedAnimate).toBe('function')
    })
})
