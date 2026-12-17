import { docsSections } from '#lib/docsNav.js'
import sitemapManifest from '#lib/sitemap-manifest.json'

/**
 * Metadata for one example page, keyed by slug in {@link EXAMPLES}.
 */
export type ExampleEntry = {
    /** Card/page title shown on the examples index. */
    title: string
    /** One-line description shown on the index card. */
    description: string
}

/**
 * A resolved example page: slug + route joined with its display metadata,
 * in the site's canonical (sitemap, alphabetical-by-slug) order.
 */
export type ExampleListing = {
    /** Route path, e.g. `/examples/grid-exit`. */
    route: string
    /** Directory slug, e.g. `grid-exit`. */
    slug: string
    /** Display title. */
    title: string
    /** One-line description. */
    description: string
}

const EXAMPLES: Record<string, ExampleEntry> = {
    'armed-buttons': {
        title: 'Armed Buttons',
        description:
            'Production-style archive and delete wait button microinteractions built with Svelte Motion.'
    },
    'animate-layout': {
        title: 'animateLayout',
        description:
            'Layout animations on plain elements with animateLayout — a switch knob, a shared tab underline, and a shuffled grid, no motion components.'
    },
    'scope-motion': {
        title: 'useScopeMotion',
        description:
            'Motion 14.5 scopes in Svelte with useScopeMotion — a staggered list that re-runs on a breakpoint, and a reset button that cancels every animation and restores inline styles.'
    },
    'vanilla-drag': {
        title: 'Vanilla drag()',
        description:
            'Motion 14.4 drag() on a plain element in Svelte — a slider knob constrained to its track, reset with animate() because both share the knob’s x value.'
    },
    'animate-presence': {
        title: 'AnimatePresence',
        description: 'Interactive AnimatePresence animation example using Svelte Motion.'
    },
    'animate-presence-custom': {
        title: 'AnimatePresence custom',
        description:
            'Directional exit animations powered by AnimatePresence custom data and dynamic variants.'
    },
    'animated-button': {
        title: 'Animated Button',
        description: 'Interactive animated button animation example using Svelte Motion.'
    },
    'animated-tabs': {
        title: 'Animated Tabs',
        description: 'Interactive animated tabs animation example using Svelte Motion.'
    },
    arc: {
        title: 'arc()',
        description:
            'Curved motion paths with transition.path — keyframes, rotation, and shared layout.'
    },
    'create-scoped-animate': {
        title: 'createScopedAnimate',
        description: 'An animate function bound to one element: selectors only resolve inside it.'
    },
    inertia: {
        title: 'inertia',
        description:
            'Fling a value with inertia: it coasts, bounces off a boundary, and can snap to a grid.'
    },
    'ai-gradient-card': {
        title: 'AI Gradient Card',
        description:
            'A rotating conic-gradient border with a masked glow spill, built with useMotionValue, animate, and useMotionTemplate.'
    },
    'ai-glow-border': {
        title: 'Apple Intelligence Glow Border',
        description:
            'Recreate the Apple Intelligence wavy glow border — the Siri glow effect — in Svelte with springs, feTurbulence noise, and SVG displacement.'
    },
    'characters-remaining': {
        title: 'Characters Remaining',
        description: 'Interactive characters remaining animation example using Svelte Motion.'
    },
    'color-interpolation': {
        title: 'Color Interpolation',
        description: 'Interactive color interpolation animation example using Svelte Motion.'
    },
    'conic-gradient': {
        title: 'Conic Gradient',
        description: 'Interactive conic gradient animation example using Svelte Motion.'
    },
    'custom-effects': {
        title: 'Custom Effects',
        description:
            'Animate any JavaScript object — a canvas dial driven by createEffect and animate.addEffect.'
    },
    'drag-constraints': {
        title: 'Drag Constraints',
        description:
            'A polished constrained-drag stage showing elastic overdrag, ref bounds, and spring settling.'
    },
    'drag-transforms': {
        title: 'Drag Transforms',
        description:
            'Drag translation composed with authored rotate, skew, perspective, and whileDrag transform channels.'
    },
    'fancy-like-button': {
        title: 'Fancy Like Button',
        description: 'Interactive fancy like button animation example using Svelte Motion.'
    },
    'grid-exit': {
        title: 'Grid Exit',
        description:
            'Complete a card out of a CSS grid — the exit fades in place while surviving cards FLIP into the freed slot.'
    },
    'hover-and-tap': {
        title: 'Hover and Tap',
        description: 'Interactive hover and tap animation example using Svelte Motion.'
    },
    'html-content': {
        title: 'HTML Content',
        description: 'Interactive html content animation example using Svelte Motion.'
    },
    keyframes: {
        title: 'Keyframes',
        description: 'Interactive Keyframes animation example using Svelte Motion.'
    },
    'layout-group': {
        title: 'LayoutGroup',
        description:
            'Scope shared-layout animations to a subtree so sibling regions reusing the same layoutId animate independently.'
    },
    'layout-scroll': {
        title: 'layoutScroll',
        description:
            'Keep FLIP layout animations anchored when the parent container scrolls mid-animation.'
    },
    'layout-root': {
        title: 'layoutRoot & layoutAnchor',
        description:
            'A tab underline glides one tab while the whole tab bar jumps, and a centred child stays centred while its parent resizes.'
    },
    'layout-velocity': {
        title: 'Layout velocity',
        description:
            'A spring layout animation keeps its speed when interrupted, and mass: "auto" makes bigger elements move heavier.'
    },
    'lazy-motion': {
        title: 'LazyMotion',
        description: 'Load Svelte Motion feature bundles with LazyMotion and the m namespace.'
    },
    'mobile-drawer': {
        title: 'Mobile Drawer',
        description:
            'A theme-aware drag-to-close bottom sheet built with drag, a bound y MotionValue, and dragControls.'
    },
    'motion-config': {
        title: 'MotionConfig',
        description:
            'Filter which props reach the DOM with isValidProp, and pass a Content Security Policy nonce to the styles Motion injects.'
    },
    'motion-path': {
        title: 'Motion Path',
        description: 'Interactive motion path animation example using Svelte Motion.'
    },
    'motion-value-children': {
        title: 'MotionValue children',
        description: 'Render MotionValue values as live text in motion elements.'
    },
    'multi-state-badge': {
        title: 'Multi-State Badge',
        description: 'Interactive multi-state badge animation example using Svelte Motion.'
    },
    'notifications-stack': {
        title: 'Notifications Stack',
        description: 'Interactive notifications stack animation example using Svelte Motion.'
    },
    'optimized-appear': {
        title: 'Optimized appear',
        description: 'Start SSR appear animations before Svelte hydrates the motion runtime.'
    },
    'path-morphing': {
        title: 'Path Morphing',
        description: 'Interactive path morphing animation example using Svelte Motion.'
    },
    pinch: {
        title: 'Pinch',
        description:
            'Pinch to zoom, rotate and move an element, with elastic limits and rotation snapping.'
    },
    reorder: {
        title: 'Reorder',
        description:
            'Drag-to-reorder lists with Reorder.Group and Reorder.Item — FLIP siblings and edge auto-scroll.'
    },
    'reorder-board': {
        title: 'Reorder.Board',
        description:
            'Drag cards between kanban columns with Reorder.Board, with a canMove WIP limit and auto-scrolling columns.'
    },
    'vanilla-values': {
        title: 'Vanilla Values',
        description:
            'Motion values without motion components — runes driving plain elements through styleEffect.'
    },
    view: {
        title: 'View Transitions',
        description:
            'Shared-element morphs and enter/exit view layers with animateView and the native View Transitions API.'
    },
    reordering: {
        title: 'Reordering',
        description: 'Interactive Reordering animation example using Svelte Motion.'
    },
    rotate: {
        title: 'Rotate',
        description: 'Interactive Rotate animation example using Svelte Motion.'
    },
    'presence-crossfade': {
        title: 'Presence Crossfade',
        description:
            'A card that closes back into its thumbnail: exiting layoutId elements crossfade with AnimatePresence.'
    },
    'scroll-progress': {
        title: 'Scroll Progress',
        description: 'Interactive scroll progress animation example using Svelte Motion.'
    },
    'scoped-motion-classes': {
        title: 'Scoped Motion Classes',
        description:
            'Keep component-scoped CSS selectors alive when they are passed to motion components.'
    },
    'shared-layout-animation': {
        title: 'Shared Layout Animation',
        description: 'Interactive shared layout animation example using Svelte Motion.'
    },
    'svg-css-variables': {
        title: 'SVG CSS Variables',
        description: 'Draw, trim, and erase a glowing SVG path by animating CSS variables.'
    },
    'style-string': {
        title: 'styleString',
        description: 'Interactive styleString animation example using Svelte Motion.'
    },
    'svg-animation': {
        title: 'SVG Animation',
        description:
            'Drive SVG attributes with MotionValues, then launch the luminous Signal Dock and inspect exact accelerated final-style telemetry.'
    },
    'tab-select': {
        title: 'Tab Select',
        description: 'Interactive tab select animation example using Svelte Motion.'
    },
    'tap-options': {
        title: 'Tap options',
        description:
            'Double tap, long press and auto-repeat from one tap gesture, with the tap prop’s count, hold and repeat.'
    },
    'three-effect': {
        title: 'Three.js Effect',
        description: 'Spring a mesh and ripple a shader uniform with animate() and threeEffect.'
    },
    'toggle-switch': {
        title: 'Toggle Switch',
        description: 'Interactive toggle switch animation example using Svelte Motion.'
    },
    'transform-page-point': {
        title: 'Scaled Drag Board',
        description: 'A zoomable constrained board whose draggable tile stays under the pointer.'
    },
    'transition-mixer': {
        title: 'transition.mixer',
        description:
            'Morph SVG paths with different numbers of points by blending them with a custom transition.mixer.'
    },
    'transition-out': {
        title: 'transition.out',
        description:
            'Choose the transition a value uses when it leaves a state, with a mount-only delay from initial.'
    },
    'use-animate': {
        title: 'useAnimate',
        description: 'Interactive useAnimate animation example using Svelte Motion.'
    },
    'use-animation-controls': {
        title: 'useAnimationControls',
        description: 'Coordinate motion components from a shared imperative controller.'
    },
    'use-animation-frame': {
        title: 'useAnimationFrame',
        description: 'Interactive useAnimationFrame animation example using Svelte Motion.'
    },
    'use-cycle': {
        title: 'useCycle',
        description: 'Interactive useCycle animation example using Svelte Motion.'
    },
    'use-follow-value': {
        title: 'useFollowValue',
        description:
            'One source, six personalities — compare springs and tweens with pointer, keyboard, replay, and reset controls.'
    },
    'use-in-view': {
        title: 'useInView',
        description: 'Interactive useInView animation example using Svelte Motion.'
    },
    'use-presence': {
        title: 'usePresence',
        description: 'Interactive usePresence animation example using Svelte Motion.'
    },
    'use-presence-data': {
        title: 'usePresenceData',
        description: 'Read AnimatePresence custom data from an entering or exiting child.'
    },
    'use-reduced-motion': {
        title: 'useReducedMotion',
        description: 'Interactive useReducedMotion animation example using Svelte Motion.'
    },
    'use-reduced-motion-config': {
        title: 'useReducedMotionConfig',
        description:
            'Resolve the active reduced-motion policy by combining a parent <MotionConfig> override with the OS preference.'
    },
    'use-time': {
        title: 'useTime',
        description: 'Interactive useTime animation example using Svelte Motion.'
    },
    'use-time-synced': {
        title: 'useTime (Synced)',
        description: 'Interactive useTime (synced) animation example using Svelte Motion.'
    },
    'variants-basic': {
        title: 'Variants Basic',
        description: 'Interactive variants basic animation example using Svelte Motion.'
    },
    'variants-dynamic': {
        title: 'Variants Dynamic (custom)',
        description:
            'Per-instance variants — function-form factories receive the custom prop, driving staggered index-based delays.'
    },
    'variants-while-hover': {
        title: 'Variants on whileHover',
        description:
            'Pass a variant key (or array) to whileHover, whileTap, whileFocus, whileDrag, or whileInView to reuse named states across gestures.'
    },
    'variants-propagation': {
        title: 'Variants Propagation',
        description: 'Interactive variants propagation animation example using Svelte Motion.'
    },
    'velocity-interrupts': {
        title: 'Velocity Interrupts',
        description:
            'Interrupt a gesture spring mid-flight and momentum carries — position and velocity both ride the same MotionValue into the next animation.'
    },
    'while-focus': {
        title: 'While Focus',
        description: 'Interactive while focus animation example using Svelte Motion.'
    },
    'while-in-view': {
        title: 'While In View',
        description: 'Interactive while in view animation example using Svelte Motion.'
    }
}

export { EXAMPLES }

const formatTitle = (slug: string): string =>
    slug
        .split('-')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')

export type ExampleDocLink = {
    /** Existing `/docs/...` route that explains the API behind this example. */
    href: string
    /** Human-readable topic name for descriptive anchor text. */
    title: string
}

/**
 * Explicit `/examples/<slug>` → `/docs/...` mapping for demos whose slug does
 * not match a `/docs/<slug>` route 1:1. Every target must exist in `docsSections`.
 */
const EXAMPLE_DOC_OVERRIDES: Record<string, string> = {
    'ai-glow-border': '/docs/svg-animation',
    'ai-gradient-card': '/docs/use-motion-template',
    'animated-button': '/docs/shadcn-button',
    'animated-tabs': '/docs/shadcn-tabs',
    'characters-remaining': '/docs/use-spring',
    'color-interpolation': '/docs/use-transform',
    'conic-gradient': '/docs/use-transform',
    'drag-constraints': '/docs/drag',
    'drag-transforms': '/docs/drag',
    'fancy-like-button': '/docs/gestures',
    'grid-exit': '/docs/animate-presence',
    'hover-and-tap': '/docs/gestures',
    'html-content': '/docs/animate-presence',
    keyframes: '/docs/inertia',
    'layout-group': '/docs/layout-animations',
    'layout-scroll': '/docs/layout-animations',
    'layout-velocity': '/docs/layout-animations',
    'mobile-drawer': '/docs/drag',
    'motion-config': '/docs/motion-config',
    'motion-path': '/docs/svg-animation',
    'multi-state-badge': '/docs/animate-presence',
    'notifications-stack': '/docs/animate-presence',
    'path-morphing': '/docs/transition-mixer',
    'presence-crossfade': '/docs/animate-presence',
    reordering: '/docs/reorder',
    rotate: '/docs',
    'scroll-progress': '/docs/use-scroll',
    'shared-layout-animation': '/docs/layout-animations',
    'svg-css-variables': '/docs/svg-animation',
    'tab-select': '/docs/layout-animations',
    'tap-options': '/docs/gestures',
    'toggle-switch': '/docs/layout-animations',
    'use-time-synced': '/docs/use-time',
    'vanilla-drag': '/docs/drag',
    'variants-basic': '/docs/variants',
    'variants-dynamic': '/docs/variants',
    'variants-propagation': '/docs/variants',
    'variants-while-hover': '/docs/variants',
    'velocity-interrupts': '/docs/gestures',
    'while-focus': '/docs/gestures',
    'while-in-view': '/docs/gestures'
}

/**
 * Friendlier standalone labels for doc routes whose sidebar title assumes the
 * surrounding section heading (e.g. "Overview" under "Motion values").
 */
const DOC_TITLE_OVERRIDES: Record<string, string> = {
    '/docs': 'Svelte Motion getting started',
    '/docs/gestures': 'Gestures',
    '/docs/motion-values': 'Motion values',
    '/docs/shadcn-button': 'Animated Button (shadcn)',
    '/docs/shadcn-tabs': 'Animated Tabs (shadcn)'
}

const DOC_TITLES_BY_HREF: Map<string, string> = new Map(
    docsSections.flatMap((section) =>
        section.items.map((item) => [item.href, DOC_TITLE_OVERRIDES[item.href] ?? item.title])
    )
)

/**
 * Resolve the canonical `/docs/...` page for an example slug. Checks explicit
 * overrides first, then falls back to an exact `/docs/<slug>` match verified
 * against the docs sidebar nav.
 *
 * @param slug - Example directory slug (e.g. `animate-presence` or `grid-exit`).
 * @returns The matching doc route and topic title, or `null` if unknown.
 */
export const getExampleDocLink = (slug: string): ExampleDocLink | null => {
    const href = EXAMPLE_DOC_OVERRIDES[slug] ?? `/docs/${slug}`
    const title = DOC_TITLES_BY_HREF.get(href)
    if (!title) return null
    return { href, title }
}

/**
 * List every example page in canonical order — the sitemap manifest's
 * alphabetical `/examples/<slug>` routes joined with {@link EXAMPLES}
 * metadata. This is the single ordering shared by the examples index
 * grid and the per-page prev/next pager, so `№` numbering always agrees.
 *
 * @returns Ordered example listings.
 * @example
 * ```ts
 * const examples = listExamples()
 * examples[0].route // '/examples/ai-glow-border'
 * ```
 */
export const listExamples = (): ExampleListing[] =>
    Object.keys(sitemapManifest)
        .filter((route) => route.startsWith('/examples/') && route !== '/examples')
        .sort()
        .map((route) => {
            const slug = route.replace('/examples/', '')
            const entry = EXAMPLES[slug]
            const title = entry?.title || formatTitle(slug)
            return {
                route,
                slug,
                title,
                description:
                    entry?.description || `Interactive ${title.toLowerCase()} animation example`
            }
        })
