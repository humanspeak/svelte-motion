<script lang="ts">
    import {
        CodeReferenceV2,
        ExampleV2,
        type ExampleSection,
        formatSheetLabel
    } from '@humanspeak/docs-kit'
    import Funnel from '@lucide/svelte/icons/funnel'
    import MousePointerClick from '@lucide/svelte/icons/mouse-pointer-click'
    import ShieldCheck from '@lucide/svelte/icons/shield-check'
    import Server from '@lucide/svelte/icons/server'
    import { demoCodeSample } from '#lib/demo-loaders.js'
    import { getBreadcrumbContext } from '#lib/components/contexts/Breadcrumb/Breadcrumb.context.js'
    import { getSeoContext } from '#lib/components/contexts/Seo/Seo.context.js'
    import MotionConfigIsValidProp from '#lib/examples/motion-config/demos/IsValidProp.svelte'
    import MotionConfigNonce from '#lib/examples/motion-config/demos/Nonce.svelte'

    const breadcrumbs = getBreadcrumbContext()
    const seo = getSeoContext()
    if (breadcrumbs) {
        breadcrumbs.breadcrumbs = [
            { title: 'Examples', href: '/examples' },
            { title: 'MotionConfig' }
        ]
    }
    if (seo) {
        seo.title = 'MotionConfig | Svelte Motion'
        seo.description =
            'Filter which props reach the DOM with <MotionConfig isValidProp>, and pass a Content Security Policy nonce to the styles Motion injects.'
        seo.ogTitle = 'MotionConfig'
        seo.h1 = { title: 'MotionConfig', mode: 'sr-only' }
        seo.ogTagline = 'Prop filtering and CSP nonces for a subtree'
        seo.ogFeatures = ['isValidProp', 'CSP nonce', 'popLayout', 'Nestable']
        seo.ogSlug = 'examples-motion-config'
    }

    const SOURCE_URL =
        'https://github.com/humanspeak/svelte-motion/blob/main/docs/src/lib/examples/'

    const sections: ExampleSection[] = [
        {
            figId: 'FIG-001',
            tag: 'PROPS',
            title: { prefix: 'filter ', accent: 'DOM props', end: '.' },
            description:
                '`<MotionConfig isValidProp>` is asked about every prop on the motion components below it. Return `false` to keep a prop, such as a styling library’s `variant`, off the rendered element.',
            snippet: isValidPropSection,
            codeSnippet: isValidPropCode,
            notes: isValidPropNotes,
            barCells: [{ k: 'pattern', v: 'prop forwarding' }],
            sourceUrl: `${SOURCE_URL}motion-config/demos/IsValidProp.svelte`
        },
        {
            figId: 'FIG-002',
            tag: 'CSP',
            title: { prefix: 'nonce the ', accent: 'injected style', end: '.' },
            description:
                '`<MotionConfig nonce>` is set on the `<style>` that `AnimatePresence mode="popLayout"` injects, so the pop still works under a strict Content Security Policy.',
            snippet: nonceSection,
            codeSnippet: nonceCode,
            notes: nonceNotes,
            barCells: [{ k: 'pattern', v: 'content security policy' }],
            sourceUrl: `${SOURCE_URL}motion-config/demos/Nonce.svelte`
        }
    ]
</script>

{#snippet isValidPropSection()}
    <MotionConfigIsValidProp />
{/snippet}
{#snippet isValidPropNotes()}
    <ul>
        <li>
            <Funnel />
            <span>
                The validator replaces the default rule, so it is asked about motion props too.
                Write it as an allowlist: a motion prop it accepts is rendered as an attribute.
            </span>
        </li>
        <li>
            <MousePointerClick />
            <span>
                Event listeners (keys starting with <code>on</code>) are never passed to the
                validator. The button keeps its <code>onclick</code> under every setting.
            </span>
        </li>
    </ul>
{/snippet}
{#snippet isValidPropCode()}
    <CodeReferenceV2
        samples={[
            demoCodeSample(
                'motion-config/demos/IsValidProp.svelte',
                'motion-config-is-valid-prop',
                'IsValidProp.svelte'
            )
        ]}
        columns={1}
    />
{/snippet}

{#snippet nonceSection()}
    <MotionConfigNonce />
{/snippet}
{#snippet nonceNotes()}
    <ul>
        <li>
            <ShieldCheck />
            <span>
                The nonce must match the one in your <code>Content-Security-Policy</code> header. Without
                it the browser discards the injected style and the exiting element stays in the layout
                until it is removed.
            </span>
        </li>
        <li>
            <Server />
            <span>
                The same nonce is added to the inline <code>&lt;script&gt;</code> a server-rendered motion
                element emits to start its enter animation before hydration.
            </span>
        </li>
    </ul>
{/snippet}
{#snippet nonceCode()}
    <CodeReferenceV2
        samples={[
            demoCodeSample(
                'motion-config/demos/Nonce.svelte',
                'motion-config-nonce',
                'Nonce.svelte'
            )
        ]}
        columns={1}
    />
{/snippet}

{#each sections as section, i (section.figId)}
    <ExampleV2
        figId={section.figId}
        tag={section.tag}
        title={section.title}
        description={section.description}
        mode={section.mode ?? 'live'}
        sheetLabel={formatSheetLabel(i, sections.length)}
        barCells={section.barCells}
        sourceUrl={section.sourceUrl}
        codeSnippet={section.codeSnippet}
        codeLabel="show code"
        notes={section.notes}
    >
        {@render section.snippet()}
    </ExampleV2>
{/each}
