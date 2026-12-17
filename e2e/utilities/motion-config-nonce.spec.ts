import { expect, test, type Page } from '@playwright/test'

const ROUTE = '/tests/motion-config-nonce'
const FLAG = '@isPlaywright=true'

/** Swap the boxes and report on the exiting one and the pop `<style>`. */
const switchAndInspect = async (page: Page) => {
    await expect(page.getByTestId('box-b')).toHaveAttribute('data-is-loaded', 'ready')
    await page.getByTestId('switch').click()
    await expect(page.getByTestId('box-a')).toBeAttached()
    await expect(page.locator('[data-motion-pop-id]')).toBeAttached()

    return page.evaluate(() => {
        const exiting = document.querySelector<HTMLElement>('[data-motion-pop-id]')!
        const styles = Array.from(document.head.querySelectorAll('style'))
        return {
            position: getComputedStyle(exiting).position,
            // `nonce` is hidden from `getAttribute` once connected; the IDL
            // property still holds it.
            nonces: styles.map((style) => style.nonce)
        }
    })
}

test.describe('MotionConfig.nonce', () => {
    test('sets the nonce on the popLayout style', async ({ page }) => {
        await page.goto(`${ROUTE}?${FLAG}`)

        const { position, nonces } = await switchAndInspect(page)

        expect(position).toBe('absolute')
        expect(nonces).toContain('abc123')
    })

    // The exiting box's computed position is the proof: the pop rule only
    // applies when the policy lets the injected style through.
    test('pops the exiting element under a matching Content Security Policy', async ({ page }) => {
        await page.goto(`${ROUTE}?csp&${FLAG}`)

        const { position } = await switchAndInspect(page)

        expect(position).toBe('absolute')
    })

    test('the policy blocks the style when the nonce does not match', async ({ page }) => {
        await page.goto(`${ROUTE}?csp&nonce=wrong&${FLAG}`)

        const { position } = await switchAndInspect(page)

        expect(position).not.toBe('absolute')
    })

    test('server-renders the nonce on the enter-animation script', async ({ request }) => {
        const html = await (await request.get(`${ROUTE}?${FLAG}`)).text()
        const scriptAfter = (testId: string) =>
            html
                .slice(html.indexOf(`data-testid="${testId}"`))
                .match(/<script[^>]*>\(\(\)=>\{const p=/)?.[0]

        expect(scriptAfter('appear-inside')).toContain('<script nonce="abc123">')
        expect(scriptAfter('appear-outside')).toContain('<script>')
    })
})
