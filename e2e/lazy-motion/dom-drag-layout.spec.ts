import { expect, test, type Page } from '@playwright/test'

const NARROW = 100
const WIDE = 260

/**
 * Clicks "Toggle width" from inside the page and records the rendered width
 * of each `testIds` element on every painted frame for `frames` frames.
 *
 * @param page The Playwright page.
 * @param testIds The `data-testid`s to measure.
 * @param frames How many frames to sample.
 * @returns One array of widths per test id, in frame order.
 */
const toggleAndSampleWidths = (page: Page, testIds: string[], frames: number) =>
    page.evaluate(
        ([testIds, frames]) =>
            new Promise<number[][]>((resolve) => {
                const els = testIds.map((id) =>
                    document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
                )
                const out: number[][] = testIds.map(() => [])
                document.querySelector<HTMLButtonElement>('[data-testid="toggle"]')!.click()
                const step = () => {
                    els.forEach((el, i) => out[i].push(el.getBoundingClientRect().width))
                    if (out[0].length >= frames) resolve(out)
                    else requestAnimationFrame(step)
                }
                requestAnimationFrame(step)
            }),
        [testIds, frames] as const
    )

/** Widths strictly between the narrow and wide sizes, with a 4px margin. */
const midWidths = (widths: number[]) => widths.filter((w) => w > NARROW + 4 && w < WIDE - 4)

test.describe('LazyMotion domDrag and domLayout', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/tests/lazy-motion/dom-drag-layout?@isPlaywright=true')
        await page.waitForFunction(() => window.MotionIsMounted === true)
    })

    test('domDrag: the drag box follows a drag', async ({ page }) => {
        const box = page.getByTestId('drag-box')
        const start = (await box.boundingBox())!
        const x = start.x + start.width / 2
        const y = start.y + start.height / 2

        await page.mouse.move(x, y)
        await page.mouse.down()
        for (let i = 1; i <= 10; i++) await page.mouse.move(x + i * 15, y)
        await page.mouse.up()

        await expect.poll(async () => (await box.boundingBox())!.x - start.x).toBeGreaterThan(100)
    })

    test('domLayout animates a size change; layout under domDrag snaps', async ({ page }) => {
        const layout = page.getByTestId('layout-box')
        const dragLayout = page.getByTestId('drag-layout-box')
        await expect.poll(async () => (await layout.boundingBox())!.width).toBeCloseTo(NARROW, 0)
        await expect
            .poll(async () => (await dragLayout.boundingBox())!.width)
            .toBeCloseTo(NARROW, 0)

        const [layoutWidths, dragLayoutWidths] = await toggleAndSampleWidths(
            page,
            ['layout-box', 'drag-layout-box'],
            30
        )

        const layoutMid = midWidths(layoutWidths)
        expect(
            layoutMid.length,
            `domLayout widths: ${layoutWidths.map((w) => w.toFixed(0)).join(', ')}`
        ).toBeGreaterThan(3)

        expect(
            midWidths(dragLayoutWidths),
            `domDrag layout widths: ${dragLayoutWidths.map((w) => w.toFixed(0)).join(', ')}`
        ).toEqual([])
        expect(dragLayoutWidths.at(-1)).toBeCloseTo(WIDE, 0)

        await expect.poll(async () => (await layout.boundingBox())!.width).toBeCloseTo(WIDE, 0)
    })
})
