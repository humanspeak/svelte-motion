import { expect, test } from '@playwright/test'

// Motion 15.0.3 parity: controls.start() and controls.set() accept inline
// transition, transitionEnd, and dynamic-variant resolvers receiving
// (custom, current, velocity).
test.describe('Animation controls definitions', () => {
    test('start transitionEnd and set dynamic-variant resolvers work end-to-end', async ({
        page
    }) => {
        await page.goto('/tests/motion/controls-definition?@isPlaywright=true')

        const translateX = () =>
            page
                .getByTestId('box')
                .evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41)
        const opacity = () =>
            page
                .getByTestId('box')
                .evaluate((el) => Number.parseFloat(getComputedStyle(el).opacity))

        await page.getByTestId('start').click()
        await expect.poll(translateX).toBeCloseTo(120, 0)
        await expect.poll(opacity).toBeCloseTo(0.5, 2)

        await page.getByTestId('set-variant').click()
        await expect.poll(translateX).toBeCloseTo(160, 0)
        await expect(page.getByTestId('variant-args')).toContainText('custom=40, current.x=120')

        await page.getByTestId('set-resolver').click()
        await expect.poll(translateX).toBeCloseTo(200, 0)
        await expect(page.getByTestId('variant-args')).toContainText('custom=40, current.x=160')

        await page.getByTestId('reset').click()
        await expect.poll(translateX).toBeCloseTo(0, 0)
        await expect.poll(opacity).toBeCloseTo(1, 2)
    })
})
