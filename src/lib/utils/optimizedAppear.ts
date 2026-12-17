import { mergeInlineStyles, parseStyleString } from '$lib/utils/style'
import { resolveRestingValues } from '$lib/utils/variants'
import { startWaapiAnimation, type AnimationOptions } from 'motion'
import {
    mapEasingToNativeEasing,
    optimizedAppearDataAttribute,
    optimizedAppearDataId,
    resolveTransition,
    transformProps
} from 'motion-dom'

type OptimizedValueName = 'opacity' | 'transform' | (string & {})

type OptimizedAppearEntry = {
    name: OptimizedValueName
    keyframes: [string | number, string | number]
    options: KeyframeAnimationOptions
}

type AppearStoreEntry = {
    animation: Animation
    startTime: number | null
}

type SvelteMotionAppearStore = {
    animations: Map<string, AppearStoreEntry>
    complete: Map<string, boolean>
    started: Array<{ id: string; name: string }>
    readyAnimation?: Animation
    startFrameTime?: number
}

declare global {
    interface Window {
        __SvelteMotionAppear?: SvelteMotionAppearStore
    }
}

const appearStoreId = (elementId: string, valueName: string): string => {
    const key = transformProps.has(valueName) ? 'transform' : valueName
    return `${elementId}: ${key}`
}

const getAppearStore = (): SvelteMotionAppearStore | undefined => {
    if (typeof window === 'undefined') return undefined
    window.__SvelteMotionAppear ??= {
        animations: new Map(),
        complete: new Map(),
        started: []
    }
    return window.__SvelteMotionAppear
}

/**
 * Animations suspended rather than cancelled by
 * `MotionCancelOptimisedAnimation(..., true)`, resumed on the next render once
 * the layout measurement is done (upstream `suspendedAnimations`,
 * optimized-appear/start.ts:32-43 @ v14.14.0).
 */
const suspendedAnimations = new Set<AppearStoreEntry>()

const resumeSuspendedAnimations = (): void => {
    for (const data of suspendedAnimations) {
        data.animation.play()
        data.animation.startTime = data.startTime
    }
    suspendedAnimations.clear()
}

const installAppearGlobals = (): void => {
    if (typeof window === 'undefined') return
    const store = getAppearStore()
    if (!store) return

    // Replace the minimal inline-bootstrap functions with the runtime versions.
    // The bootstrap only knows the composite `transform` name; the runtime also
    // receives decomposed MotionValue names such as `x`, `y`, and `scale`.
    window.MotionHasOptimisedAnimation = (elementId?: string, valueName?: string) => {
        if (!elementId) return false
        if (!valueName) return store.complete.has(elementId)
        return store.animations.has(appearStoreId(elementId, valueName))
    }

    window.MotionHandoffMarkAsComplete = (elementId: string) => {
        if (store.complete.has(elementId)) {
            store.complete.set(elementId, true)
        }
    }

    window.MotionHandoffIsComplete = (elementId: string) => {
        return store.complete.get(elementId) === true
    }

    // Upstream's `MotionCancelOptimisedAnimation` (optimized-appear/start.ts:
    // 120-163 @ v14.14.0). A layout measurement passes `canResume`: `false`
    // for a `layout` node, whose leftover WAAPI transform would override the
    // projection's inline one, so it goes now; `true` for an ancestor that is
    // only measured, so it pauses and resumes on the next render.
    window.MotionCancelOptimisedAnimation = (elementId, valueName, frame, canResume) => {
        if (!elementId || !valueName) return
        const animationId = appearStoreId(elementId, valueName)
        const data = store.animations.get(animationId)
        if (!data) return

        // Match Motion's handoff ordering: leave the compositor animation in
        // place until the runtime animation has resolved and rendered its first
        // frame. Cancelling synchronously can expose the SSR initial style for a
        // frame between the two animation owners.
        if (frame && canResume === undefined) {
            frame.postRender(() => {
                frame.postRender(() => data.animation.cancel())
            })
        } else {
            data.animation.cancel()
        }
        if (frame && canResume) {
            suspendedAnimations.add(data)
            frame.render(resumeSuspendedAnimations)
            return
        }
        store.animations.delete(animationId)
        if (!store.animations.size) {
            window.MotionCancelOptimisedAnimation = undefined
        }
    }

    window.MotionHandoffAnimation = (elementId, valueName, frame) => {
        const data = store.animations.get(appearStoreId(elementId, valueName))
        if (!data) return null

        const cancelAnimation = () => {
            window.MotionCancelOptimisedAnimation?.(elementId, valueName, frame)
        }
        data.animation.onfinish = cancelAnimation

        // A null start time identifies the paint-ready sentinel. Once the first
        // runtime pass has been marked complete, any later animation is an
        // interruption (exit, gesture, changed animate target), not a handoff.
        if (data.startTime === null || window.MotionHandoffIsComplete?.(elementId)) {
            cancelAnimation()
            return null
        }

        return data.startTime
    }
}

/**
 * Install the browser bridge used by MotionValue animations to adopt an
 * optimized SSR appear animation.
 *
 * @returns Nothing.
 */
export const prepareOptimizedAppearHandoff = (): void => {
    installAppearGlobals()
}

/**
 * Mark an element's first runtime animation pass as handed off.
 *
 * Later animations should interrupt the adopted enter from its current frame
 * instead of sharing the SSR animation's original start time.
 *
 * @param elementId Optimized appear id.
 * @returns Nothing.
 */
export const completeOptimizedAppearHandoff = (elementId: string | undefined): void => {
    if (!elementId || typeof window === 'undefined') return
    window.MotionHandoffMarkAsComplete?.(elementId)
}

const readStyleProp = (style: string, prop: string): string | undefined => {
    return parseStyleString(style)[prop]
}

const toNativeOptions = (transition: AnimationOptions | undefined): KeyframeAnimationOptions => {
    const duration = typeof transition?.duration === 'number' ? transition.duration : 0.3
    const delay = typeof transition?.delay === 'number' ? transition.delay : 0
    const durationMs = duration * 1000
    const options: KeyframeAnimationOptions = {
        duration: durationMs,
        delay: delay * 1000,
        fill: 'both'
    }

    const easing = mapEasingToNativeEasing(transition?.ease, durationMs)
    if (Array.isArray(easing)) {
        options.easing = easing[0] ?? 'linear'
    } else if (easing) {
        options.easing = easing
    }

    return options
}

/**
 * Non-composite values the appear bootstrap may animate by name. Mirrors
 * upstream motion-dom's `acceleratedValues` allowlist: WAAPI-safe properties
 * that need no Motion-side normalization. `opacity` and the composite
 * `transform` are handled by their dedicated paths in
 * {@link createOptimizedAppearData}. `backgroundColor` and other colours
 * stay on the main thread, matching upstream: WAAPI mixes colours in sRGB, but
 * Motion's JS animations (and the sampler that estimates a WAAPI value on
 * interrupt) mix them in linear colour space, so interrupting one would
 * visibly jump (motion-dom `acceleratedValues`, f9e080f21).
 */
const APPEAR_VALUES = new Set(['filter', 'clipPath'])

/**
 * Resolve the transition for a single value, mirroring upstream motion-dom's
 * `getValueTransition`: a per-key transition replaces the top-level options
 * (merging them only when it opts in via `inherit: true`), falling back to
 * `default` and then the top-level transition.
 */
const getValueTransition = (
    transition: AnimationOptions | undefined,
    key: string
): AnimationOptions | undefined => {
    const record = transition as Record<string, unknown> | undefined
    const valueTransition = (record?.[key] ?? record?.default ?? transition) as
        (AnimationOptions & { inherit?: boolean }) | undefined
    if (valueTransition !== transition && valueTransition?.inherit && transition) {
        const merged: AnimationOptions & { inherit?: boolean } = {
            ...transition,
            ...valueTransition
        }
        delete merged.inherit
        return merged
    }
    return valueTransition
}

const extractKeyframeScalar = (value: unknown): string | number | undefined => {
    if (Array.isArray(value)) {
        for (const element of value) {
            if (typeof element === 'string' || typeof element === 'number') return element
        }
        return undefined
    }
    return typeof value === 'string' || typeof value === 'number' ? value : undefined
}

/**
 * Build serialisable optimized-appear animation entries from an initial and
 * animate pair.
 *
 * Emits one entry per WAAPI-safe property that has a defined value in both
 * the initial and animate keyframe maps. The `transform` composite is built
 * from the resolved inline-style string (so decomposed channels like
 * `x`/`y`/`scale` merge into a single WAAPI entry); `opacity` and the
 * {@link APPEAR_VALUES} allowlist (`filter`, `clipPath`) are emitted by
 * name. Anything else — colors, dimensions, Motion pseudo-properties like
 * `originX` — stays on the main-thread runtime, mirroring upstream
 * motion-dom's `acceleratedValues`.
 *
 * The mount transition follows upstream's rule (#1725): `initial`'s
 * `transition.out` when set (`out: true` reuses `initial`'s own transition),
 * otherwise `animate`'s own `transition` (merged with the `transition` prop
 * only on `inherit: true`), otherwise the `transition` prop. That is the
 * transition the runtime's mount animation, and so the hydration handoff,
 * uses; any mismatch makes the element jump on hydration. Each entry then
 * resolves its own per-key transition (`mount[name] ?? mount.default ?? mount`).
 *
 * @param initial Initial keyframes reflected into SSR markup.
 * @param animate Target keyframes for the enter animation.
 * @param transition The `transition` prop (Motion transition options).
 * @param initialTransition The `initial` definition's transition to read `out`
 *     from. `undefined` (omitted) means `initial.transition`. When `initial` is
 *     a list of labels, pass the first label's transition, or `null` when the
 *     first label has none: upstream reads `out` only from `definition[0]`, so
 *     `null` must not fall back to the merged `initial.transition`.
 * @returns Appear entries for the WAAPI-supported properties in `initial`/`animate`.
 *
 * @example
 * ```ts
 * const entries = createOptimizedAppearData(
 *     { opacity: 0, scale: 0.8 },
 *     { opacity: 1, scale: 1 },
 *     { duration: 0.6, ease: [0.16, 1, 0.3, 1] }
 * )
 * ```
 *
 * @example
 * ```ts
 * // initial's out times the appear animation: 2.4 s, not the prop's 0.6 s.
 * const entries = createOptimizedAppearData(
 *     { opacity: 0, transition: { out: { duration: 2.4 } } },
 *     { opacity: 1 },
 *     { duration: 0.6 }
 * )
 * ```
 */
export const createOptimizedAppearData = (
    initial: Record<string, unknown> | null | undefined,
    animate: Record<string, unknown> | null | undefined,
    transition?: AnimationOptions,
    initialTransition?: AnimationOptions | null
): OptimizedAppearEntry[] => {
    if (!initial || !animate) return []

    // Upstream (#1725, 1a451de16): the generator builds the appear animation
    // from initial's transition.out when it's set, otherwise from animate's
    // transition, the rule the runtime's mount animation (and so the handoff)
    // follows (motion-dom animation-state.ts `initialOut`,
    // visual-element-target.ts `animationTypeState?.out[key] || transition`).
    const fromInitial = (
        initialTransition === undefined
            ? (initial as { transition?: AnimationOptions }).transition
            : (initialTransition ?? undefined)
    ) as (AnimationOptions & { out?: unknown }) | undefined
    const out = fromInitial?.out === true ? fromInitial : fromInitial?.out
    const animateTransition = (animate as { transition?: AnimationOptions }).transition
    const mountTransition = (out ||
        (animateTransition ? resolveTransition(animateTransition, transition) : transition)) as
        AnimationOptions | undefined

    const target = resolveRestingValues(animate as never) as Record<string, unknown> | undefined
    if (!target) return []
    const entries: OptimizedAppearEntry[] = []

    if (initial.opacity != null && target.opacity != null) {
        const initialOpacity: unknown = Array.isArray(initial.opacity)
            ? initial.opacity[0]
            : initial.opacity
        entries.push({
            name: 'opacity',
            keyframes: [
                // Motion 15 renders initial opacity 0 as 0.001 (`makeLatestValues`),
                // and the bootstrap's `[k0, k0]` ready animation holds k0 until
                // handoff, so start from the same value or it pins 0 over the
                // server's 0.001 (upstream fixture
                // `interrupt-delay-before-accelerated.html` uses `[0.001, 1]`).
                initialOpacity === 0 ? 0.001 : initialOpacity,
                Array.isArray(target.opacity) ? target.opacity[0] : target.opacity
            ] as [string | number, string | number],
            options: toNativeOptions(getValueTransition(mountTransition, 'opacity'))
        })
    }

    const initialTransform = readStyleProp(mergeInlineStyles('', initial, null), 'transform')
    const targetTransform = readStyleProp(mergeInlineStyles('', target, null), 'transform')
    if (initialTransform && targetTransform && initialTransform !== targetTransform) {
        entries.push({
            name: 'transform',
            keyframes: [initialTransform, targetTransform],
            options: toNativeOptions(getValueTransition(mountTransition, 'transform'))
        })
    }

    for (const key of Object.keys(initial)) {
        if (!APPEAR_VALUES.has(key)) continue
        const from = extractKeyframeScalar(initial[key])
        const to = extractKeyframeScalar(target[key])
        if (from === undefined || to === undefined || from === to) continue
        entries.push({
            name: key,
            keyframes: [from, to],
            options: toNativeOptions(getValueTransition(mountTransition, key))
        })
    }

    return entries
}

/**
 * Create the inline SSR bootstrap that starts appear animations before Svelte
 * hydrates the component tree.
 *
 * The animations wait for one shared ready animation's `ready` promise. When
 * that resolves after Motion has mounted (`window.MotionIsMounted`, as can
 * happen in Firefox), they are skipped: Motion already animates the element.
 *
 * @param appearId Stable optimized-appear id attached to the motion element.
 * @param entries WAAPI animation entries to start.
 * @param nonce CSP nonce for the script tag, from `MotionConfig`. An empty
 *     string or `undefined` emits no `nonce` attribute.
 * @returns A script tag string, or an empty string when no entries exist.
 *
 * @example
 * ```ts
 * const script = createOptimizedAppearScript(
 *     'appear-1',
 *     [{ name: 'opacity', keyframes: [0, 1], options: { duration: 300, fill: 'both' } }],
 *     'abc123'
 * )
 * ```
 */
export const createOptimizedAppearScript = (
    appearId: string | undefined,
    entries: OptimizedAppearEntry[],
    nonce?: string
): string => {
    if (!appearId || entries.length === 0) return ''
    const nonceAttribute = nonce ? ` nonce="${escapeAttribute(nonce)}"` : ''
    const payload = JSON.stringify({ id: appearId, entries }).replace(/</g, '\\u003c')
    return `<script${nonceAttribute}>(()=>{const p=${payload},w=window;if(w.MotionIsMounted)return;const q=String(p.id).replace(/["\\\\]/g,"\\\\$&");const e=document.querySelector('[${optimizedAppearDataAttribute}="'+q+'"]');if(!e||!e.animate)return;const s=w.__SvelteMotionAppear||(w.__SvelteMotionAppear={animations:new Map,complete:new Map,started:[]});const k=(id,n)=>id+": "+(n==="transform"?"transform":n);w.MotionHasOptimisedAnimation=w.MotionHasOptimisedAnimation||((id,n)=>id?n?s.animations.has(k(id,n)):s.complete.has(id):false);w.MotionHandoffMarkAsComplete=w.MotionHandoffMarkAsComplete||((id)=>{if(s.complete.has(id))s.complete.set(id,true)});w.MotionHandoffIsComplete=w.MotionHandoffIsComplete||((id)=>s.complete.get(id)===true);w.MotionCancelOptimisedAnimation=w.MotionCancelOptimisedAnimation||((id,n)=>{const key=k(id,n),d=s.animations.get(key);if(!d)return;d.animation.cancel();s.animations.delete(key);if(!s.animations.size)w.MotionCancelOptimisedAnimation=undefined});s.complete.set(p.id,false);for(const a of p.entries){const key=k(p.id,a.name);if(!s.readyAnimation){s.readyAnimation=e.animate({[a.name]:[a.keyframes[0],a.keyframes[0]]},{duration:1e4,easing:"linear",fill:"both"});s.animations.set(key,{animation:s.readyAnimation,startTime:null})}const start=()=>{s.readyAnimation.cancel();if(w.MotionIsMounted)return;let t=s.startFrameTime;if(t===undefined){t=performance.now();s.startFrameTime=t}const anim=e.animate({[a.name]:a.keyframes},a.options);anim.startTime=t;s.animations.set(key,{animation:anim,startTime:t});s.started.push({id:p.id,name:a.name})};const r=s.readyAnimation;r.ready?r.ready.then(start).catch(()=>{}):start()}})();</script>`
}

/**
 * Escape a string for use inside a double-quoted HTML attribute.
 *
 * @param value The raw attribute value.
 * @returns The value with `&`, `"`, `<` and `>` replaced by entities.
 */
const escapeAttribute = (value: string): string =>
    value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * Start an optimized appear animation imperatively.
 *
 * Mirrors Framer Motion's `startOptimizedAppearAnimation`: if Motion has
 * already mounted, this intentionally does nothing.
 *
 * @param element Element carrying `data-framer-appear-id`.
 * @param name CSS property to animate.
 * @param keyframes WAAPI keyframes for the property.
 * @param options Motion animation options.
 * @param onReady Optional callback receiving the started animation.
 * @returns Nothing.
 *
 * @example
 * ```ts
 * const element = document.querySelector('[data-framer-appear-id]')
 * if (element instanceof HTMLElement) {
 *     startOptimizedAppearAnimation(element, 'opacity', [0, 1], { duration: 0.3 })
 * }
 * ```
 */
export const startOptimizedAppearAnimation = (
    element: HTMLElement,
    name: OptimizedValueName,
    keyframes: string[] | number[],
    options: AnimationOptions,
    onReady?: (animation: Animation) => void
): void => {
    if (typeof window === 'undefined' || window.MotionIsMounted) return
    const id = element.dataset[optimizedAppearDataId]
    if (!id) return

    installAppearGlobals()
    const store = getAppearStore()
    if (!store) return

    const storeId = appearStoreId(id, name)
    if (!store.readyAnimation) {
        store.readyAnimation = startWaapiAnimation(element, name, [keyframes[0], keyframes[0]], {
            duration: 10000,
            ease: 'linear'
        } as never)
        store.animations.set(storeId, { animation: store.readyAnimation, startTime: null })
    }

    const startAnimation = () => {
        store.readyAnimation?.cancel()
        // The ready gate can resolve after Motion has mounted (Firefox does).
        // An appear animation started then is never handed off: it finishes
        // with `fill: both` and overrides every later inline transform, so
        // layout animations snap. Motion already owns the element: skip it.
        if (window.MotionIsMounted) return
        store.startFrameTime ??= performance.now()
        const animation = startWaapiAnimation(element, name, keyframes, options as never)
        animation.startTime = store.startFrameTime
        store.animations.set(storeId, { animation, startTime: store.startFrameTime })
        store.started.push({ id, name })
        onReady?.(animation)
    }

    store.complete.set(id, false)
    const readyAnimation = store.readyAnimation
    // Feature detection, not a completion check: `ready` is a Promise, so a bare
    // truthiness test is always true once the property exists.
    if (readyAnimation.ready !== undefined) {
        readyAnimation.ready.then(startAnimation).catch(() => {})
    } else {
        startAnimation()
    }
}

/**
 * Commit and cancel optimized appear animations for an element.
 *
 * @param elementId Optimized appear id.
 * @returns `true` when at least one optimized animation was handed off.
 *
 * @example
 * ```ts
 * const wasHandedOff = handoffOptimizedAppearAnimation('appear-1')
 * if (wasHandedOff) {
 *     console.log('Animation handed off to runtime')
 * }
 * ```
 */
export const handoffOptimizedAppearAnimation = (elementId: string | undefined): boolean => {
    if (!elementId || typeof window === 'undefined') return false
    const store = getAppearStore()
    if (!store) return false

    let handedOff = false
    for (const [key, data] of [...store.animations]) {
        if (!key.startsWith(`${elementId}: `)) continue
        data.animation.commitStyles?.()
        data.animation.cancel()
        store.animations.delete(key)
        handedOff = true
    }

    if (store.complete.has(elementId)) {
        store.complete.set(elementId, true)
    }

    return handedOff
}

/**
 * Let active optimized appear animations finish before handing their final
 * styles back to Svelte Motion.
 *
 * @param elementId Optimized appear id.
 * @returns Whether at least one optimized animation was adopted.
 *
 * @example
 * ```ts
 * const wasAdopted = await finishOptimizedAppearAnimation('appear-1')
 * if (wasAdopted) {
 *     console.log('Animation finished and adopted')
 * }
 * ```
 */
export const finishOptimizedAppearAnimation = async (
    elementId: string | undefined
): Promise<boolean> => {
    if (!elementId || typeof window === 'undefined') return false
    const store = getAppearStore()
    if (!store) return false

    let entries = [...store.animations].filter(([key]) => key.startsWith(`${elementId}: `))
    if (!entries.length) return false

    // `flatMap` rather than `map`: the old form fed `undefined` into `Promise.all`
    // for every entry that had nothing to wait on.
    await Promise.all(
        entries.flatMap(([, data]) =>
            data.startTime === null && data.animation.ready !== undefined
                ? [data.animation.ready.catch(() => undefined)]
                : []
        )
    )

    entries = [...store.animations].filter(([key]) => key.startsWith(`${elementId}: `))
    await Promise.all(entries.map(([, data]) => data.animation.finished.catch(() => undefined)))

    for (const [key, data] of entries) {
        if (!store.animations.has(key)) continue
        data.animation.commitStyles?.()
        data.animation.cancel()
        store.animations.delete(key)
    }

    if (store.complete.has(elementId)) {
        store.complete.set(elementId, true)
    }

    return true
}

/**
 * Check whether an optimized appear animation is active for an element.
 *
 * @param elementId Optimized appear id.
 * @returns Whether any optimized appear animation is currently registered.
 *
 * @example
 * ```ts
 * if (hasOptimizedAppearAnimation('appear-1')) {
 *     console.log('Animation is active')
 * }
 * ```
 */
export const hasOptimizedAppearAnimation = (elementId: string | undefined): boolean => {
    if (!elementId || typeof window === 'undefined') return false
    return window.MotionHasOptimisedAnimation?.(elementId) ?? false
}

/**
 * Mark Motion as mounted so late optimized-appear starters no-op.
 *
 * @returns Nothing.
 *
 * @example
 * ```ts
 * markMotionMounted()
 * ```
 */
export const markMotionMounted = (): void => {
    if (typeof window !== 'undefined') {
        window.MotionIsMounted = true
    }
}

export { optimizedAppearDataAttribute }
