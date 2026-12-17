import AnimatePresence from '$lib/components/AnimatePresence.svelte'
import LayoutGroup from '$lib/components/LayoutGroup.svelte'
import LazyMotion from '$lib/components/LazyMotion.svelte'
import MotionConfig from '$lib/components/MotionConfig.svelte'
import PresenceChild from '$lib/components/PresenceChild.svelte'

export type {
    ReorderAxis,
    ReorderBoardProps,
    ReorderElementTag,
    ReorderGroupProps,
    ReorderItemProps
} from '$lib/components/Reorder/types'
export type { FeatureBundle, LazyFeatureBundle } from '$lib/features'
export { domAnimation } from '$lib/features/domAnimation'
export { domDrag } from '$lib/features/domDrag'
export { domLayout } from '$lib/features/domLayout'
export { domMax } from '$lib/features/domMax'
export { domMin } from '$lib/features/domMin'
export { pinchFeatures } from '$lib/features/pinchFeatures'
export { m } from '$lib/m'
export { motion } from '$lib/motion'
export { Reorder } from '$lib/reorder'

// Re-export core animation functions plus the vanilla (component-free)
// layer — element effects, gestures (`drag()` is re-typed below), the
// frameloop scheduler, `processFrame` (Motion 14.6) for driving the frameloop
// from a loop other than `requestAnimationFrame`, `pinch()` (Motion 14.11's
// multitouch pinch and rotate gesture), generators, global config — straight
// from motion.
export {
    MotionGlobalConfig,
    cancelFrame,
    delay,
    frame,
    frameData,
    hover,
    inView,
    isMotionValue,
    pinch,
    press,
    processFrame,
    resize,
    scroll,
    scrollInfo,
    spring,
    stagger,
    transform
} from 'motion'

export type {
    DragConstraintsContext,
    DragConstraintsFunction,
    DragOptions,
    DragPointConstraint
} from 'motion-dom'

// Motion 14.10: press() count/hold/repeat options and handlers.
export type {
    OnPressStartEvent,
    PointerEventOptions,
    PressHandlers,
    PressOptions
} from 'motion-dom'

// Motion 14.11: pinch() options, handlers and gesture info.
export type {
    OnPinchEvent,
    OnPinchStartEvent,
    PinchHandlers,
    PinchInfo,
    PinchLimits,
    PinchOptions,
    PinchProps,
    PinchRotateOptions
} from 'motion-dom'

// `animate` and the element effects re-typed to accept both raw and
// Svelte-augmented motion values (runtime passthrough to motion's
// implementations — no behavior change, only widened types).
export { animate } from '$lib/utils/animateValue'
export { attrEffect, propEffect, styleEffect, svgEffect } from '$lib/utils/effects'
export type { EffectValues } from '$lib/utils/effects'
export { drag } from '$lib/utils/vanillaDrag'
export type { SvelteDragOptions } from '$lib/utils/vanillaDrag'
// Motion 14.7: animate() returns a mutable Timeline. Type-only upstream too.
export type {
    AnimationSequence,
    NestedSequence,
    ObjectTarget,
    Segment,
    SequenceInfo,
    SequenceOptions,
    Timeline,
    TimelineCallback,
    TimelineItem,
    TimelineOptions
} from 'motion'

// Upstream public, framework-agnostic API (plan 014): the scoped animate
// factory useAnimate is built on, the WAAPI-only `motion/mini` animate, the
// inertia/keyframes generators (siblings of `spring`) and resolveElements.
// Identical bindings to motion's; JSDoc lives at the definitions.
export { createScopedAnimate } from '$lib/utils/animateValue'
export { animateMini, inertia, keyframes, resolveElements } from '$lib/utils/motionReexports'
// Types in the signatures of the re-exports above, plus SpringOptions for `spring`.
export type {
    AnimationOptions,
    AnimationPlaybackControlsWithThen,
    DOMKeyframesDefinition,
    ElementOrSelector,
    GeneratorFactory,
    InertiaOptions,
    KeyframeGenerator,
    KeyframeOptions,
    SelectorCache,
    SpringOptions,
    ValueAnimationOptions
} from 'motion'

// Motion 13.2 effect registry: build effects for non-DOM subjects with
// `createEffect` and register them via `animate.addEffect`. `createEffect`
// and the effect types come from `$lib/utils/effects` — re-typed so the
// effects they produce accept this library's augmented motion values, the
// same widening the element effects above get.
export { createEffect } from '$lib/utils/effects'
export type { AnimateEffect, Effect } from '$lib/utils/effects'
export { MotionValueState } from 'motion'
export type {
    AddEffectValue,
    EffectKeyframes,
    EffectOptions,
    EffectRead,
    EffectTest,
    EffectTransition
} from 'motion-dom'

// Svelte-augmented vanilla value factories (reactive .current, store
// .subscribe, manual lifecycle) and the rune/readable → MotionValue
// bridge. Their `use*` hook counterparts add component auto-cleanup.
export { toMotionValue } from '$lib/utils/toMotionValue.svelte'
export type { MotionValueSource } from '$lib/utils/toMotionValue.svelte'
export { mapValue, motionValue, springValue, transformValue } from '$lib/utils/vanillaValues.svelte'
export type { SpringValueOptions } from '$lib/utils/vanillaValues.svelte'

// Re-export easing functions
export {
    anticipate,
    backIn,
    backInOut,
    backOut,
    circIn,
    circInOut,
    circOut,
    cubicBezier,
    easeIn,
    easeInOut,
    easeOut,
    mirrorEasing,
    reverseEasing,
    steps
} from 'motion'

// Re-export utility functions
export { clamp, distance, distance2D, interpolate, mix, pipe, progress, wrap } from 'motion'

// Motion 14.5 scopes: collect the animations, scroll/inView listeners,
// gestures, resize observers and delays started inside a scope so they can be
// stopped or cancelled together. `useScopeMotion` binds a scope to an element's
// lifecycle as a Svelte attachment.
export { useScopeMotion } from '$lib/utils/scopeMotion.svelte'
export type { MotionScopeAttachment, UseScopeMotionOptions } from '$lib/utils/scopeMotion.svelte'
export { scopeMotion, toMediaQuery } from 'motion'
export type { MediaConditions, MotionScope, ScopeOptions, ScopeSetup, ScopeState } from 'motion-dom'
// Gesture callback argument types, as Motion exports them.
export type { EventInfo, TapInfo, ViewportEventHandler } from 'motion-dom'

// Curved motion paths for `transition.path` (upstream Motion 13 `arc()`),
// wrapped with a numeric-endpoint guard — see `$lib/utils/arc`.
export { arc } from '$lib/utils/arc'
export type {
    ArcOptions,
    MotionPath as MotionPathDefinition, // `MotionPath` is already our motion.path component
    PathInterpolator,
    PathState,
    Point2D
} from 'motion-dom'

// Re-export all Motion types so consumers can import types from this package
export type {
    AnimationControls,
    AnimationControlsDefinition,
    AnimationControlsSubscriber,
    AnimationControlsTarget,
    DragAxis,
    DragConstraints,
    DragControls,
    DragInfo,
    DragTransition,
    IsValidProp,
    MotionAnimate,
    MotionConfigProps,
    MotionInitial,
    MotionOnDirectionLock,
    MotionOnDragTransitionEnd,
    MotionOnInViewEnd,
    MotionOnInViewStart,
    MotionOnProjectionUpdate,
    MotionOnUpdate,
    MotionOnViewportEnter,
    MotionOnViewportLeave,
    MotionTransformPoint,
    MotionTransition,
    MotionWhileDrag,
    MotionWhileFocus,
    MotionWhileHover,
    MotionWhileInView,
    MotionWhilePinch,
    MotionWhileTap,
    ProjectionUpdatePayload,
    ReducedMotionConfig,
    Variants
} from '$lib/types'
export { useAnimate } from '$lib/utils/animate.svelte'
export type { AnimationScope } from '$lib/utils/animate.svelte'
export { animateLayout } from '$lib/utils/animateLayout'
export type { AnimateLayoutBuilder, LayoutUpdate } from '$lib/utils/animateLayout'
export { animateView } from '$lib/utils/animateView'
export type {
    AnimateViewBuilder,
    ViewTransitionOptions,
    ViewTransitionTarget,
    ViewTransitionTargetDefinition
} from '$lib/utils/animateView'
export {
    animationControls,
    isAnimationControls,
    useAnimation,
    useAnimationControls
} from '$lib/utils/animationControls.svelte'
export { useAnimationFrame } from '$lib/utils/animationFrame'
export type { AugmentedMotionValue } from '$lib/utils/augmentMotionValue.svelte'
export { useCycle } from '$lib/utils/cycle.svelte'
export type { Cycle, CycleState } from '$lib/utils/cycle.svelte'
export { createDragControls } from '$lib/utils/dragControls'
export { useFollowValue } from '$lib/utils/followValue.svelte'
export type { FollowMotionValue, UseFollowValueOptions } from '$lib/utils/followValue.svelte'
export { useInView } from '$lib/utils/inView.svelte'
export type { InViewState, UseInViewOptions } from '$lib/utils/inView.svelte'
export { useMotionTemplate } from '$lib/utils/motionTemplate.svelte'
export type { MotionTemplateInput } from '$lib/utils/motionTemplate.svelte'
export { useMotionValue } from '$lib/utils/motionValue.svelte'
export type { MotionValue, RawMotionValue } from '$lib/utils/motionValue.svelte'
export type { MotionValueChild } from '$lib/utils/motionValueChild'
export { useMotionValueEvent } from '$lib/utils/motionValueEvent'
export {
    optimizedAppearDataAttribute,
    startOptimizedAppearAnimation
} from '$lib/utils/optimizedAppear'
export { useReducedMotion } from '$lib/utils/reducedMotion.svelte'
export type { ReducedMotionState } from '$lib/utils/reducedMotion.svelte'
export { useReducedMotionConfig } from '$lib/utils/reducedMotionConfig.svelte'
export { useScroll } from '$lib/utils/scroll.svelte'
export type { UseScrollOptions, UseScrollReturn } from '$lib/utils/scroll.svelte'
export { useSpring } from '$lib/utils/spring.svelte'
export type { SpringMotionValue, UseSpringOptions } from '$lib/utils/spring.svelte'
export type { TransformTemplate } from '$lib/utils/style'
export { useIsPresent, usePresence, usePresenceData } from '$lib/utils/usePresence.svelte'
export type { UsePresenceState } from '$lib/utils/usePresence.svelte'
export { useVelocity } from '$lib/utils/velocity.svelte'
export type { VelocitySource } from '$lib/utils/velocity.svelte'
export { useWillChange } from '$lib/utils/willChange.svelte'
export type { WillChangeMotionValue } from '$lib/utils/willChange.svelte'
/**
 * @deprecated Use `styleString` instead for reactive styles with automatic unit handling.
 */
export { stringifyStyleObject } from '$lib/utils/styleObject'
export { styleString } from '$lib/utils/styleObject.svelte'
export { useTime } from '$lib/utils/time.svelte'
export { useTransform } from '$lib/utils/transform.svelte'
export type {
    MultiTransformer,
    SingleTransformer,
    TransformOptions,
    TransformOutputMap,
    TransformSource
} from '$lib/utils/transform.svelte'
export { AnimatePresence, LayoutGroup, LazyMotion, MotionConfig, PresenceChild }

// Named component exports — tree-shakeable alternative to the `motion` object
export { default as MotionA } from '$lib/html/A.svelte'
export { default as MotionAbbr } from '$lib/html/Abbr.svelte'
export { default as MotionAddress } from '$lib/html/Address.svelte'
export { default as MotionAnimateElement } from '$lib/html/Animate.svelte'
export { default as MotionAnimatemotion } from '$lib/html/Animatemotion.svelte'
export { default as MotionAnimatetransform } from '$lib/html/Animatetransform.svelte'
export { default as MotionArea } from '$lib/html/Area.svelte'
export { default as MotionArticle } from '$lib/html/Article.svelte'
export { default as MotionAside } from '$lib/html/Aside.svelte'
export { default as MotionAudio } from '$lib/html/Audio.svelte'
export { default as MotionB } from '$lib/html/B.svelte'
export { default as MotionBase } from '$lib/html/Base.svelte'
export { default as MotionBdi } from '$lib/html/Bdi.svelte'
export { default as MotionBdo } from '$lib/html/Bdo.svelte'
export { default as MotionBlockquote } from '$lib/html/Blockquote.svelte'
export { default as MotionBr } from '$lib/html/Br.svelte'
export { default as MotionButton } from '$lib/html/Button.svelte'
export { default as MotionCanvas } from '$lib/html/Canvas.svelte'
export { default as MotionCaption } from '$lib/html/Caption.svelte'
export { default as MotionCircle } from '$lib/html/Circle.svelte'
export { default as MotionCite } from '$lib/html/Cite.svelte'
export { default as MotionClippath } from '$lib/html/Clippath.svelte'
export { default as MotionCode } from '$lib/html/Code.svelte'
export { default as MotionCol } from '$lib/html/Col.svelte'
export { default as MotionColgroup } from '$lib/html/Colgroup.svelte'
export { default as MotionCursor } from '$lib/html/Cursor.svelte'
export { default as MotionData } from '$lib/html/Data.svelte'
export { default as MotionDatalist } from '$lib/html/Datalist.svelte'
export { default as MotionDd } from '$lib/html/Dd.svelte'
export { default as MotionDefs } from '$lib/html/Defs.svelte'
export { default as MotionDel } from '$lib/html/Del.svelte'
export { default as MotionDesc } from '$lib/html/Desc.svelte'
export { default as MotionDetails } from '$lib/html/Details.svelte'
export { default as MotionDfn } from '$lib/html/Dfn.svelte'
export { default as MotionDialog } from '$lib/html/Dialog.svelte'
export { default as MotionDiv } from '$lib/html/Div.svelte'
export { default as MotionDl } from '$lib/html/Dl.svelte'
export { default as MotionDt } from '$lib/html/Dt.svelte'
export { default as MotionEllipse } from '$lib/html/Ellipse.svelte'
export { default as MotionEm } from '$lib/html/Em.svelte'
export { default as MotionEmbed } from '$lib/html/Embed.svelte'
export { default as MotionFeblend } from '$lib/html/Feblend.svelte'
export { default as MotionFecolormatrix } from '$lib/html/Fecolormatrix.svelte'
export { default as MotionFecomponenttransfer } from '$lib/html/Fecomponenttransfer.svelte'
export { default as MotionFecomposite } from '$lib/html/Fecomposite.svelte'
export { default as MotionFeconvolvematrix } from '$lib/html/Feconvolvematrix.svelte'
export { default as MotionFediffuselighting } from '$lib/html/Fediffuselighting.svelte'
export { default as MotionFedisplacementmap } from '$lib/html/Fedisplacementmap.svelte'
export { default as MotionFedistantlight } from '$lib/html/Fedistantlight.svelte'
export { default as MotionFeflood } from '$lib/html/Feflood.svelte'
export { default as MotionFefunca } from '$lib/html/Fefunca.svelte'
export { default as MotionFefuncb } from '$lib/html/Fefuncb.svelte'
export { default as MotionFefuncg } from '$lib/html/Fefuncg.svelte'
export { default as MotionFefuncr } from '$lib/html/Fefuncr.svelte'
export { default as MotionFegaussianblur } from '$lib/html/Fegaussianblur.svelte'
export { default as MotionFeimage } from '$lib/html/Feimage.svelte'
export { default as MotionFemerge } from '$lib/html/Femerge.svelte'
export { default as MotionFemergenode } from '$lib/html/Femergenode.svelte'
export { default as MotionFemorphology } from '$lib/html/Femorphology.svelte'
export { default as MotionFeoffset } from '$lib/html/Feoffset.svelte'
export { default as MotionFepointlight } from '$lib/html/Fepointlight.svelte'
export { default as MotionFespecularlighting } from '$lib/html/Fespecularlighting.svelte'
export { default as MotionFespotlight } from '$lib/html/Fespotlight.svelte'
export { default as MotionFetile } from '$lib/html/Fetile.svelte'
export { default as MotionFeturbulence } from '$lib/html/Feturbulence.svelte'
export { default as MotionFieldset } from '$lib/html/Fieldset.svelte'
export { default as MotionFigcaption } from '$lib/html/Figcaption.svelte'
export { default as MotionFigure } from '$lib/html/Figure.svelte'
export { default as MotionFilter } from '$lib/html/Filter.svelte'
export { default as MotionFooter } from '$lib/html/Footer.svelte'
export { default as MotionForeignobject } from '$lib/html/Foreignobject.svelte'
export { default as MotionForm } from '$lib/html/Form.svelte'
export { default as MotionG } from '$lib/html/G.svelte'
export { default as MotionH1 } from '$lib/html/H1.svelte'
export { default as MotionH2 } from '$lib/html/H2.svelte'
export { default as MotionH3 } from '$lib/html/H3.svelte'
export { default as MotionH4 } from '$lib/html/H4.svelte'
export { default as MotionH5 } from '$lib/html/H5.svelte'
export { default as MotionH6 } from '$lib/html/H6.svelte'
export { default as MotionHeader } from '$lib/html/Header.svelte'
export { default as MotionHgroup } from '$lib/html/Hgroup.svelte'
export { default as MotionHr } from '$lib/html/Hr.svelte'
export { default as MotionMap } from '$lib/html/HtmlMap.svelte'
export { default as MotionMath } from '$lib/html/HtmlMath.svelte'
export { default as MotionObject } from '$lib/html/HtmlObject.svelte'
export { default as MotionSymbol } from '$lib/html/HtmlSymbol.svelte'
export { default as MotionI } from '$lib/html/I.svelte'
export { default as MotionIframe } from '$lib/html/Iframe.svelte'
export { default as MotionImage } from '$lib/html/Image.svelte'
export { default as MotionImg } from '$lib/html/Img.svelte'
export { default as MotionInput } from '$lib/html/Input.svelte'
export { default as MotionIns } from '$lib/html/Ins.svelte'
export { default as MotionKbd } from '$lib/html/Kbd.svelte'
export { default as MotionLabel } from '$lib/html/Label.svelte'
export { default as MotionLegend } from '$lib/html/Legend.svelte'
export { default as MotionLi } from '$lib/html/Li.svelte'
export { default as MotionLine } from '$lib/html/Line.svelte'
export { default as MotionLineargradient } from '$lib/html/Lineargradient.svelte'
export { default as MotionMain } from '$lib/html/Main.svelte'
export { default as MotionMark } from '$lib/html/Mark.svelte'
export { default as MotionMarker } from '$lib/html/Marker.svelte'
export { default as MotionMask } from '$lib/html/Mask.svelte'
export { default as MotionMenu } from '$lib/html/Menu.svelte'
export { default as MotionMetadata } from '$lib/html/Metadata.svelte'
export { default as MotionMeter } from '$lib/html/Meter.svelte'
export { default as MotionMpath } from '$lib/html/Mpath.svelte'
export { default as MotionNav } from '$lib/html/Nav.svelte'
export { default as MotionNoscript } from '$lib/html/Noscript.svelte'
export { default as MotionOl } from '$lib/html/Ol.svelte'
export { default as MotionOptgroup } from '$lib/html/Optgroup.svelte'
export { default as MotionOption } from '$lib/html/Option.svelte'
export { default as MotionOutput } from '$lib/html/Output.svelte'
export { default as MotionP } from '$lib/html/P.svelte'
export { default as MotionPath } from '$lib/html/Path.svelte'
export { default as MotionPattern } from '$lib/html/Pattern.svelte'
export { default as MotionPicture } from '$lib/html/Picture.svelte'
export { default as MotionPolygon } from '$lib/html/Polygon.svelte'
export { default as MotionPolyline } from '$lib/html/Polyline.svelte'
export { default as MotionPre } from '$lib/html/Pre.svelte'
export { default as MotionProgress } from '$lib/html/Progress.svelte'
export { default as MotionQ } from '$lib/html/Q.svelte'
export { default as MotionRadialgradient } from '$lib/html/Radialgradient.svelte'
export { default as MotionRect } from '$lib/html/Rect.svelte'
export { default as MotionRp } from '$lib/html/Rp.svelte'
export { default as MotionRt } from '$lib/html/Rt.svelte'
export { default as MotionRuby } from '$lib/html/Ruby.svelte'
export { default as MotionS } from '$lib/html/S.svelte'
export { default as MotionSamp } from '$lib/html/Samp.svelte'
export { default as MotionScript } from '$lib/html/Script.svelte'
export { default as MotionSearch } from '$lib/html/Search.svelte'
export { default as MotionSection } from '$lib/html/Section.svelte'
export { default as MotionSelect } from '$lib/html/Select.svelte'
export { default as MotionSelectedcontent } from '$lib/html/Selectedcontent.svelte'
export { default as MotionSet } from '$lib/html/SetElement.svelte'
export { default as MotionSlot } from '$lib/html/Slot.svelte'
export { default as MotionSmall } from '$lib/html/Small.svelte'
export { default as MotionSource } from '$lib/html/Source.svelte'
export { default as MotionSpan } from '$lib/html/Span.svelte'
export { default as MotionStop } from '$lib/html/Stop.svelte'
export { default as MotionStrong } from '$lib/html/Strong.svelte'
export { default as MotionStyle } from '$lib/html/Style.svelte'
export { default as MotionSub } from '$lib/html/Sub.svelte'
export { default as MotionSummary } from '$lib/html/Summary.svelte'
export { default as MotionSup } from '$lib/html/Sup.svelte'
export { default as MotionSvg } from '$lib/html/Svg.svelte'
export { default as MotionSwitch } from '$lib/html/Switch.svelte'
export { default as MotionTable } from '$lib/html/Table.svelte'
export { default as MotionTbody } from '$lib/html/Tbody.svelte'
export { default as MotionTd } from '$lib/html/Td.svelte'
export { default as MotionTemplate } from '$lib/html/Template.svelte'
export { default as MotionText } from '$lib/html/Text.svelte'
export { default as MotionTextarea } from '$lib/html/Textarea.svelte'
export { default as MotionTextpath } from '$lib/html/Textpath.svelte'
export { default as MotionTfoot } from '$lib/html/Tfoot.svelte'
export { default as MotionTh } from '$lib/html/Th.svelte'
export { default as MotionThead } from '$lib/html/Thead.svelte'
export { default as MotionTime } from '$lib/html/Time.svelte'
export { default as MotionTitle } from '$lib/html/Title.svelte'
export { default as MotionTr } from '$lib/html/Tr.svelte'
export { default as MotionTrack } from '$lib/html/Track.svelte'
export { default as MotionTref } from '$lib/html/Tref.svelte'
export { default as MotionTspan } from '$lib/html/Tspan.svelte'
export { default as MotionU } from '$lib/html/U.svelte'
export { default as MotionUl } from '$lib/html/Ul.svelte'
export { default as MotionUse } from '$lib/html/Use.svelte'
export { default as MotionVar } from '$lib/html/Var.svelte'
export { default as MotionVideo } from '$lib/html/Video.svelte'
export { default as MotionView } from '$lib/html/View.svelte'
export { default as MotionWbr } from '$lib/html/Wbr.svelte'
