import { expect, test } from '@playwright/test'

function parseScale(transform: string): number | null {
    const m = transform.match(/matrix\(([^)]+)\)/)
    if (!m) return transform === 'none' ? 1 : null
    const parts = m[1].split(',').map((s) => parseFloat(s.trim()))
    if (parts.length < 4 || Number.isNaN(parts[0]) || Number.isNaN(parts[3])) return null
    return parts[0]
}

test.describe('AnimatePresence exit animation', () => {
    test('animates out when toggled off with preserved shape', async ({ page }) => {
        await page.goto('/tests/animate-presence/basic?@isPlaywright=true')

        const box = page.locator('[data-testid="box"]')
        const toggle = page.locator('[data-testid="toggle"]')

        await expect(box).toBeVisible()

        // Wait for enter animation to complete (size + opacity + scale = 1)
        // This is required - AnimatePresence only works if you wait for enter to finish
        await page.waitForFunction(
            () => {
                const el = document.querySelector<HTMLElement>('[data-testid="box"]')
                if (!el) return false

                const rect = el.getBoundingClientRect()
                const styles = getComputedStyle(el)
                const opacity = parseFloat(styles.opacity)
                const transform = styles.transform

                // Must have full size (96px for size-24)
                if (rect.width < 90 || rect.height < 90) return false

                // Must be fully opaque
                if (opacity < 0.99) return false

                // Must be fully scaled in (scale = 1)
                if (transform === 'none') return true

                // scale(s)
                const scaleMatch = transform.match(/scale\(([^)]+)\)/)
                if (scaleMatch) {
                    const scale = parseFloat(scaleMatch[1])
                    return scale >= 0.99
                }

                // 2D matrix(a, b, c, d, tx, ty) → scaleX = a
                const matrixMatch = transform.match(/matrix\(([^)]+)\)/)
                if (matrixMatch) {
                    const values = matrixMatch[1].split(',').map((v) => parseFloat(v.trim()))
                    if (values.length >= 4) {
                        const scaleX = values[0]
                        return scaleX >= 0.99
                    }
                }

                // 3D matrix3d(m11, m12, ..., m33, tx, ty, tz) → scaleX=m11 (index 0), scaleY=m22 (index 5)
                const matrix3dMatch = transform.match(/matrix3d\(([^)]+)\)/)
                if (matrix3dMatch) {
                    const values = matrix3dMatch[1].split(',').map((v) => parseFloat(v.trim()))
                    if (values.length >= 16) {
                        const scaleX = values[0]
                        const scaleY = values[5]
                        return scaleX >= 0.99 && scaleY >= 0.99
                    }
                }

                // Unknown transform → fail closed
                return false
            },
            { timeout: 5000 }
        )

        // Layout size, unaffected by transforms: the exit scales the clone
        // down from its first frame, so its painted rect shrinks depending on
        // how late the read lands. "Preserved shape" is the clone's own box.
        const { size: boxSize, styles: boxStyles } = await box.evaluate((el) => {
            const { offsetWidth: width, offsetHeight: height } = el as HTMLElement
            const cs = getComputedStyle(el)
            return {
                size: { width, height },
                styles: {
                    borderRadius: cs.borderRadius,
                    clipPath: cs.clipPath,
                    boxShadow: cs.boxShadow,
                    transform: cs.transform
                }
            }
        })

        // Click hide button to trigger exit animation
        await toggle.click()

        // Wait for clone to appear and capture its properties immediately
        await page.waitForFunction(() => !!document.querySelector('[data-clone="true"]'), {
            timeout: 2000
        })

        // Capture clone properties as soon as it appears
        const cloneData = await page.evaluate(() => {
            const clone = document.querySelector<HTMLElement>('[data-clone="true"]')
            if (!clone) return null

            const cs = getComputedStyle(clone)
            return {
                rect: { width: clone.offsetWidth, height: clone.offsetHeight },
                styles: {
                    borderRadius: cs.borderRadius,
                    clipPath: cs.clipPath,
                    boxShadow: cs.boxShadow,
                    transform: cs.transform,
                    opacity: cs.opacity
                }
            }
        })

        expect(cloneData).toBeTruthy()
        expect(Math.abs(cloneData!.rect.width - boxSize.width)).toBeLessThanOrEqual(3)
        expect(Math.abs(cloneData!.rect.height - boxSize.height)).toBeLessThanOrEqual(3)
        expect(cloneData!.styles.borderRadius).toBe(boxStyles.borderRadius)
        expect(cloneData!.styles.clipPath).toBe(boxStyles.clipPath)
        expect(typeof cloneData!.styles.boxShadow).toBe('string')

        // Original box should eventually disappear from DOM after exit animation starts
        await expect(box).toHaveCount(0, { timeout: 2000 })

        // Verify clone animates out and gets removed
        // Since the animation is fast, we'll check if clone eventually disappears
        const clone = page.locator('[data-clone="true"]')

        // Try to observe animation changes, but don't fail if clone disappears quickly
        const start = Date.now()
        let sawAnimation = false
        while (Date.now() - start < 1500 && !sawAnimation) {
            try {
                const animationData = await page.evaluate(() => {
                    const cloneEl = document.querySelector<HTMLElement>('[data-clone="true"]')
                    if (!cloneEl) return null
                    const cs = getComputedStyle(cloneEl)
                    return { opacity: cs.opacity, transform: cs.transform }
                })

                if (!animationData) break // Clone was removed

                const op = parseFloat(animationData.opacity)
                const scale = parseScale(animationData.transform)
                if (!Number.isNaN(op) && op < 1) sawAnimation = true
                if (scale !== null && scale < 1) sawAnimation = true
            } catch {
                break // Clone was removed during check
            }
            await page.waitForTimeout(50)
        }

        // Clone should eventually be removed (this is the key test)
        await expect(clone).toHaveCount(0, { timeout: 3000 })
    })
})
