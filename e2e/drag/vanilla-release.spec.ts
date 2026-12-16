import { expect, test, type Locator, type Page } from '@playwright/test'

/**
 * Vanilla `drag()` releases through its own numeric driver, as in Motion
 * 15.0.3 (motion-dom `gestures/drag/release.ts`, `bd5027221`).
 *
 * Ports of the two browser tests upstream added with it:
 * - `tests/gestures/drag-animate.spec.ts` "release and an animated rotation
 *   share the transform" (`drag-animate.html?target=160`).
 * - `tests/gestures/drag-basic.spec.ts` "a press without a drag snaps a
 *   percentage offset back to zero"
 *   (`drag-basic.html?x=200&percentage=true&return=x`).
 */

const URL = '/tests/drag/vanilla-release?@isPlaywright=true'

/** The box's translate, rounded to whole pixels like upstream's helper. */
const translate = (box: Locator) =>
    box.evaluate((el) => {
        const m = new DOMMatrixReadOnly(getComputedStyle(el).transform)
        return { x: Math.round(m.m41), y: Math.round(m.m42) }
    })

/** The page's recorded drag/animate events. */
const events = (page: Page) =>
    page.evaluate(() => (window as unknown as { dragEvents: string[] }).dragEvents)

/** Wait `count` rendered animation frames. */
const frames = async (page: Page, count: number) => {
    for (let i = 0; i < count; i++) {
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)))
    }
}

test.describe('drag/vanilla-release', () => {
    test('release and an animated rotation share the transform', async ({ page }) => {
        await page.goto(`${URL}&case=rotate`)
        const box = page.getByTestId('box')
        await box.waitFor({ state: 'visible' })
        await page.waitForFunction(
            () => typeof (window as unknown as { animateBox?: unknown }).animateBox === 'function'
        )
        const rect = await box.boundingBox()
        if (!rect) throw new Error('no bounding box')
        const cx = rect.x + rect.width / 2
        const cy = rect.y + rect.height / 2

        await page.mouse.move(cx, cy)
        await page.mouse.down()
        await page.mouse.move(cx + 40, cy, { steps: 5 })
        await page.evaluate(() => {
            ;(
                window as unknown as {
                    animateBox: (to: Record<string, number>, duration?: number) => unknown
                }
            ).animateBox({ rotate: 90 }, 1)
        })
        await frames(page, 2)
        await page.mouse.up()

        // The release updates x while rotate is running on the same element.
        await expect.poll(() => translate(box)).toEqual({ x: 160, y: 0 })
        await expect.poll(() => events(page)).toContain('animated')
        await frames(page, 2)
        expect(await translate(box)).toEqual({ x: 160, y: 0 })
        const rotation = await box.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).b)
        expect(rotation).toBeCloseTo(1)
    })

    test('a press without a drag snaps a percentage offset back to zero', async ({ page }) => {
        await page.goto(`${URL}&case=percentage`)
        const box = page.getByTestId('box')
        await box.waitFor({ state: 'visible' })

        // 200% of the 50px box: its left edge is 100px right of its slot.
        await expect.poll(async () => (await translate(box)).x).toBe(100)
        const rect = await box.boundingBox()
        if (!rect) throw new Error('no bounding box')

        await page.mouse.click(rect.x + 5, rect.y + 5)

        await expect.poll(async () => (await translate(box)).x).toBe(0)
        expect(await events(page)).toEqual([])
    })
})
