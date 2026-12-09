import { expect, test } from '@playwright/test'

test.describe('HTML Content', () => {
    test('should animate number from 0 to 100', async ({ page }) => {
        const url = '/tests/motion/html-content?@isPlaywright=true'
        // Starts at 0: read from the server-rendered markup, the first paint,
        // rather than racing the count that starts on mount (a slow runner
        // was already at 99 by its first read).
        // Without Svelte's hydration comments (`<!---->`).
        const html = (await (await page.request.get(url)).text()).replace(/<!--.*?-->/g, '')
        expect(html).toMatch(/<pre\b[^>]*>0<\/pre>/)

        await page.goto(url)
        const pre = page.locator('pre')

        // Eventually reaches 100 within 6s (duration is 5s)
        await expect(pre).toHaveText(/^100$/, { timeout: 6000 })

        // Style assertions
        await expect(pre).toHaveCSS('font-size', '64px')
        await expect(pre).toHaveCSS('color', 'rgb(141, 240, 204)')
    })
})
