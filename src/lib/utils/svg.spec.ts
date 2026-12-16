/**
 * @vitest-environment jsdom
 */
import { camelCaseAttributes, camelToDash, motionValue } from 'motion-dom'
import { describe, expect, it } from 'vitest'
import {
    buildSVGFirstRenderProps,
    extractSVGMotionValueAttributes,
    isSVGMotionValueAttribute,
    isSVGStyleKey,
    resolveSVGAttrKey,
    resolveSVGTagName,
    SVG_TAG_CASING,
    SVG_TAGS,
    svgLengthStyleValue
} from './svg'

describe('resolveSVGTagName', () => {
    it('should restore the spec casing of filter primitives', () => {
        // SVG tag names are case-sensitive; `fedisplacementmap` in the SVG namespace
        // is an inert SVGElement, so its `scale` attribute does nothing.
        expect(resolveSVGTagName('fedisplacementmap')).toBe('feDisplacementMap')
        expect(resolveSVGTagName('feturbulence')).toBe('feTurbulence')
        expect(resolveSVGTagName('fegaussianblur')).toBe('feGaussianBlur')
        expect(resolveSVGTagName('fefunca')).toBe('feFuncA')
    })

    it('should restore the spec casing of non-filter camelCase elements', () => {
        expect(resolveSVGTagName('clippath')).toBe('clipPath')
        expect(resolveSVGTagName('lineargradient')).toBe('linearGradient')
        expect(resolveSVGTagName('radialgradient')).toBe('radialGradient')
        expect(resolveSVGTagName('textpath')).toBe('textPath')
        expect(resolveSVGTagName('foreignobject')).toBe('foreignObject')
        expect(resolveSVGTagName('animatetransform')).toBe('animateTransform')
    })

    it('should pass through all-lowercase SVG tags and non-SVG tags', () => {
        expect(resolveSVGTagName('circle')).toBe('circle')
        expect(resolveSVGTagName('path')).toBe('path')
        expect(resolveSVGTagName('div')).toBe('div')
    })

    it('should be idempotent on already-correct casing', () => {
        expect(resolveSVGTagName('feDisplacementMap')).toBe('feDisplacementMap')
        expect(resolveSVGTagName('clipPath')).toBe('clipPath')
    })

    it('should only map tags that are recognized SVG elements', () => {
        for (const lower of Object.keys(SVG_TAG_CASING)) {
            expect(SVG_TAGS.has(lower)).toBe(true)
        }
    })

    it('should produce a canonical name that lowercases back to its key', () => {
        for (const [lower, canonical] of Object.entries(SVG_TAG_CASING)) {
            expect(canonical.toLowerCase()).toBe(lower)
        }
    })

    it('should create a live element for a canonicalized filter primitive', () => {
        const el = document.createElementNS(
            'http://www.w3.org/2000/svg',
            resolveSVGTagName('fedisplacementmap')
        )
        expect(el.tagName).toBe('feDisplacementMap')
    })
})

describe('motion-dom casing primitives', () => {
    it('should expose camelToDash and camelCaseAttributes as public exports', () => {
        // Plan 002 amendment, point 2: import both; do not vendor a copy, so
        // upstream additions track automatically on version bumps.
        expect(typeof camelToDash).toBe('function')
        expect(camelCaseAttributes).toBeInstanceOf(Set)
    })

    it('should carry 23 camelCase attribute entries (drift reference for version bumps)', () => {
        // motion-dom v12.42.2, camel-case-attrs.ts:4-28. A change here means
        // upstream extended the allowlist — re-verify the SSR casing gate.
        expect(camelCaseAttributes.size).toBe(23)
        expect(camelCaseAttributes.has('viewBox')).toBe(true)
    })

    it('should not dash-case an already-kebab key', () => {
        expect(camelToDash('stroke-width')).toBe('stroke-width')
    })
})

describe('resolveSVGAttrKey', () => {
    it('should map attrX/attrY/attrScale to their SVG attribute names', () => {
        // Upstream: buildSVGAttrs renders attrX -> attrs.x (build-attrs.ts:82-85)
        expect(resolveSVGAttrKey('attrX')).toBe('x')
        expect(resolveSVGAttrKey('attrY')).toBe('y')
        expect(resolveSVGAttrKey('attrScale')).toBe('scale')
    })

    it('should pass non-attr keys through untouched', () => {
        expect(resolveSVGAttrKey('cx')).toBe('cx')
        expect(resolveSVGAttrKey('strokeWidth')).toBe('strokeWidth')
        expect(resolveSVGAttrKey('viewBox')).toBe('viewBox')
    })

    it('should only strip the prefix when followed by an uppercase char', () => {
        // Mirrors upstream's /^attr([A-Z])/ conversion; `attribute` must not become `ibute`.
        expect(resolveSVGAttrKey('attribute')).toBe('attribute')
        expect(resolveSVGAttrKey('attr')).toBe('attr')
        expect(resolveSVGAttrKey('attrx')).toBe('attrx')
    })
})

describe('isSVGMotionValueAttribute', () => {
    it('should accept allowlisted attributes and attr-prefixed keys', () => {
        expect(isSVGMotionValueAttribute('cx')).toBe(true)
        expect(isSVGMotionValueAttribute('attrX')).toBe(true)
        expect(isSVGMotionValueAttribute('attrScale')).toBe(true)
    })

    it('should accept kebab-case DOM spellings', () => {
        expect(isSVGMotionValueAttribute('stroke-width')).toBe(true)
        expect(isSVGMotionValueAttribute('stroke-dashoffset')).toBe(true)
        expect(isSVGMotionValueAttribute('stop-color')).toBe(true)
    })

    it('should accept path props so svgEffect can select its path writer', () => {
        expect(isSVGMotionValueAttribute('pathLength')).toBe(true)
        expect(isSVGMotionValueAttribute('pathOffset')).toBe(true)
        expect(isSVGMotionValueAttribute('pathSpacing')).toBe(true)
    })

    it('should claim every MotionValue prop like upstream SVG scraping', () => {
        for (const key of ['fill', 'stroke', 'opacity', 'transform', 'offsetDistance', 'custom']) {
            expect(isSVGMotionValueAttribute(key)).toBe(true)
        }
    })
})

describe('extractSVGMotionValueAttributes', () => {
    it('should split MotionValue attributes from static attributes', () => {
        const cx = motionValue(10)
        const { motionValueAttrs, staticAttrs } = extractSVGMotionValueAttributes({
            cx,
            cy: 25,
            fill: 'red'
        })

        expect(motionValueAttrs).toEqual({ cx })
        expect(staticAttrs).toEqual({ cy: 25, fill: 'red' })
    })

    it('should keep MotionValue keys un-renamed so svgEffect can route them', () => {
        // svgEffect does its own `attr` prefix conversion (effects/svg/index.ts).
        // Pre-renaming attrX -> x would make it hit the `key in element.style`
        // branch and become a CSS style instead of an attribute.
        const scale = motionValue(2)
        const { motionValueAttrs, staticAttrs } = extractSVGMotionValueAttributes({
            attrScale: scale
        })

        expect(motionValueAttrs).toEqual({ attrScale: scale })
        expect(motionValueAttrs).not.toHaveProperty('scale')
        expect(staticAttrs).toEqual({})
    })

    it('should rename static attr-prefixed props to their attribute names', () => {
        const { motionValueAttrs, staticAttrs } = extractSVGMotionValueAttributes({
            attrX: 10,
            attrY: 20
        })

        expect(motionValueAttrs).toEqual({})
        expect(staticAttrs).toEqual({ x: 10, y: 20 })
        expect(staticAttrs).not.toHaveProperty('attrX')
    })

    it('should claim kebab-case keys without renaming them', () => {
        // `'stroke-width' in element.style` is true in Chromium, so svgEffect routes
        // the kebab key correctly on its own once we hand it over.
        const strokeWidth = motionValue(2)
        const { motionValueAttrs, staticAttrs } = extractSVGMotionValueAttributes({
            'stroke-width': strokeWidth
        })

        expect(motionValueAttrs).toEqual({ 'stroke-width': strokeWidth })
        expect(staticAttrs).toEqual({})
    })

    it('should claim path props for the SVG path pipeline', () => {
        const pathLength = motionValue(0.5)
        const { motionValueAttrs, staticAttrs } = extractSVGMotionValueAttributes({ pathLength })

        expect(motionValueAttrs).toEqual({ pathLength })
        expect(staticAttrs).toEqual({})
    })

    it('should claim custom MotionValue attributes like upstream', () => {
        const custom = motionValue(1)
        const { motionValueAttrs, staticAttrs } = extractSVGMotionValueAttributes({ custom })

        expect(motionValueAttrs).toEqual({ custom })
        expect(staticAttrs).toEqual({})
    })

    it('should leave plain objects that are not MotionValues untouched', () => {
        const notAValue = { get: () => 5 }
        const { motionValueAttrs, staticAttrs } = extractSVGMotionValueAttributes({ cx: notAValue })

        expect(motionValueAttrs).toEqual({})
        expect(staticAttrs).toEqual({ cx: notAValue })
    })

    it('should handle an empty prop bag', () => {
        expect(extractSVGMotionValueAttributes({})).toEqual({
            motionValueAttrs: {},
            staticAttrs: {}
        })
    })

    it('should not mutate the input object', () => {
        const cx = motionValue(10)
        const rest = { cx, attrX: 4, fill: 'blue' }
        extractSVGMotionValueAttributes(rest)

        expect(rest).toEqual({ cx, attrX: 4, fill: 'blue' })
    })
})

describe('filter-primitive attributes', () => {
    // Plan 005 drives feTurbulence/feOffset/feGaussianBlur from MotionValues. An
    // unclaimed key falls through to the raw spread and renders `[object Object]`,
    // the exact failure this feature exists to eliminate.

    it('should claim the camelCase filter keys that upstream lists', () => {
        // Resolved against motion-dom's exported `camelCaseAttributes` rather than a
        // hand-written list, so upstream additions track on version bumps.
        for (const key of ['stdDeviation', 'baseFrequency', 'numOctaves']) {
            expect(camelCaseAttributes.has(key)).toBe(true)
            expect(isSVGMotionValueAttribute(key)).toBe(true)
        }
    })

    it('should claim the lowercase filter keys upstream cannot cover', () => {
        // `camelCaseAttributes` only lists camelCase names, so these need adding
        // explicitly — they are not in it.
        for (const key of ['dx', 'dy', 'radius']) {
            expect(camelCaseAttributes.has(key)).toBe(false)
            expect(isSVGMotionValueAttribute(key)).toBe(true)
        }
    })

    it('should route filter keys into motionValueAttrs, never the raw spread', () => {
        const values = {
            stdDeviation: motionValue(4),
            baseFrequency: motionValue(0.05),
            numOctaves: motionValue(2),
            dx: motionValue(3),
            dy: motionValue(3),
            radius: motionValue(1)
        }
        const { motionValueAttrs, staticAttrs } = extractSVGMotionValueAttributes({ ...values })

        expect(Object.keys(motionValueAttrs).sort()).toEqual(Object.keys(values).sort())
        expect(staticAttrs).toEqual({})
    })

    it("should claim pathLength for svgEffect's dedicated path writer", () => {
        expect(camelCaseAttributes.has('pathLength')).toBe(true)
        expect(isSVGMotionValueAttribute('pathLength')).toBe(true)

        const pathLength = motionValue(0.5)
        const { motionValueAttrs, staticAttrs } = extractSVGMotionValueAttributes({ pathLength })

        expect(motionValueAttrs).toEqual({ pathLength })
        expect(staticAttrs).toEqual({})
    })

    it('should keep static filter values out of motionValueAttrs', () => {
        const { motionValueAttrs, staticAttrs } = extractSVGMotionValueAttributes({
            stdDeviation: 4,
            dx: 3
        })

        expect(motionValueAttrs).toEqual({})
        expect(staticAttrs).toEqual({ stdDeviation: 4, dx: 3 })
    })

    it('should claim custom MotionValue keys', () => {
        const custom = motionValue(1)
        const { motionValueAttrs, staticAttrs } = extractSVGMotionValueAttributes({ custom })

        expect(motionValueAttrs).toEqual({ custom })
        expect(staticAttrs).toEqual({})
    })
})

/**
 * Renders a first-render result as an SVG start tag, the shape of upstream's
 * `renderToStaticMarkup` golden strings. Inline style is compacted (`a: b; c: d`
 * -> `a:b;c:d`) to match React's serialization; nothing else is adjusted.
 */
const renderTag = (
    tag: string,
    { attrs, style }: { attrs: Record<string, string>; style: string },
    staticAttrs: Record<string, string> = {}
) => {
    const parts = Object.entries({ ...staticAttrs, ...attrs }).map(([k, v]) => `${k}="${v}"`)
    if (style) parts.push(`style="${style.replace(/:\s+/g, ':').replace(/;\s+/g, ';')}"`)
    return `<${tag}${parts.length ? ` ${parts.join(' ')}` : ''}></${tag}>`
}

describe('buildSVGFirstRenderProps', () => {
    it('writes SVG lengths as unitless attributes, as upstream', () => {
        const { attrs } = buildSVGFirstRenderProps(
            { cx: 100, cy: 50, r: 5, rx: 6, ry: 7 },
            'ellipse'
        )
        expect(attrs).toMatchObject({ cx: '100', cy: '50', r: '5', rx: '6', ry: '7' })
    })

    it('gives a numeric SVG length style a px unit, as Motion 15.0.3 does', () => {
        for (const key of ['cx', 'cy', 'r', 'rx', 'ry']) {
            expect(svgLengthStyleValue(key, 60)).toBe('60px')
        }
        expect(svgLengthStyleValue('cx', '50%')).toBe('50%')
        expect(svgLengthStyleValue('opacity', 0.5)).toBe(0.5)
        expect(svgLengthStyleValue('x', 8)).toBe(8)
    })

    describe('upstream SSR goldens (framer-motion ssr.test.tsx "correctly renders SVG" @ v15.0.0)', () => {
        it('renders a circle with attribute values, path dashes and a fill-box transform', () => {
            // <motion.circle cx={motionValue(100)} initial={{ strokeWidth: 10 }}
            //   style={{ background: "#fff", pathLength: motionValue(0.5), x: 100 }} />
            const result = buildSVGFirstRenderProps(
                { cx: 100, pathLength: 0.5, x: 100, strokeWidth: 10 },
                'circle',
                { style: 'background: #fff' }
            )

            expect(renderTag('circle', result)).toBe(
                '<circle cx="100" stroke-width="10" pathLength="1" stroke-dasharray="0.5 0.5" style="background:#fff;transform:translateX(100px);transform-origin:50% 50%;transform-box:fill-box"></circle>'
            )
        })

        it('renders a rect whose transform is at its default as transform none', () => {
            // <motion.rect initial={{ x: 0 }} animate={{ x: 100 }} mask=""
            //   style={{ background: "#fff" }} className="test" />
            const result = buildSVGFirstRenderProps({ x: 0 }, 'rect', { style: 'background: #fff' })

            expect(renderTag('rect', result, { mask: '', class: 'test' })).toBe(
                '<rect mask="" class="test" style="background:#fff;transform:none;transform-origin:50% 50%;transform-box:fill-box"></rect>'
            )
        })

        it("keeps the user's transform-box", () => {
            // <motion.path initial={{ x: 0 }} animate={{ x: 100 }} mask=""
            //   style={{ background: "#fff", transformBox: "view-box" }} className="test" />
            const result = buildSVGFirstRenderProps({ x: 0 }, 'path', {
                style: 'background: #fff; transform-box: view-box'
            })

            expect(renderTag('path', result, { mask: '', class: 'test' })).toBe(
                '<path mask="" class="test" style="background:#fff;transform-box:view-box;transform:none;transform-origin:50% 50%"></path>'
            )
        })
    })

    describe('path drawing', () => {
        it('spaces the dash 1 - pathLength by default, so dashes loop seamlessly', () => {
            expect(buildSVGFirstRenderProps({ pathLength: 0.25 }, 'path').attrs).toEqual({
                pathLength: '1',
                'stroke-dasharray': '0.25 0.75'
            })
        })

        it('respects an explicit pathSpacing', () => {
            expect(
                buildSVGFirstRenderProps({ pathLength: 0.5, pathSpacing: 0.25 }, 'path').attrs
            ).toEqual({ pathLength: '1', 'stroke-dasharray': '0.5 0.25' })
        })

        it('writes stroke-dashoffset only when pathOffset has a value', () => {
            expect(
                buildSVGFirstRenderProps({ pathLength: 1, pathOffset: 0.5 }, 'path').attrs
            ).toEqual({
                pathLength: '1',
                'stroke-dasharray': '1 0',
                'stroke-dashoffset': '-0.5'
            })
        })

        it('draws the whole path when only pathOffset is set', () => {
            // A bare `initial={{ pathOffset: 0.2 }}` used to hide the path: the
            // old helper defaulted pathLength to 0. Upstream writes no dash array.
            expect(buildSVGFirstRenderProps({ pathOffset: 0.2 }, 'path').attrs).toEqual({
                pathLength: '1',
                'stroke-dashoffset': '-0.2'
            })
        })

        it('renders nothing for an element without path values', () => {
            expect(buildSVGFirstRenderProps({ opacity: 1 }, 'path').attrs).toEqual({})
        })
    })

    describe('attributes on tags other than <svg>', () => {
        it('renders geometry and paint values as attributes', () => {
            expect(buildSVGFirstRenderProps({ cx: 10, r: 4.5, fill: 'red' }, 'circle')).toEqual({
                attrs: { cx: '10', r: '4.5', fill: 'red' },
                style: ''
            })
        })

        it('renders the CSS-only values as styles', () => {
            const result = buildSVGFirstRenderProps(
                {
                    opacity: 0.5,
                    clipPath: 'inset(10%)',
                    filter: 'blur(2px)',
                    offsetDistance: '25%',
                    fill: 'red'
                },
                'rect'
            )

            expect(result.attrs).toEqual({ fill: 'red' })
            expect(result.style).toBe(
                'opacity: 0.5; clip-path: inset(10%); filter: blur(2px); offset-distance: 25%'
            )
        })

        it('strips the attr prefix and applies the default unit', () => {
            // `getAttrRender(element, node, "attrX", "x")`: `x` is a px type.
            expect(
                buildSVGFirstRenderProps({ attrX: 3, attrY: 4, attrScale: 2 }, 'rect').attrs
            ).toEqual({ x: '3px', y: '4px', scale: '2' })
        })

        it('emits dash-cased DOM names for camelCase keys', () => {
            // SVG attribute names are case-sensitive: `strokeDashoffset` is inert.
            expect(
                buildSVGFirstRenderProps(
                    { strokeDashoffset: 4, stopColor: 'red', 'stroke-width': 2 },
                    'circle'
                ).attrs
            ).toEqual({ 'stroke-dashoffset': '4', 'stop-color': 'red', 'stroke-width': '2' })
        })

        it("keeps motion-dom's camelCase attribute names", () => {
            // Guards against a hand-written allowlist: these survive only if
            // motion-dom's own `camelCaseAttributes` is the gate.
            expect(
                buildSVGFirstRenderProps(
                    { stdDeviation: 2, baseFrequency: 0.05, numOctaves: 3 },
                    'fegaussianblur'
                ).attrs
            ).toEqual({ stdDeviation: '2', baseFrequency: '0.05', numOctaves: '3' })
        })

        it('omits values that are null or undefined', () => {
            expect(buildSVGFirstRenderProps({ cx: null, cy: undefined }, 'circle').attrs).toEqual(
                {}
            )
        })

        it('renders d as an attribute', () => {
            expect(buildSVGFirstRenderProps({ d: 'M0 0L10 10' }, 'path').attrs).toEqual({
                d: 'M0 0L10 10'
            })
        })
    })

    describe('the <svg> tag', () => {
        it('renders every value but viewBox as a style, with no fill-box', () => {
            const result = buildSVGFirstRenderProps(
                { x: 20, opacity: 0.5, viewBox: '0 0 10 10' },
                'svg'
            )

            expect(result.attrs).toEqual({ viewBox: '0 0 10 10' })
            expect(result.style).toBe('opacity: 0.5; transform: translateX(20px)')
        })
    })

    it('applies a transformTemplate even without transforms', () => {
        const result = buildSVGFirstRenderProps({}, 'rect', {
            transformTemplate: () => 'rotate(45deg)'
        })

        expect(result.style).toContain('transform: rotate(45deg)')
    })

    it('never emits [object Object]', () => {
        const { attrs, style } = buildSVGFirstRenderProps({ cx: 10, attrY: 2 }, 'circle')
        for (const value of [...Object.values(attrs), style]) {
            expect(value).not.toContain('[object Object]')
        }
    })
})

describe('isSVGStyleKey', () => {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    const stop = document.createElementNS('http://www.w3.org/2000/svg', 'stop')

    it('routes transforms, origins and CSS variables to style without an element', () => {
        for (const key of ['x', 'rotate', 'originX', '--hue', 'opacity', 'clipPath']) {
            expect(isSVGStyleKey(key, undefined), key).toBe(true)
        }
    })

    it('keeps everything else on the attribute channel without an element', () => {
        expect(isSVGStyleKey('cx', undefined)).toBe(false)
        expect(isSVGStyleKey('fill', null)).toBe(false)
    })

    it("asks the mounted element's style which keys are CSS properties", () => {
        // jsdom's CSSStyleDeclaration knows `fill`; a browser also knows `cx`.
        expect(isSVGStyleKey('fill', circle)).toBe('fill' in circle.style)
        expect(isSVGStyleKey('x1', circle)).toBe(false)
    })

    it('never styles path dashes, attr-prefixed keys or d', () => {
        for (const key of ['pathLength', 'pathOffset', 'pathSpacing', 'attrX', 'attrScale', 'd']) {
            expect(isSVGStyleKey(key, circle), key).toBe(false)
        }
    })

    it('treats offset on a gradient stop as its attribute', () => {
        Object.defineProperty(stop.style, 'offset', { value: '', configurable: true })
        expect(isSVGStyleKey('offset', stop)).toBe(false)
    })
})
