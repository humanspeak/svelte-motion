<script lang="ts">
    import { browser } from '$app/env'
    import { afterNavigate } from '$app/navigation'
    import { page } from '$app/state'
    import '@fontsource-variable/inter/index.css'
    import '@fontsource-variable/jetbrains-mono/index.css'
    import { DocsLayoutV2, PagerV2, type PagerItem } from '@humanspeak/docs-kit'
    import posthog from 'posthog-js'
    import favicon from '#lib/assets/logo.svg'
    import { docsConfig } from '#lib/docs-config.js'
    import { docsSections, headerNav, motionLoveAndRespect } from '#lib/docsNav.js'
    import sitemapManifest from '#lib/sitemap-manifest.json'
    import rootPkg from '../../../../package.json'

    const PKG_VERSION = rootPkg.version

    const { children, data } = $props()

    // Ordered walk of the sidebar nav = the pager's collection. `№` numbering
    // and prev/next order both come straight from `docsSections` order.
    const pagerItems: PagerItem[] = docsSections.flatMap((section) =>
        section.items.map((item) => ({
            href: item.href,
            label: `${item.title}.`
        }))
    )

    // FAQPage JSON-LD — emitted only on the /docs root so the four canonical
    // disambiguation Qs ride the highest-authority doc URL.
    const motionFaqs: { q: string; a: string }[] = [
        {
            q: 'Is @humanspeak/svelte-motion the same as the legacy svelte-motion package on npm?',
            a: 'No. The legacy svelte-motion package on npm is a separate, unmaintained project. @humanspeak/svelte-motion is an actively maintained library built for Svelte 5 with runes, and is API-compatible with the React framer-motion API.'
        },
        {
            q: 'Does Svelte Motion work in Svelte 4?',
            a: 'No. Svelte Motion requires Svelte 5 because it relies on runes ($state, $derived, $effect) and Svelte 5’s component model. For Svelte 4 projects, the svelte/transition and svelte/animate built-ins are the closest in-tree options.'
        },
        {
            q: 'How does Svelte Motion compare to GSAP, Motion One, and svelte/transition?',
            a: 'Svelte Motion is the only Svelte 5 library that matches Framer Motion’s declarative API: motion.<tag> components, AnimatePresence exit animations, gestures (hover, tap, drag, focus, in-view), variants, FLIP layout and shared layout, spring physics, and scroll-linked motion values. GSAP and Motion One (motion.dev) are imperative and framework-agnostic — powerful, but you build the declarative layer yourself. svelte/transition is built-in and great for simple enter/exit, but has no gestures, no layout animation, and no shared layout.'
        },
        {
            q: 'Is the API really compatible with React Framer Motion?',
            a: 'Yes for component code. Prop names and semantics match Framer Motion: initial, animate, exit, transition, variants, whileHover, whileTap, whileFocus, whileInView, drag (with dragConstraints / dragElastic / dragMomentum), layout, layoutId, and AnimatePresence with mode="sync" | "wait" | "popLayout". Hooks (useAnimate, useScroll, useSpring, useTransform, useMotionValue, useInView, useCycle, useReducedMotion, etc.) keep their names and behaviour, adapted for Svelte 5 runes.'
        }
    ]

    afterNavigate(({ shallow, type }) => {
        if (shallow && type === 'goto') return

        if (browser) {
            posthog.capture('doc_page_viewed', {
                pathname: page.url.pathname,
                slug: page.url.pathname.replace(/^\/docs\/?/, '') || 'index',
                title: (page.data?.title as string | undefined) ?? undefined
            })
        }
    })
</script>

<DocsLayoutV2
    config={docsConfig}
    {favicon}
    sections={docsSections}
    otherProjects={data.otherProjects}
    loveAndRespect={motionLoveAndRespect}
    version={PKG_VERSION}
    nav={headerNav}
    siteUrl={docsConfig.url}
    faqs={motionFaqs}
    faqRoute="/docs"
    sitemapManifest={sitemapManifest as Record<string, string>}
>
    {@render children()}
    {#snippet pager()}
        <PagerV2 items={pagerItems} counterLabel="doc" ariaLabel="Docs pagination" />
    {/snippet}
</DocsLayoutV2>
