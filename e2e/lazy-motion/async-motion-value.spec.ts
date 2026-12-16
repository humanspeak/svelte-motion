import { expect, test } from '@playwright/test'

// Motion 15.0.3 (#4160, `packages/motion-dom/src/render/VisualElement.ts`
// constructor): a late node keeps a style motion value changed before its
// features loaded, and that value wins over `initial`.
test.describe('LazyMotion async motion value', () => {
    test('keeps a motion value changed before the features load', async ({ page }) => {
        await page.goto('/tests/lazy-motion/async-motion-value?@isPlaywright=true')

        await expect(page.getByTestId('loaded')).toHaveText('true')
        await expect.poll(() => page.getByTestId('values').textContent()).toBe('200,100,200')

        const translateX = (testId: string) =>
            page
                .getByTestId(testId)
                .evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41)

        await expect.poll(() => translateX('kept')).toBeCloseTo(200, 0)
        await expect.poll(() => translateX('initial')).toBeCloseTo(100, 0)
        await expect.poll(() => translateX('wins')).toBeCloseTo(200, 0)

        await expect.poll(() => page.getByTestId('svg-values').textContent()).toBe('200,100,200')

        const svgCx = (testId: string) =>
            page.getByTestId(testId).evaluate((el) => Number.parseFloat(getComputedStyle(el).cx))

        await expect.poll(() => svgCx('svg-kept')).toBeCloseTo(200, 0)
        await expect.poll(() => svgCx('svg-initial')).toBeCloseTo(100, 0)
        await expect.poll(() => svgCx('svg-wins')).toBeCloseTo(200, 0)
    })
})
