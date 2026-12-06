import { expect, test } from '@playwright/test'

test.describe('SVG pathLength Animation', () => {
    test('animates pathLength 0→1 with normalized dash attributes and no flash', async ({
        page
    }) => {
        await page.goto('/tests/motion/svg-path-length')

        const path = page.getByTestId('animated-path')
        await expect(path).toBeVisible()

        // Immediately verify attributes before animation progresses
        const initialAttrDash = await path.getAttribute('stroke-dasharray')
        expect(initialAttrDash, 'initial stroke-dasharray attribute should be emitted').toBeTruthy()
        if (initialAttrDash) {
            const initVals = initialAttrDash.split(/[\s,]+/).map((v) => parseFloat(v))
            // Be tolerant to renderer rounding; allow up to 0.15
            expect(initVals[0] < 0.15, 'initial first dash value should be small (~0)').toBe(true)
        }

        // Small delay to allow animation to start
        await page.waitForTimeout(60)

        /**
         * pathLength animation should be implemented by Motion library using:
         * - Setting pathLength="1" attribute on the SVG path element
         * - Animating stroke-dasharray from "0 1" to "1 0": with no pathSpacing
         *   the gap is `1 - pathLength` (Motion 15, `effects/svg/index.ts`
         *   @ v15.0.0), so the dash pattern always sums to the path length
         * - This creates the line-drawing effect
         */

        const getStrokeDasharray = async (): Promise<string> =>
            await path.evaluate((el) => {
                // Prefer attribute for normalized values; fallback to computed
                return (
                    el.getAttribute('stroke-dasharray') ||
                    getComputedStyle(el).strokeDasharray ||
                    'none'
                )
            })

        const getStrokeDashoffset = async (): Promise<string> =>
            await path.evaluate(
                (el) =>
                    el.getAttribute('stroke-dashoffset') ||
                    getComputedStyle(el).strokeDashoffset ||
                    '0'
            )

        const getPathLengthAttr = async (): Promise<string | null> =>
            await path.evaluate((el) => el.getAttribute('pathLength'))

        // Initially, the path should have pathLength attribute set to "1" for normalization
        await expect
            .poll(async () => await getPathLengthAttr(), {
                message: 'pathLength attribute should be set to "1" for normalization',
                timeout: 1000
            })
            .toBe('1')

        // Attributes should be present from first paint to avoid flash
        await expect
            .poll(async () => (await getStrokeDasharray()) !== 'none', {
                message: 'stroke-dasharray attribute should be present on initial paint',
                timeout: 1000
            })
            .toBe(true)

        // Initially, stroke-dasharray should represent ~0% drawn (approximately "0 1")
        await expect
            .poll(
                async () => {
                    const dasharray = await getStrokeDasharray()
                    if (dasharray === 'none') return false
                    const values = dasharray
                        .trim()
                        .split(/[\s,]+/)
                        .map((v) => parseFloat(v))
                        .filter((n) => Number.isFinite(n))
                    if (values.length < 2) return false
                    // Be tolerant across environments: the dash is still short, and
                    // dash + gap sum to the normalised length (gap = 1 - pathLength).
                    return values[0] < 0.2 && Math.abs(values[0] + values[1] - 1) < 0.01
                },
                {
                    message: 'stroke-dasharray should start near "0 1"',
                    timeout: 4000
                }
            )
            .toBe(true)

        // Without a pathOffset, no stroke-dashoffset attribute is written at all
        // (Motion 15 writes it only when pathOffset has a value).
        expect(await path.getAttribute('stroke-dashoffset')).toBeNull()
        expect(await getStrokeDashoffset()).toMatch(/^0(px)?$/)

        const readDash = async (): Promise<number[] | null> => {
            const dasharray = await getStrokeDasharray()
            if (dasharray === 'none') return null
            return dasharray.split(/[\s,]+/).map((v) => parseFloat(v))
        }

        // After animation progresses, the dash grows and the gap shrinks with it:
        // pathSpacing defaults to `1 - pathLength`.
        await expect
            .poll(
                async () => {
                    const values = await readDash()
                    if (!values) return false
                    return (
                        values[0] > 0.3 &&
                        values[0] < 0.9 &&
                        Math.abs(values[0] + values[1] - 1) < 0.01
                    )
                },
                {
                    message: 'stroke-dasharray should read "x 1-x" mid-animation',
                    timeout: 2500
                }
            )
            .toBe(true)

        // At the end, stroke-dasharray is "1 0" (fully drawn).
        await expect
            .poll(
                async () => {
                    const values = await readDash()
                    if (!values) return false
                    return values[0] > 0.999 && values[1] < 0.001
                },
                {
                    message: 'stroke-dasharray should end at "1 0" for a fully drawn path',
                    timeout: 3000
                }
            )
            .toBe(true)

        await expect
            .poll(
                async () =>
                    await path.evaluate(
                        (el) => !el.style.strokeDasharray && !el.style.strokeDashoffset
                    ),
                {
                    message: 'SVG path drawing should be attribute-driven, not pinned as style',
                    timeout: 1000
                }
            )
            .toBe(true)
    })

    test.skip('should support pathOffset animation', async () => {
        // pathOffset is another SVG-specific animation property
        // that should animate strokeDashoffset
        // This test is skipped until pathOffset is implemented
    })
})
