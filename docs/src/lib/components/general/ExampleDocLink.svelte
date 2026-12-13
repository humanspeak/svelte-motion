<!--
  @component
  Brutalist-mono related-docs strip mounted on `/examples/<slug>` detail routes.
  Links each live demo back to its canonical `/docs/...` guide using descriptive
  anchor text. Renders nothing on `/examples` (the index route).
-->
<script lang="ts">
    import { page } from '$app/state'
    import { MotionA } from '@humanspeak/svelte-motion'
    import { getExampleDocLink } from '#lib/examplesIndex.js'

    const docLink = $derived.by(() => {
        const pathname = page.url.pathname.replace(/\/+$/, '')
        if (!pathname.startsWith('/examples/')) return null
        const slug = pathname.slice('/examples/'.length)
        if (!slug || slug.includes('/')) return null
        return getExampleDocLink(slug)
    })
</script>

{#if docLink}
    <nav class="ex-doc-strip" aria-label="Related documentation">
        <MotionA href={docLink.href} class="ex-doc-link" whileTap={{ scale: 0.995 }}>
            <span class="ex-doc-kicker">// related docs</span>
            <span class="ex-doc-label">Read the {docLink.title} docs ↗</span>
        </MotionA>
    </nav>
{/if}

<style>
    .ex-doc-strip {
        border-top: 1px solid var(--brut-rule-2);
        overflow: hidden;
    }

    .ex-doc-strip :global(.ex-doc-link) {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem 1rem;
        padding: 0.875rem 1.25rem;
        text-decoration: none;
        transition: background 0.15s ease;
    }

    .ex-doc-strip :global(.ex-doc-link:hover) {
        background: var(--brut-accent-soft);
    }

    .ex-doc-kicker {
        font-family: 'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace;
        font-size: 0.6875rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--brut-ink-3);
    }

    .ex-doc-label {
        font-family: 'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace;
        font-size: 0.875rem;
        font-weight: 700;
        color: var(--brut-accent);
    }

    .ex-doc-strip :global(.ex-doc-link:hover .ex-doc-label) {
        text-decoration: underline;
        text-underline-offset: 4px;
    }
</style>
