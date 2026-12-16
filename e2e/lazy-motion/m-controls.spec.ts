import { expect, test } from '@playwright/test'

// Port of upstream's cypress `lazy-motion-controls.ts` (Motion 15.0.3):
// `useAnimationControls` from the `m` entry drives an `m` component once its
// async LazyMotion bundle has loaded.
test.describe('LazyMotion: useAnimationControls from the m entry', () => {
    test('start and set reach the m component after the features load', async ({ page }) => {
        await page.goto('/tests/lazy-motion/m-controls?@isPlaywright=true')

        const start = page.getByTestId('start')
        const reset = page.getByTestId('reset')
        const box = page.getByTestId('box')
        const opacity = () => box.evaluate((el) => getComputedStyle(el).opacity)

        await expect(start).toBeEnabled()
        expect(await opacity()).toBe('0.25')

        await start.click()
        await expect.poll(opacity).toBe('1')

        await reset.click()
        await expect.poll(opacity).toBe('0.25')
    })
})
