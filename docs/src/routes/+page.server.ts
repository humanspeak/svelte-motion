import { dev } from '$app/env'
import { createPackageStatsLoad } from '@humanspeak/docs-kit/server'
import * as library from '@humanspeak/svelte-motion'
import rootPkg from '../../../package.json'
import type { PageServerLoad } from './$types'

/**
 * Homepage surfaces live package stats fetched from the npm registry at
 * request time. The fetch + cache pattern lives in
 * `@humanspeak/docs-kit/server` so every Humanspeak docs site can wire
 * it in two lines.
 *
 * Dev fallback uses representative sizes so the design previews
 * correctly without a network round-trip; production never substitutes
 * fake values — missing data renders as `—`.
 *
 * IMPORTANT: do not set `export const prerender = true` here.
 * Prerendering would freeze the stats at build time and reintroduce the
 * staleness problem this loader exists to solve.
 */
export const prerender = false

const loadPackageStats = createPackageStatsLoad({
    pkg: rootPkg,
    dev,
    devFallback: { tarballBytes: 96_000, unpackedBytes: 410_000 }
})

// Inspect the public API on the server so counting hooks does not pull the
// entire library into the browser bundle.
const tagCount = Object.keys(library.motion).length
const hookCount = Object.entries(library).filter(
    ([name, value]) => /^use[A-Z]/.test(name) && typeof value === 'function'
).length

/**
 * Pair registry metadata with counts from the installed Motion release.
 * @param event SvelteKit request with cache header support.
 * @returns Homepage metrics for server rendering and hydration.
 */
export const load: PageServerLoad = async (event) => ({
    ...(await loadPackageStats(event)),
    tagCount,
    hookCount
})
