import {
    buildVisualProps,
    camelCaseAttributes,
    camelToDash,
    getSVGRender,
    isMotionValue,
    isSVGStyle,
    numberValueTypes,
    px,
    transformProps,
    type MotionValue
} from 'motion-dom'
import { mergeInlineStyles, parseStyleString, type TransformTemplate } from './style'

/**
 * SVG values that are inline styles on any SVG element, even before there is
 * an element to ask which values are CSS properties.
 *
 * Mirrors motion-dom's unexported `cssStyleProperties`
 * (`render/svg/utils/build-attrs.ts` @ v15.0.0), which `getSVGRender` styles
 * on a tag other than `<svg>`. It must include every value WAAPI can
 * accelerate: WAAPI writes its final value to style. `clipPath` and `filter`
 * joined in motion `49452fafb` (#3790).
 */
export const SVG_CSS_STYLE_PROPERTIES = new Set([
    'transform',
    'opacity',
    'clipPath',
    'filter',
    'offsetDistance',
    'offsetPath',
    'offsetRotate',
    'offsetAnchor'
])

/**
 * SVG lengths that are CSS properties, so Motion 15 writes them as inline
 * styles, but that have no unit in motion-dom's `numberValueTypes`.
 */
export const SVG_LENGTH_STYLE_KEYS = ['cx', 'cy', 'r', 'rx', 'ry'] as const

/**
 * Whether `key` is one of {@link SVG_LENGTH_STYLE_KEYS}.
 *
 * @param {string} key The latest-value key.
 * @returns {boolean} True for `cx`, `cy`, `r`, `rx` and `ry`.
 */
const isSVGLengthStyleKey = (key: string): boolean =>
    (SVG_LENGTH_STYLE_KEYS as readonly string[]).includes(key)

/**
 * Gives `cx`, `cy`, `r`, `rx` and `ry` a `px` unit in motion-dom's
 * `numberValueTypes`, the table every SVG writer reads its default unit from.
 *
 * Local fix for an upstream bug (Motion 15.0.0–15.0.2,
 * https://github.com/motiondivision/motion/issues/4159): Motion 15 writes
 * these as unitless inline styles (`style.cx = "60"`), which Chromium accepts
 * and Firefox drops. Every public SVG writer installs it: the SVG
 * VisualElement, and `svgEffect`, `animate` and `createScopedAnimate` through
 * {@link withSVGLengthUnits}. Idempotent, and it never replaces a type
 * upstream defines, so it becomes a no-op once Motion maps these keys itself.
 *
 * @returns {void}
 * @example
 * ensureSVGLengthUnits()
 * numberValueTypes.cx // px
 */
export const ensureSVGLengthUnits = (): void => {
    for (const key of SVG_LENGTH_STYLE_KEYS) numberValueTypes[key] ??= px
}

/**
 * Install the SVG length units ({@link ensureSVGLengthUnits}) as `writer`'s
 * module loads, and hand `writer` back unchanged, so the re-exported function
 * keeps upstream's identity and statics. The install is part of the export's
 * initializer, so it survives tree-shaking wherever the export is used (the
 * package declares only CSS as having side effects).
 *
 * @param {T} writer A motion-dom function that writes SVG values.
 * @returns {T} The same function.
 * @example
 * export const animate = withSVGLengthUnits(animateCore)
 */
export const withSVGLengthUnits = <T>(writer: T): T => {
    ensureSVGLengthUnits()
    return writer
}

/**
 * Whether Motion 15 writes `key` to an SVG element as an inline STYLE rather
 * than an attribute.
 *
 * Mirrors `getSVGValueRender` in `motion-dom/src/effects/svg/index.ts`
 * @ v15.0.0: `path*` dash keys, `attr*` keys and `d` are attributes; transforms,
 * origins and CSS variables (`isSVGStyle`) are styles; anything else is a style
 * when the browser has it as a CSS property (`key in element.style`), except
 * `offset` on a `<stop>`, which is the gradient attribute. Before an element
 * exists there is no browser to ask, so only the keys that are styles whatever
 * the element (`isSVGStyle`, plus the CSS-only values in
 * `SVG_CSS_STYLE_PROPERTIES`) count, as in upstream's `getSVGRender`.
 *
 * @param {string} key The latest-value key.
 * @param {SVGElement | null | undefined} element The mounted element, if any.
 * @returns {boolean} True when the key belongs in the inline style.
 * @example
 * isSVGStyleKey('cx', circle) // true: `cx` is a CSS property
 * isSVGStyleKey('cx', undefined) // false: no element to ask
 * isSVGStyleKey('pathLength', circle) // false: a dash attribute
 * isSVGStyleKey('x1', line) // false: no CSS property
 */
export const isSVGStyleKey = (key: string, element: SVGElement | null | undefined): boolean => {
    if ((key.startsWith('path') && !transformProps.has(key)) || key.startsWith('attr')) {
        return false
    }
    if (key === 'd') return false
    if (isSVGStyle(key) || SVG_CSS_STYLE_PROPERTIES.has(key)) return true
    return !!element && key in element.style && !(key === 'offset' && element.tagName === 'stop')
}

/**
 * Strips the `attr` prefix from `attrX`/`attrY`/`attrScale`, yielding the SVG
 * attribute name upstream renders them as (`x`/`y`/`scale`).
 *
 * Mirrors upstream's `/^attr([A-Z])/` conversion (`convertAttrKey` in
 * `motion-dom/src/effects/svg/index.ts` @ v15.0.0).
 *
 * Apply this to **static** props and to SSR output only. MotionValue-bound props
 * must reach `svgEffect` un-renamed, because it performs this conversion itself;
 * pre-renaming `attrScale` to `scale` would instead make it match the
 * `key in element.style` branch and become a CSS style.
 *
 * @param {string} key The incoming prop name.
 * @returns {string} The resolved SVG attribute name.
 * @example
 * resolveSVGAttrKey('attrX') // 'x'
 * resolveSVGAttrKey('attribute') // 'attribute' — prefix needs an uppercase char
 */
export const resolveSVGAttrKey = (key: string): string => {
    return key.replace(/^attr([A-Z])/, (_, firstChar: string) => firstChar.toLowerCase())
}

/**
 * Determines whether a top-level SVG prop is eligible for MotionValue binding.
 * Upstream claims every prop whose current or previous value is a MotionValue;
 * `svgEffect` then selects the path, style, or attribute writer from the key.
 *
 * @param {string} key The prop name to test.
 * @returns {boolean} True when the prop is attribute-bindable.
 * @example
 * isSVGMotionValueAttribute('cx') // true
 * isSVGMotionValueAttribute('stdDeviation') // true — via camelCaseAttributes
 * isSVGMotionValueAttribute('attrScale') // true
 * isSVGMotionValueAttribute('pathLength') // true — svgEffect selects its path writer
 * isSVGMotionValueAttribute('custom') // true — custom SVG attributes are supported
 */
export const isSVGMotionValueAttribute = (key: string): boolean => {
    return key.length > 0
}

/**
 * Splits an SVG element's leftover props into MotionValue-bound attributes and
 * plain static attributes.
 *
 * MotionValue keys are returned **verbatim** so `svgEffect` can apply its own
 * `attr`-prefix conversion and style-vs-attribute routing. Static attr-prefixed
 * props are renamed eagerly, with the same conversion `svgEffect` applies.
 *
 * @param {Record<string, unknown>} rest The element's unclaimed props.
 * @returns {{motionValueAttrs: Record<string, MotionValue>, staticAttrs: Record<string, unknown>}}
 *   The MotionValue-bound attrs to subscribe, and the static attrs to spread.
 * @example
 * const { motionValueAttrs, staticAttrs } = extractSVGMotionValueAttributes({
 *   cx: motionValue(10),
 *   attrX: 4
 * })
 * // motionValueAttrs -> { cx: MotionValue }   (un-renamed, for svgEffect)
 * // staticAttrs      -> { x: 4 }              (renamed, for the spread)
 */
export const extractSVGMotionValueAttributes = (
    rest: Record<string, unknown>
): {
    motionValueAttrs: Record<string, MotionValue>
    staticAttrs: Record<string, unknown>
} => {
    const motionValueAttrs: Record<string, MotionValue> = {}
    const staticAttrs: Record<string, unknown> = {}

    for (const [key, value] of Object.entries(rest)) {
        if (isMotionValue(value) && isSVGMotionValueAttribute(key)) {
            motionValueAttrs[key] = value
        } else if (!isMotionValue(value) && /^attr[A-Z]/.test(key)) {
            staticAttrs[resolveSVGAttrKey(key)] = value
        } else {
            staticAttrs[key] = value
        }
    }

    return { motionValueAttrs, staticAttrs }
}

/**
 * The attributes and inline style a motion SVG element renders before it has
 * an element: on the server, and on the client's first render.
 */
export type SVGFirstRenderProps = {
    /** DOM attribute names (`stroke-dasharray`, `pathLength`) to string values. */
    attrs: Record<string, string>
    /** The full inline style: the user's style with the visual styles merged in. */
    style: string
}

/**
 * Builds an SVG element's first-render attributes and inline style from its
 * latest values, the way Motion 15 does.
 *
 * Calls motion-dom's `buildVisualProps(getSVGRender, …)`, as framer-motion's
 * `render/svg/use-props.ts` @ v15.0.0 does, so the values are written by the
 * same functions that write them once there is an element. Without an element
 * there is no browser to say which values are CSS properties, so
 * (`render/svg/utils/get-render.ts` @ v15.0.0):
 * - on `<svg>` every value but `viewBox` is a style;
 * - on any other tag the CSS-only values (`transform`, `opacity`, `clipPath`,
 *   `filter`, `offset*`) and transforms, origins and CSS variables are styles,
 *   and everything else (`cx`, `fill`, `strokeWidth`, `attrX` → `x`) is an
 *   attribute, with its default unit (`attrX: 6` → `x="6px"`);
 * - `pathLength` writes `pathLength="1"` and `stroke-dasharray` as
 *   `"<length> <spacing ?? 1 - length>"`; `pathOffset` alone writes
 *   `stroke-dashoffset`;
 * - transforms on a tag other than `<svg>` add `transform-origin: 50% 50%`
 *   and `transform-box: fill-box` (or the `transform-box` in `style`).
 *
 * The result is adapted for Svelte: attribute names are dash-cased
 * (`strokeDasharray` → `stroke-dasharray`) unless SVG keeps them camelCase
 * (`pathLength`, `viewBox`, `stdDeviation`, …), and the visual styles are
 * merged into `style`, replacing declarations of the same property.
 *
 * @param {Record<string, unknown>} latestValues The element's latest values.
 * @param {string} tagName The SVG tag name, any casing.
 * @param {{style?: string, transformTemplate?: TransformTemplate}} [options]
 *   The serialized user style and the `transformTemplate` prop.
 * @returns {SVGFirstRenderProps} The attributes and inline style to render.
 * @example
 * buildSVGFirstRenderProps({ cx: 100, pathLength: 0.5 }, 'circle')
 * // => { attrs: { cx: '100', pathLength: '1', 'stroke-dasharray': '0.5 0.5' }, style: '' }
 */
export const buildSVGFirstRenderProps = (
    latestValues: Record<string, unknown>,
    tagName: string,
    {
        style = '',
        transformTemplate
    }: { style?: string; transformTemplate?: TransformTemplate } = {}
): SVGFirstRenderProps => {
    const visual = buildVisualProps(
        getSVGRender,
        latestValues as Parameters<typeof buildVisualProps>[1],
        {
            transformTemplate,
            // `getTransformRender` reads the user's `transform-box` from here.
            style: { transformBox: parseStyleString(style)['transform-box'] }
        },
        resolveSVGTagName(tagName)
    )

    const attrs: Record<string, string> = {}
    for (const [name, value] of Object.entries(visual.attrs)) {
        if (value === null || value === undefined) continue
        const latest = latestValues[name]
        // An attribute takes a unitless length. Write it as upstream does,
        // whether or not `ensureSVGLengthUnits` has run, so the client's
        // first render matches the server's.
        attrs[camelCaseAttributes.has(name) ? name : camelToDash(name)] =
            isSVGLengthStyleKey(name) && typeof latest === 'number' ? String(latest) : String(value)
    }

    // `buildVisualProps`'s style inherits a `setProperty` from its prototype;
    // spread to own keys only, as upstream's `use-props.ts` does.
    return { attrs, style: mergeInlineStyles(style, { ...visual.style }) }
}

/**
 * The SVG namespace URI.
 */
export const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

/**
 * Set of SVG tag names that should be created in the SVG namespace.
 * This list covers all standard SVG elements.
 */
export const SVG_TAGS = new Set([
    'svg',
    'animate',
    'animatemotion',
    'animatetransform',
    'circle',
    'clippath',
    'defs',
    'desc',
    'ellipse',
    'feblend',
    'fecolormatrix',
    'fecomponenttransfer',
    'fecomposite',
    'feconvolvematrix',
    'fediffuselighting',
    'fedisplacementmap',
    'fedistantlight',
    'fedropshadow',
    'feflood',
    'fefunca',
    'fefuncb',
    'fefuncg',
    'fefuncr',
    'fegaussianblur',
    'feimage',
    'femerge',
    'femergenode',
    'femorphology',
    'feoffset',
    'fepointlight',
    'fespecularlighting',
    'fespotlight',
    'fetile',
    'feturbulence',
    'filter',
    'foreignobject',
    'g',
    'image',
    'line',
    'lineargradient',
    'marker',
    'mask',
    'metadata',
    'mpath',
    'path',
    'pattern',
    'polygon',
    'polyline',
    'radialgradient',
    'rect',
    'set',
    'stop',
    'switch',
    'symbol',
    'text',
    'textpath',
    'title',
    'tref',
    'tspan',
    'use',
    'view'
])

/**
 * Determines whether the provided tag name is an SVG element tag.
 *
 * @param {string} tag The tag name to test.
 * @returns {boolean} True when the tag is an SVG element.
 * @example
 * isSVGTag('path') // true
 * isSVGTag('div') // false
 */
export const isSVGTag = (tag: string): boolean => {
    return SVG_TAGS.has(tag.toLowerCase())
}

/**
 * Canonical casing for the SVG elements whose tag names are not all-lowercase.
 *
 * SVG tag names are **case-sensitive**, unlike HTML. Creating
 * `fedisplacementmap` in the SVG namespace yields an inert generic `SVGElement`
 * rather than an `SVGFEDisplacementMapElement`, so the filter primitive is
 * ignored and its attributes (`scale`, `stdDeviation`, …) do nothing.
 *
 * Keys are the lowercase forms our components pass as `tag`; values are the
 * spec spellings. See the SVG 2 element index.
 */
export const SVG_TAG_CASING: Record<string, string> = {
    animatemotion: 'animateMotion',
    animatetransform: 'animateTransform',
    clippath: 'clipPath',
    feblend: 'feBlend',
    fecolormatrix: 'feColorMatrix',
    fecomponenttransfer: 'feComponentTransfer',
    fecomposite: 'feComposite',
    feconvolvematrix: 'feConvolveMatrix',
    fediffuselighting: 'feDiffuseLighting',
    fedisplacementmap: 'feDisplacementMap',
    fedistantlight: 'feDistantLight',
    fedropshadow: 'feDropShadow',
    feflood: 'feFlood',
    fefunca: 'feFuncA',
    fefuncb: 'feFuncB',
    fefuncg: 'feFuncG',
    fefuncr: 'feFuncR',
    fegaussianblur: 'feGaussianBlur',
    feimage: 'feImage',
    femerge: 'feMerge',
    femergenode: 'feMergeNode',
    femorphology: 'feMorphology',
    feoffset: 'feOffset',
    fepointlight: 'fePointLight',
    fespecularlighting: 'feSpecularLighting',
    fespotlight: 'feSpotLight',
    fetile: 'feTile',
    feturbulence: 'feTurbulence',
    foreignobject: 'foreignObject',
    lineargradient: 'linearGradient',
    radialgradient: 'radialGradient',
    textpath: 'textPath'
}

/**
 * Resolves an SVG tag name to its case-sensitive spec spelling.
 *
 * Non-SVG tags and already-correct names are returned unchanged.
 *
 * @param {string} tag The tag name to canonicalize.
 * @returns {string} The spec-cased SVG tag name.
 * @example
 * resolveSVGTagName('fedisplacementmap') // 'feDisplacementMap'
 * resolveSVGTagName('circle') // 'circle'
 * resolveSVGTagName('div') // 'div'
 */
export const resolveSVGTagName = (tag: string): string => {
    return SVG_TAG_CASING[tag.toLowerCase()] ?? tag
}

/**
 * Check if an element is any SVG element.
 */
/**
 * Determines whether the provided element is an SVGElement.
 *
 * @param {Element} element The candidate element to test.
 * @returns {element is SVGElement} True when the element is an SVG element.
 * @example
 * const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
 * if (isSVGElement(svg)) {
 *   // svg is now typed as SVGElement
 * }
 */
export const isSVGElement = (element: Element): element is SVGElement => {
    if (typeof SVGElement === 'undefined') {
        return false
    }
    return element instanceof SVGElement
}
