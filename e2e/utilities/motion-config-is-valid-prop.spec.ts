import { expect, test, type Page } from '@playwright/test'

const ROUTE = '/tests/motion-config-is-valid-prop?@isPlaywright=true'

const has = (page: Page, box: string, attribute: string) =>
    page.getByTestId(box).evaluate((el, name) => el.hasAttribute(name), attribute)

test.describe('MotionConfig.isValidProp', () => {
    test('keeps a rejected prop off elements inside the config only', async ({ page }) => {
        await page.goto(ROUTE)

        await expect(page.getByTestId('inside')).not.toHaveAttribute('data-foo')
        await expect(page.getByTestId('inside')).toHaveAttribute('data-bar', 'foo')
        await expect(page.getByTestId('after')).not.toHaveAttribute('data-foo')
        await expect(page.getByTestId('outside')).toHaveAttribute('data-foo', 'bar')
    })

    test('server-renders without the rejected prop', async ({ request }) => {
        const html = await (await request.get(ROUTE)).text()
        const tag = (testId: string) =>
            html.match(new RegExp(`<div[^>]*data-testid="${testId}"[^>]*>`))?.[0] ?? ''

        expect(tag('inside')).not.toContain('data-foo')
        expect(tag('inside')).toContain('data-bar')
        expect(tag('outside')).toContain('data-foo')
    })

    test('a nested config replaces the validator for its own children', async ({ page }) => {
        await page.goto(ROUTE)

        await expect(page.getByTestId('nested')).toHaveAttribute('data-foo', 'bar')
        await expect(page.getByTestId('nested')).not.toHaveAttribute('data-inner')
        await expect(page.getByTestId('after')).toHaveAttribute('data-inner', 'inner')
        await expect(page.getByTestId('after')).not.toHaveAttribute('data-foo')
    })

    test('changing the validator updates the mounted elements', async ({ page }) => {
        await page.goto(ROUTE)
        await expect(page.getByTestId('inside')).toHaveAttribute('data-is-loaded', 'ready')
        await page.getByTestId('mode-block-bar').click()

        await expect(page.getByTestId('inside')).toHaveAttribute('data-foo', 'bar')
        await expect(page.getByTestId('inside')).not.toHaveAttribute('data-bar')

        await page.getByTestId('mode-none').click()

        await expect(page.getByTestId('inside')).toHaveAttribute('data-bar', 'foo')
        await expect(page.getByTestId('inside-attrs')).toHaveText('data-bar data-foo data-inner')
    })

    // Upstream asks the validator about motion props too
    // (`filter-props.ts:6-10`), so one that accepts `custom` renders it.
    test('renders a motion prop only when the validator accepts it', async ({ page }) => {
        await page.goto(ROUTE)
        await expect(page.getByTestId('inside')).toHaveAttribute('data-is-loaded', 'ready')
        await expect(page.getByTestId('inside')).toHaveAttribute('custom', 'card')

        await page.getByTestId('mode-dom-only').click()
        await expect(page.getByTestId('inside')).not.toHaveAttribute('custom')
        await expect(page.getByTestId('inside')).toHaveAttribute('data-foo', 'bar')

        await page.getByTestId('mode-none').click()
        expect(await has(page, 'inside', 'custom')).toBe(false)
    })

    test('event listeners are forwarded whatever the validator says', async ({ page }) => {
        await page.goto(ROUTE)
        await expect(page.getByTestId('inside')).toHaveAttribute('data-is-loaded', 'ready')
        for (const mode of ['block-foo', 'block-bar', 'dom-only', 'none']) {
            await page.getByTestId(`mode-${mode}`).click()
            await page.getByTestId('inside').click()
        }

        await expect(page.getByTestId('clicks')).toHaveText('4')
    })
})
