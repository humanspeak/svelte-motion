import { expect, test, type Page } from '@playwright/test'

/**
 * Motion 15.0.3 (upstream #4158): a `layout` element measured across a
 * fixed-body scroll lock (`body { position: fixed; top: -scrollY }`) or its
 * unlock must not appear to move by the scroll offset. Port of upstream's
 * `packages/framer-motion/cypress/integration/layout-body-scroll-lock.ts`.
 * Fixture: `src/routes/tests/layout/body-scroll-lock/+page.svelte`.
 */
const URL = '/tests/layout/body-scroll-lock?@isPlaywright=true'
const SCROLL = 700
const TOLERANCE = 1

type Rect = { top: number; left: number }

/** Reads the card's viewport `top` and `left`. */
const readRect = (page: Page) =>
    page.getByTestId('card').evaluate((element): Rect => {
        const { top, left } = element.getBoundingClientRect()
        return { top, left }
    })

/**
 * Reads the card's viewport rect on each of the next `frames` frames (an
 * in-page `requestAnimationFrame` loop), so a short animation cannot slip
 * between two samples.
 */
const sampleFrames = (page: Page, frames: number) =>
    page.getByTestId('card').evaluate(
        (element, frames) =>
            new Promise<Rect[]>((resolve) => {
                const out: Rect[] = []
                const step = () => {
                    const { top, left } = element.getBoundingClientRect()
                    out.push({ top, left })
                    if (out.length >= frames) resolve(out)
                    else requestAnimationFrame(step)
                }
                requestAnimationFrame(step)
            }),
        frames
    )

const waitFrames = (page: Page, frames: number) =>
    page.evaluate(
        (frames) =>
            new Promise<void>((resolve) => {
                let left = frames
                const step = () => (--left <= 0 ? resolve() : requestAnimationFrame(step))
                requestAnimationFrame(step)
            }),
        frames
    )

const expectSteady = (samples: Rect[], origin: Rect) => {
    const trace = samples.map((s) => `${s.top.toFixed(1)}/${s.left.toFixed(1)}`).join(', ')
    for (const sample of samples) {
        expect(
            Math.abs(sample.top - origin.top),
            `top/left per frame: ${trace}`
        ).toBeLessThanOrEqual(TOLERANCE)
        expect(
            Math.abs(sample.left - origin.left),
            `top/left per frame: ${trace}`
        ).toBeLessThanOrEqual(TOLERANCE)
    }
}

test.describe('layout across a fixed-body scroll lock', () => {
    test('keeps layout steady on lock and unlock and animates real movement', async ({ page }) => {
        await page.goto(URL)
        await expect(page.getByTestId('card')).toBeVisible()
        await page.evaluate((y) => window.scrollTo(0, y), SCROLL)
        await waitFrames(page, 2)

        const origin = await readRect(page)

        // Lock: the scroll offset moves to the body.
        await page.getByTestId('toggle').click()
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
        expectSteady(await sampleFrames(page, 10), origin)

        // Unlock: the document scrolls back to where it was.
        await page.getByTestId('toggle').click()
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(SCROLL)
        expectSteady(await sampleFrames(page, 10), origin)

        // A real 100px move animates (1 s, linear).
        await page.getByTestId('move').click()
        await page.waitForTimeout(200)
        const { top } = await readRect(page)
        expect(top).toBeGreaterThan(origin.top + 1)
        expect(top).toBeLessThan(origin.top + 99)
    })
})
