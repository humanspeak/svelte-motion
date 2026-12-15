import { expect, test, type Page } from '@playwright/test'

/**
 * A drag belongs to the pointer that started it, as in Motion 15.0.3.
 *
 * motion-dom's `PanSession` records the press's `pointerId` and ignores moves
 * and releases from any other pointer (`isOtherPointer`, upstream #4156,
 * `97811f406`). `VisualElementDragControls.start()` ends a running session
 * when another pointer presses the element (`8cc4c85be`). Upstream's unit
 * tests: `PanSession.test.ts` "only ends on the release of the pointer that
 * started it" and `drag.test.ts` "a press by a second pointer ends the first
 * pointer's drag".
 *
 * Touch and mouse can both be primary at once, so the second pointer here is
 * a mouse (id 1) and the dragging one is a touch (id 2). Playwright cannot
 * drive two pointers, so the events are dispatched from the page.
 */

const URL = '/tests/drag/second-pointer?@isPlaywright=true'

type Step =
    | {
          type: string
          target: 'card' | 'body'
          pointerType: 'mouse' | 'touch'
          pointerId: number
          dx: number
      }
    | { type: 'frames' }

/**
 * Dispatch a sequence of pointer events relative to the card's starting
 * centre, waiting two frames on each `frames` step, and return the card's
 * translateX and drag counters after every `frames` step.
 */
const run = (page: Page, steps: Step[]) =>
    page.evaluate(async (steps) => {
        const card = document.querySelector<HTMLElement>('[data-testid="drag-card"]')
        if (!card) throw new Error('no card')
        const r = card.getBoundingClientRect()
        const cx = r.left + r.width / 2
        const cy = r.top + r.height / 2
        const send = (
            target: Element,
            type: string,
            pointerType: string,
            pointerId: number,
            x: number,
            y: number
        ) =>
            target.dispatchEvent(
                new PointerEvent(type, {
                    bubbles: true,
                    cancelable: true,
                    pointerType,
                    clientX: x,
                    clientY: y,
                    button: 0,
                    buttons: type === 'pointerup' ? 0 : 1,
                    isPrimary: true,
                    pointerId
                })
            )
        const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))
        const snapshots: Array<{ x: number; starts: string | null; ends: string | null }> = []
        for (const step of steps) {
            if (step.type === 'frames') {
                await nextFrame()
                await nextFrame()
                snapshots.push({
                    x: new DOMMatrixReadOnly(getComputedStyle(card).transform).m41,
                    starts: card.getAttribute('data-drag-starts'),
                    ends: card.getAttribute('data-drag-ends')
                })
                continue
            }
            const s = step as Exclude<Step, { type: 'frames' }>
            send(
                s.target === 'card' ? card : document.body,
                s.type,
                s.pointerType,
                s.pointerId,
                cx + s.dx,
                cy
            )
        }
        return snapshots
    }, steps)

test.describe('drag/second-pointer', () => {
    test('a release by another pointer does not end the drag', async ({ page }) => {
        await page.goto(URL)
        await page.getByTestId('drag-card').waitFor({ state: 'visible' })

        const [afterDrag, afterMouse, afterRelease] = await run(page, [
            { type: 'pointerdown', target: 'card', pointerType: 'touch', pointerId: 2, dx: 0 },
            { type: 'pointermove', target: 'card', pointerType: 'touch', pointerId: 2, dx: 35 },
            { type: 'frames' },
            { type: 'pointerdown', target: 'body', pointerType: 'mouse', pointerId: 1, dx: 220 },
            { type: 'pointermove', target: 'body', pointerType: 'mouse', pointerId: 1, dx: 230 },
            { type: 'pointerup', target: 'body', pointerType: 'mouse', pointerId: 1, dx: 230 },
            { type: 'frames' },
            { type: 'pointerup', target: 'card', pointerType: 'touch', pointerId: 2, dx: 35 },
            { type: 'frames' }
        ])

        expect(afterDrag.starts).toBe('1')
        expect(afterDrag.x).toBeCloseTo(35, 0)

        // The mouse's press, move and release belong to another pointer.
        expect(afterMouse.ends).toBe('0')
        expect(afterMouse.x).toBeCloseTo(35, 0)

        // The touch's own release ends the drag.
        expect(afterRelease.ends).toBe('1')
    })

    test("a press by a second pointer ends the first pointer's drag", async ({ page }) => {
        await page.goto(URL)
        await page.getByTestId('drag-card').waitFor({ state: 'visible' })

        const [afterDrag, afterPress, afterTouchMove] = await run(page, [
            { type: 'pointerdown', target: 'card', pointerType: 'touch', pointerId: 2, dx: 0 },
            { type: 'pointermove', target: 'card', pointerType: 'touch', pointerId: 2, dx: 30 },
            { type: 'frames' },
            // The card's new centre is 30px to the right.
            { type: 'pointerdown', target: 'card', pointerType: 'mouse', pointerId: 1, dx: 30 },
            { type: 'frames' },
            { type: 'pointermove', target: 'body', pointerType: 'touch', pointerId: 2, dx: 60 },
            { type: 'frames' },
            { type: 'pointerup', target: 'body', pointerType: 'mouse', pointerId: 1, dx: 30 }
        ])

        expect(afterDrag.starts).toBe('1')
        expect(afterDrag.x).toBeCloseTo(30, 0)

        // The mouse's press ended the touch's drag.
        expect(afterPress.ends).toBe('1')

        // The touch no longer moves the card.
        expect(afterTouchMove.x).toBeCloseTo(30, 0)
    })
})
