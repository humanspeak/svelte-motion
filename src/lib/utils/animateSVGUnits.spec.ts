import { animate as animateCore } from 'motion'
import { processFrame } from 'motion-dom'
import { describe, expect, it } from 'vitest'
import { animate, createScopedAnimate } from './animateValue.js'

/**
 * `animate()` and `createScopedAnimate()` write SVG values through
 * motion-dom's own effects, never through a motion component or our
 * `svgEffect`. Motion 15.0.3 gives `cx`, `cy`, `r`, `rx` and `ry` a `px` unit
 * as styles (motiondivision/motion#4159); this file checks we get that
 * through our re-typed `animate`.
 */
describe('animate on SVG geometry', () => {
    it('writes cx as a px style through animate()', () => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
        svg.appendChild(circle)
        document.body.appendChild(svg)

        animate(circle, { cx: 60 }, { duration: 0 })
        processFrame()
        processFrame()

        expect(circle.style.cx).toBe('60px')
        svg.remove()
    })

    it("is still motion's animate, with its statics", () => {
        expect(animate).toBe(animateCore)
        expect(typeof createScopedAnimate).toBe('function')
    })
})
