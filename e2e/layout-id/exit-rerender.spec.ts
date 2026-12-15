import { expect, test, type Page } from '@playwright/test'

/**
 * Motion 15.0.3 (upstream #4171): a shared `layoutId` element that closes
 * mid-animation, while the element it closes into re-renders, must not throw
 * when the projection counts layers. Port of upstream's
 * `packages/framer-motion/cypress/integration/layout-shared-exit-rerender.ts`.
 * Fixture: `src/routes/tests/layout-id/exit-rerender/+page.svelte`.
 */
const URL = '/tests/layout-id/exit-rerender?@isPlaywright=true'

const collectErrors = (page: Page) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
    })
    return errors
}

test.describe('layoutId exit with a re-render', () => {
    test("doesn't throw when the closing element re-renders mid-animation", async ({ page }) => {
        const errors = collectErrors(page)
        await page.goto(URL)
        await page.waitForTimeout(200)
        await page.getByTestId('card').click()
        await page.waitForTimeout(1500)

        await expect(page.getByTestId('renders')).toHaveText('1')
        expect(errors).toEqual([])
    })
})
