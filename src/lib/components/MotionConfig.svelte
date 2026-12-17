<script lang="ts">
    import type { Snippet } from 'svelte'
    import { resolveTransition } from 'motion-dom'
    import type { MotionConfigProps, MotionTransition } from '$lib/types'
    import { createMotionConfig, getMotionConfig } from '$lib/components/motionConfig.context'

    /**
     * Provide default Motion configuration to descendants.
     *
     * Wraps content and supplies defaults such as `transition`,
     * `reducedMotion` and `skipAnimations` that are merged with per-element
     * props. Descendants can retrieve config via context.
     *
     * @prop transition Default `AnimationOptions` merged with element props.
     * @prop reducedMotion Reduced-motion policy: `'user' | 'always' | 'never'`.
     *   Defaults to `'never'`.
     * @prop skipAnimations When `true`, descendant animations jump to their
     *   final value instead of tweening. Defaults to `false`.
     * @prop transformPagePoint Maps pointer and measurement coordinates into
     *   the coordinate space used by descendant motion elements.
     * @prop nonce CSP `nonce` for the `<style>` and `<script>` elements Motion
     *   injects.
     * @prop isValidProp Decides whether a prop is forwarded to the DOM element
     *   of descendant motion components.
     * @prop children Slotted content receiving this configuration.
     */
    // eslint-disable-next-line svelte/no-unused-props -- object presence distinguishes omission from explicit undefined
    let props: MotionConfigProps & { children?: Snippet } = $props()

    // Read the ancestor config BEFORE `createMotionConfig` shadows the context
    // key for this subtree. Upstream merges the parent context into its own
    // (`config = { ...parentConfig, ...config }`, framer-motion
    // components/MotionConfig/index.tsx:35), so a nested config that sets only
    // `transition` still inherits the outer `reducedMotion`/`skipAnimations`.
    // Without this, a nested <MotionConfig> silently re-enables animations
    // inside a skipAnimations subtree.
    const parentConfig = getMotionConfig()

    /**
     * Whether this provider was handed `key`, even as `undefined`. Upstream
     * merges with `config = { ...parentConfig, ...config }` (framer-motion
     * components/MotionConfig/index.tsx:35), so an omitted prop inherits and
     * an explicit `undefined` overrides the parent's value.
     *
     * @param key The config prop to look for.
     * @returns `true` when the prop was passed.
     */
    const isOwn = (key: keyof MotionConfigProps): boolean =>
        Object.prototype.hasOwnProperty.call(props, key)

    /**
     * This provider's value for `key` when it was passed, the parent's otherwise.
     *
     * @param key The config prop to resolve.
     * @returns The value descendants should read.
     */
    const resolve = <K extends keyof MotionConfigProps>(key: K): MotionConfigProps[K] =>
        isOwn(key) ? props[key] : parentConfig?.[key]

    // Use property getters so descendants always read the parent's current
    // prop values — including remounted children inside `{#key}` blocks, which
    // would otherwise see a stale snapshot if we cached the value in $state.
    // Inheritance is resolved inside the getters, so it is re-resolved on every
    // read rather than frozen at init.
    const motionConfig: MotionConfigProps = {
        get transition() {
            // Upstream: `config.transition = resolveTransition(config.transition,
            // parentConfig.transition)` (framer-motion
            // components/MotionConfig/index.tsx:37-40). `resolveTransition`
            // shallow-merges ONLY when the child sets `inherit: true`; otherwise
            // the child's object replaces the parent's wholesale. A config with
            // no own transition keeps the parent's, already resolved.
            return isOwn('transition')
                ? (resolveTransition(props.transition, parentConfig?.transition) as
                      MotionTransition | undefined)
                : parentConfig?.transition
        },
        get reducedMotion() {
            return resolve('reducedMotion')
        },
        get skipAnimations() {
            return resolve('skipAnimations')
        },
        get transformPagePoint() {
            return resolve('transformPagePoint')
        },
        get nonce() {
            return resolve('nonce')
        },
        get isValidProp() {
            return resolve('isValidProp')
        }
    }
    createMotionConfig(motionConfig)
</script>

{@render props.children?.()}
