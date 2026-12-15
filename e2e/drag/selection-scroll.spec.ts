import { expect, test, type Page } from '@playwright/test'

/**
 * A mouse drag inside a scroller cancels native pointer moves, as in Motion
 * 15.0.3.
 *
 * WebKit can scroll a text selection into a dragged item's growing overflow
 * (upstream #4053, `b3fb5ec0f`). motion-dom's `PanSession` now listens for
 * `pointermove` non-passively and calls `preventDefault()` when the press was
 * a mouse and an ancestor scrolls (`scrollPositions.size > 1`: the window is
 * always tracked). Touch drags and drags outside a scroller keep passive
 * listeners. Upstream's unit test: `PanSession.test.ts` "only prevents
 * selection for mouse drags inside a scroller".
 *
 * Upstream's browser test (`tests/react/reorder-selection-scroll.spec.ts`)
 * runs only in WebKit, which our config does not run. These tests check the
 * cause instead: whether the session's listener cancelled a cancelable move.
 * `dispatchEvent` returns `false` once `preventDefault()` was called.
 */

/**
 * Press `testId`'s centre with one pointer, send one cancelable move 10px
 * lower on the same element, release, and report whether the move was
 * cancelled.
 */
const moveIsCancelled = (
    page: Page,
    testId: string,
    pointerType: 'mouse' | 'touch',
    pointerId: number
) =>
    page.evaluate(
        async ({ testId, pointerType, pointerId }) => {
            const el = document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)
            if (!el) throw new Error(`no ${testId}`)
            const r = el.getBoundingClientRect()
            const cx = r.left + r.width / 2
            const cy = r.top + r.height / 2
            const make = (type: string, y: number) =>
                new PointerEvent(type, {
                    bubbles: true,
                    cancelable: true,
                    pointerType,
                    clientX: cx,
                    clientY: y,
                    button: 0,
                    buttons: type === 'pointerup' ? 0 : 1,
                    isPrimary: true,
                    pointerId
                })
            const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))
            el.dispatchEvent(make('pointerdown', cy))
            await nextFrame()
            const cancelled = !el.dispatchEvent(make('pointermove', cy + 10))
            await nextFrame()
            el.dispatchEvent(make('pointerup', cy + 10))
            await nextFrame()
            return cancelled
        },
        { testId, pointerType, pointerId }
    )

test.describe('drag/selection-scroll', () => {
    test('a mouse drag inside a scroller cancels native pointer moves', async ({ page }) => {
        await page.goto('/tests/reorder/scrollable?@isPlaywright=true')
        await page.locator('[data-testid="item-three"]').waitFor({ state: 'visible' })

        expect(await moveIsCancelled(page, 'item-three', 'mouse', 1)).toBe(true)
    })

    test('a touch drag inside a scroller leaves pointer moves alone', async ({ page }) => {
        await page.goto('/tests/reorder/scrollable?@isPlaywright=true')
        await page.locator('[data-testid="item-three"]').waitFor({ state: 'visible' })

        expect(await moveIsCancelled(page, 'item-three', 'touch', 2)).toBe(false)
    })

    test('a mouse drag outside a scroller leaves pointer moves alone', async ({ page }) => {
        await page.goto('/tests/drag/second-pointer?@isPlaywright=true')
        await page.getByTestId('drag-card').waitFor({ state: 'visible' })

        expect(await moveIsCancelled(page, 'drag-card', 'mouse', 1)).toBe(false)
    })
})
