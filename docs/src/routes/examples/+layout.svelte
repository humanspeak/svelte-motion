<script lang="ts">
    import { enhanceCodeBlocks, ExampleLayoutV2 } from '@humanspeak/docs-kit'
    import { MotionConfig } from '@humanspeak/svelte-motion'
    import favicon from '#lib/assets/logo.svg'
    import ExampleDocLink from '#lib/components/general/ExampleDocLink.svelte'
    import ExamplePager from '#lib/components/general/ExamplePager.svelte'
    import { docsConfig } from '#lib/docs-config.js'
    import { headerNav } from '#lib/docsNav.js'
    import rootPkg from '../../../../package.json'
    import '@fontsource-variable/inter/index.css'
    import '@fontsource-variable/jetbrains-mono/index.css'

    const { children } = $props()
    const PKG_VERSION = rootPkg.version
</script>

<!--
    Brutalist examples shell. `ExampleLayoutV2` is the docs-kit-provided
    `.brut-wrap` surface that supplies the `--brut-bg` / `--brut-rule` /
    `--brut-accent` CSS tokens every `ExampleV2` sheet needs to render its
    hairline-bordered chrome. Without this wrapper the panel chrome
    disappears and demos float on the raw page background.

    `enhanceCodeBlocks` decorates inline `<code>` chips with the brutalist
    "filled with thin rule" treatment so references like
    `<code>whileHover</code>` inside notes columns visually pop.

    `MotionConfig` provides the same 0.6s default transition the previous
    layout shipped — preserved so existing per-example transition
    overrides keep behaving the same way.
-->
<ExampleLayoutV2 config={docsConfig} {favicon} version={PKG_VERSION} nav={headerNav}>
    <div class="flex flex-1 flex-col" use:enhanceCodeBlocks>
        <MotionConfig transition={{ duration: 0.6 }}>
            {@render children?.()}
        </MotionConfig>
        <!-- Renders only on example detail routes; no-op on the index. -->
        <div class="ex-footer-stack mt-auto pt-8">
            <ExampleDocLink />
            <ExamplePager />
        </div>
    </div>
</ExampleLayoutV2>

<style>
    .ex-footer-stack :global(.dk-pager-push) {
        margin-top: 0;
        padding-top: 0;
    }
</style>
