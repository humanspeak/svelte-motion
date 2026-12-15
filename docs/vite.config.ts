import { docsKitRehypePlugins } from '@humanspeak/docs-kit/mdsvex'
import { docsKitVitePlugins } from '@humanspeak/docs-kit/vite'
import { svelteMotionOptimize } from '@humanspeak/svelte-motion/vite'
import { scopedProps } from '@humanspeak/svelte-scoped-props'
import adapter from '@sveltejs/adapter-cloudflare'
import { sveltekit } from '@sveltejs/kit/vite'
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { mdsvex } from 'mdsvex'
// import path from 'node:path'
// import { fileURLToPath } from 'node:url'
import { createHighlighter } from 'shiki'
import type { PreprocessorGroup } from 'svelte/compiler'
import devtoolsJson from 'vite-plugin-devtools-json'
import { defineConfig } from 'vitest/config'

import { competitors, ours } from './src/lib/compare-data'
import { docsConfig } from './src/lib/docs-config'

// const __filename = fileURLToPath(import.meta.url)

const compareSocialFeatures = [
    'Feature Comparison',
    'Pros & Cons',
    'Migration Guide',
    'Honest Verdict'
]

// IndexNow verification key. The matching `static/<key>.txt` file is served
// verbatim at `https://motion.svelte.page/<key>.txt` so IndexNow can confirm
// we own the host before accepting URL-change submissions. Unique per domain —
// do not reuse the svelte-markdown key here.
const indexNowKey = 'f56cc8a9-a818-41b2-b47c-52f658061fbc'

// Create highlighter instance
const highlighter = await createHighlighter({
    themes: ['github-light', 'one-dark-pro'],
    langs: ['javascript', 'typescript', 'svelte', 'html', 'css', 'json', 'bash', 'shell']
})

const scopedPropsPreprocess = scopedProps({
    runtimeModule: '@humanspeak/svelte-scoped-props/runtime'
})

const scopedPropsSvelteOnly: PreprocessorGroup = {
    name: 'svelte-scoped-props-motion-docs',
    markup(options) {
        if (!options.filename?.endsWith('.svelte')) return undefined

        return scopedPropsPreprocess.markup?.(options)
    }
}

export default defineConfig({
    plugins: [
        ...docsKitVitePlugins({
            config: docsConfig,
            comparisons: { ours, competitors },
            sitemap: {
                extraPages: competitors.map((competitor) => ({
                    route: `/compare/${competitor.slug}`,
                    source: 'src/lib/compare-data.ts'
                }))
            },
            exampleMirrors: {
                sourceBaseUrl: 'https://github.com/humanspeak/svelte-motion/blob/main/docs'
            },
            llms: {
                prepend: 'llms-positioning.md'
            },
            socialCards: {
                defaultDescription:
                    'Spring physics, gestures, layout animations, exit animations, and scroll effects with a familiar declarative API.',
                extraPages: [
                    {
                        ogSlug: 'blog-migrating-from-svelte-motion',
                        ogTitle: 'Migrating from svelte-motion',
                        ogTagline: 'A practical Svelte 5 migration to @humanspeak/svelte-motion.',
                        ogFeatures: ['Svelte 5', 'Migration Guide', 'Motion API', 'SSR-safe']
                    },
                    {
                        ogSlug: 'compare',
                        ogTitle: `${docsConfig.name} vs Alternatives`,
                        ogTagline: 'Honest, side-by-side comparisons.',
                        ogFeatures: compareSocialFeatures
                    },
                    ...competitors.map((competitor) => ({
                        ogSlug: `compare-${competitor.slug}`,
                        ogTitle: `vs ${competitor.name}`,
                        ogTagline: competitor.tagline,
                        ogFeatures: compareSocialFeatures
                    }))
                ]
            },
            indexNow: {
                key: indexNowKey,
                productionMode: 'indexnow'
            }
        }),
        svelteMotionOptimize(),
        tailwindcss(),
        sveltekit({
            // Consult https://svelte.dev/docs/kit/integrations
            // for more information about preprocessors
            preprocess: [
                scopedPropsSvelteOnly,
                vitePreprocess(),
                mdsvex({
                    rehypePlugins: [...docsKitRehypePlugins],
                    highlight: {
                        highlighter: async (code, lang, meta = '') => {
                            lang ??= 'text'
                            const lightHtml = highlighter.codeToHtml(code, {
                                lang,
                                theme: 'github-light'
                            })
                            const darkHtml = highlighter.codeToHtml(code, {
                                lang,
                                theme: 'one-dark-pro'
                            })

                            const titleMatch = meta?.match(/title="([^"]+)"/)
                            const title = titleMatch ? ` data-title="${titleMatch[1]}"` : ''
                            const codeBase64 = Buffer.from(code).toString('base64')

                            const combinedHtml = `
                        <div class="shiki-container" data-lang="${lang}" data-code="${codeBase64}"${title}>
                            <div class="shiki-light">${lightHtml}</div>
                            <div class="shiki-dark">${darkHtml}</div>
                        </div>
                    `

                            return `{@html ${JSON.stringify(combinedHtml)}}`
                        }
                    }
                })
            ],
            extensions: ['.svelte', '.svx'],
            // adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapter-auto for a list.
            // If your environment is not supported, or you settled on a specific environment, switch out the adapter.
            // See https://svelte.dev/docs/kit/adapters for more information about adapters.
            adapter: adapter(),
            paths: {
                relative: false
            },
            csp: {
                mode: 'hash',
                directives: {
                    'default-src': ['self'],
                    'script-src': [
                        'self',
                        'https://*.ahrefs.com',
                        'https://*.posthog.com',
                        'https://q.svelte.page',
                        'unsafe-inline'
                    ],
                    'style-src': ['self', 'unsafe-inline'],
                    'img-src': ['self', 'data:', 'https:'],
                    'font-src': ['self', 'data:'],
                    'worker-src': ['self', 'blob:'],
                    'connect-src': [
                        'self',
                        'https://analytics.ahrefs.com',
                        'https://*.posthog.com',
                        'https://q.svelte.page',
                        'ws://localhost:*',
                        'ws://127.0.0.1:*'
                    ],
                    'frame-ancestors': ['none'],
                    'form-action': ['self'],
                    'base-uri': ['self'],
                    'upgrade-insecure-requests': true
                }
            }
        }),
        devtoolsJson()
    ],
    // docs-kit and the workspace package ship .svelte/source entrypoints that
    // should be compiled by vite-plugin-svelte. If Vite pre-bundles docs-kit
    // the scoped <style> blocks get stripped and every dk-* class falls back to
    // unstyled `display: block` — the header collapses, the footer collapses,
    // etc. If Vite pre-bundles @humanspeak/svelte-motion, pnpm can resolve the
    // nested docs-kit dependency instead of this workspace package in dev.
    //
    // The transitive satori deps must also stay out of optimizeDeps because
    // rolldown (Vite 8's bundler) can't process the native @resvg bindings.
    optimizeDeps: {
        exclude: [
            '@humanspeak/docs-kit',
            '@humanspeak/svelte-motion',
            '@humanspeak/svelte-satori-fix',
            '@resvg/resvg-js',
            'satori',
            'satori-html'
        ]
    },
    ssr: {
        noExternal: ['flubber']
    },
    server: { port: 8320 },
    // With pnpm workspace linking, no manual alias is required
    test: {
        expect: { requireAssertions: true },
        environment: 'node',
        include: ['src/**/*.{test,spec}.{js,ts}']
    }
})
