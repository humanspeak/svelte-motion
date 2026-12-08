import { expect, test } from '@playwright/test'

test.describe('SVG pathLength Animation', () => {
    test('animates pathLength 0→1 with normalized dash attributes and no flash', async ({
        page
    }) => {
        const url = '/tests/motion/svg-path-length'
        // The first frame is the server-rendered markup: read it there, before
        // any script runs, instead of racing the 2s draw that starts on
        // hydration (a slow runner is already 15%+ in by the first read).
        const html = await (await page.request.get(url)).text()
        const ssrPath = html.match(/<path\b[^>]*data-testid="animated-path"[^>]*>/)?.[0]
        expect(ssrPath, 'the path is server rendered').toBeTruthy()
        const ssrAttr = (name: string) =>
            // Case-insensitive: Svelte serialises `pathLength` as `pathlength`,
            // which the HTML parser restores for SVG.
            ssrPath!.match(new RegExp(`\\s${name}="([^"]*)"`, 'i'))?.[1] ?? null
        expect(ssrAttr('pathLength'), 'pathLength="1" on first paint').toBe('1')
        const initialAttrDash = ssrAttr('stroke-dasharray')
        expect(initialAttrDash, 'initial stroke-dasharray attribute should be emitted').toBeTruthy()
        const initVals = initialAttrDash!.split(/[\s,]+/).map((v) => parseFloat(v))
        // Nothing drawn yet, and dash + gap sum to the normalised length.
        expect(initVals[0], 'initial first dash value should be ~0').toBeLessThan(0.01)
        expect(Math.abs(initVals[0] + initVals[1] - 1)).toBeLessThan(0.01)

        await page.goto(url)
        const path = page.getByTestId('animated-path')
        await expect(path).toBeVisible()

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
