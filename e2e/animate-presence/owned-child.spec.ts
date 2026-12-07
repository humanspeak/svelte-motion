import { expect, test, type Page } from '@playwright/test'

const URL = '/tests/animate-presence/owned-child?@isPlaywright=true'

const gotoOwnedChild = async (page: Page): Promise<void> => {
    await page.goto(URL)
    await page.waitForFunction(() => window.MotionIsMounted === true)
}

test.describe('AnimatePresence owned child', () => {
    test('retains and exits the original node without creating a clone', async ({ page }) => {
        await gotoOwnedChild(page)
        const child = page.getByTestId('owned-child')
        const original = await child.elementHandle()
        expect(original).toBeTruthy()

        // This case isolates ordinary removal after the initial enter settles.
        await page.waitForTimeout(900)
        await page.getByTestId('owned-toggle').click()
        await expect(child).toHaveCount(1)

        await expect
            .poll(
                async () =>
                    child.evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity)),
                { timeout: 500, intervals: [16, 32, 50] }
            )
            .toBeLessThan(0.95)

        expect(await child.evaluate((node, before) => node === before, original)).toBe(true)
        await expect(page.locator('[data-clone="true"]')).toHaveCount(0)

        await expect(child).toHaveCount(0)
        await expect(page.getByTestId('owned-exit-count')).toHaveText('exits completed: 1')
    })

    test('completes when removed during the initial enter animation', async ({ page }) => {
        await gotoOwnedChild(page)
        const child = page.getByTestId('owned-child')
        await expect(child).toHaveCount(1)

        // Hydration is complete, but the 800ms initial enter is still running.
        await page.getByTestId('owned-toggle').click()

        await expect(page.locator('[data-clone="true"]')).toHaveCount(0)
        await expect(child).toHaveCount(0)
        await expect(page.getByTestId('owned-exit-count')).toHaveText('exits completed: 1')
    })

    test('preserves live canvas pixels and makes the exiting node inert', async ({ page }) => {
        await gotoOwnedChild(page)
        const input = page.getByTestId('owned-input')
        const canvas = page.getByTestId('owned-canvas')
        await expect
            .poll(async () =>
                canvas.evaluate(
                    (node: HTMLCanvasElement) =>
                        node.getContext('2d')!.getImageData(12, 12, 1, 1).data[3]
                )
            )
            .toBe(255)
        await input.focus()
        await input.press('Escape')
        await page.waitForTimeout(120)

        // Motion 15: the exiting element is `inert`, so it can't keep focus
        // (`PopChild.tsx:186-197` @ v15.0.0).
        await expect(page.getByTestId('owned-child')).toHaveAttribute('inert', '')
        await expect(input).not.toBeFocused()
        await expect(page.getByTestId('owned-focus-status')).toHaveText(
            'inert during exit · focus released'
        )
        expect(
            await page
                .getByTestId('owned-child')
                .evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity))
        ).toBeLessThan(0.95)
        const pixel = await canvas.evaluate((node: HTMLCanvasElement) => [
            ...node.getContext('2d')!.getImageData(12, 12, 1, 1).data
        ])
        expect(pixel[1]).toBeGreaterThan(pixel[0])
        expect(pixel[1]).toBeGreaterThan(pixel[2])
        expect(pixel[3]).toBe(255)
        await expect(page.locator('[data-clone="true"]')).toHaveCount(0)
        await expect(input).toHaveCount(0)
    })

    test('makes legacy focus loss visible when the original is removed', async ({ page }) => {
        await gotoOwnedChild(page)
        const input = page.getByTestId('legacy-input')
        await input.focus()
        await input.press('Escape')
        await page.waitForTimeout(120)

        await expect(page.getByTestId('legacy-focus-status')).toHaveText('focus lost on removal')
        await expect(
            page.locator(
                '[data-testid="legacy-child"]:not([data-clone="true"]) [data-testid="legacy-input"]'
            )
        ).toHaveCount(0)
        await expect(page.locator('[data-testid="legacy-child"][data-clone="true"]')).toHaveCount(1)
        expect(
            await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? null)
        ).not.toBe('legacy-input')
    })

    test('cancels an exit on re-entry without replacing the node', async ({ page }) => {
        await gotoOwnedChild(page)
        const child = page.getByTestId('owned-child')
        const original = await child.elementHandle()

        await page.getByTestId('owned-toggle').click()
        await page.waitForTimeout(120)
        await page.getByTestId('owned-toggle').click()

        await expect(child).toBeVisible()
        expect(await child.evaluate((node, before) => node === before, original)).toBe(true)
        await page.waitForTimeout(550)
        await expect(child).toBeVisible()
        await expect(page.locator('[data-clone="true"]')).toHaveCount(0)
    })

    test('a clone re-entry reverses a small tilt without spinning round', async ({ page }) => {
        await gotoOwnedChild(page)
        // Let the enter settle, then exit and re-enter mid-exit: the exit
        // tilts to -3deg, so the re-entry catches it a fraction of a degree in.
        await page.waitForTimeout(900)
        await page.getByTestId('legacy-toggle').click()
        await page.waitForTimeout(150)
        await page.getByTestId('legacy-toggle').click()

        // Every painted frame of the reversal, as a signed angle.
        const angles = await page.evaluate(async () => {
            const out: number[] = []
            const start = performance.now()
            while (performance.now() - start < 1100) {
                await new Promise((resolve) => requestAnimationFrame(resolve))
                for (const node of document.querySelectorAll('[data-testid="legacy-child"]')) {
                    const match = getComputedStyle(node).transform.match(/matrix\(([^)]+)\)/)
                    if (!match) continue
                    const [a, b] = match[1].split(',').map(Number)
                    out.push((Math.atan2(b, a) * 180) / Math.PI)
                }
            }
            return out
        })

        expect(angles.length).toBeGreaterThan(0)
        expect(Math.max(...angles.map(Math.abs))).toBeLessThanOrEqual(3.5)
    })

    test('shows the clone and real-node mechanisms side by side', async ({ page }) => {
        await gotoOwnedChild(page)
        await page.getByTestId('compare-exit').click()
        await page.waitForTimeout(120)

        const legacyExit = page.locator('[data-testid="legacy-child"][data-clone="true"]')
        await expect(legacyExit).toHaveCount(1)
        await expect(legacyExit).toHaveAttribute('aria-hidden', 'true')
        expect(await legacyExit.evaluate((node) => (node as HTMLElement).inert)).toBe(true)

        const ownedExit = page.getByTestId('owned-child')
        await expect(ownedExit).toHaveCount(1)
        await expect(ownedExit).not.toHaveAttribute('data-clone', 'true')
    })

    test('keeps the owned-child harness linked from the root test index', async ({ page }) => {
        await page.goto('/?@isPlaywright=true')
        await expect(
            page.getByRole('link', { name: 'Clone vs owned child (real-node exit)' })
        ).toHaveAttribute('href', /\/tests\/animate-presence\/owned-child/)
    })
})
