/**
 * Reads the pixel translation an element's inline `transform` applies, so
 * jsdom layout fixtures can place a box where a browser would draw it.
 *
 * Accepts every form Motion writes: `translateX()` / `translateY()` from a
 * value render, `translate3d(x, y, 0)` from Motion 14's projection, and
 * `translate(x, y)` from Motion 15's (`projection/styles/transform.ts`
 * @ v15.0.0). Translations add up across the transform list.
 *
 * @param style The element's inline style.
 * @returns The summed `x` and `y` translation in pixels.
 *
 * @example
 * ```ts
 * readTranslate(element.style) // { x: 30, y: 0 } for "translate(30px, 0px)"
 * ```
 */
export const readTranslate = ({ transform }: CSSStyleDeclaration): { x: number; y: number } => {
    let x = 0
    let y = 0
    transform.replace(
        /translate(X|Y|3d)?\((-?[\d.]+)px(?:, (-?[\d.]+)px)?/g,
        (_, type: string | undefined, a: string, b: string | undefined) => {
            if (type === 'Y') y += parseFloat(a)
            else x += parseFloat(a)
            if (b !== undefined) y += parseFloat(b)
            return ''
        }
    )
    return { x, y }
}
