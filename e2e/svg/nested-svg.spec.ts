import { expect, test } from '@playwright/test'

const ROUTE = '/tests/svg/nested-svg'

/**
 * Root-`<svg>` parity pins. A bound `x` on `<motion.svg>` is a CSS transform,
 * as on an HTML element. A bound `attrX` is the `x` attribute: Motion 15 writes
 * `attr*` keys with `getAttrRender` on every SVG tag, `<svg>` included
 * (`effects/svg/index.ts` @ v15.0.0), which lifted the 14.x limitation that
 * issue #456 tracked (the attrX copy sat below `buildSVGAttrs`'s root-svg
 * early return).
 */
test.describe('nested motion.svg root-tag parity', () => {
    test('a bound x animates the root svg via CSS transform', async ({ page }) => {
        await page.goto(ROUTE)

        const svg = page.getByTestId('transform-svg')
        await expect(svg).toBeAttached()

        const readTransform = () => svg.evaluate((el) => getComputedStyle(el).transform)

        await page.getByTestId('bump-x').click()

        // The x channel renders as a transform matrix, not the x attribute.
        await expect
            .poll(async () => {
                const t = await readTransform()
                const match = /matrix\(1, 0, 0, 1, ([-\d.]+),/.exec(t)
                return match ? parseFloat(match[1]) : 0
            })
            .toBeGreaterThan(20)

        // The x ATTRIBUTE is not the animation channel for the root svg tag.
        expect(await svg.getAttribute('x')).toBeNull()
    })

    test('a bound attrX on the root svg tag drives the x attribute (#456)', async ({ page }) => {
        await page.goto(ROUTE)
        await page.waitForFunction(() => window.MotionIsMounted === true)

        const svg = page.getByTestId('frozen-svg')
        await expect(svg).toBeAttached()

        const readX = async () => parseFloat((await svg.getAttribute('x')) ?? '')
        expect(await readX()).toBe(20)

        await page.getByTestId('bump-attr-x').click()

        // The attribute follows the value, with `x`'s px default unit
        // (`getAttrRender`), and no transform is involved.
        await expect.poll(readX).toBe(60)
        expect(await svg.getAttribute('x')).toBe('60px')
        expect(await svg.evaluate((el) => getComputedStyle(el).transform)).toBe('none')
    })
})
