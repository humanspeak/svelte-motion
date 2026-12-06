<!--
@component
Root-`<svg>` parity pins (upstream framer-motion behavior):

- A bound `x` on `<motion.svg>` animates as a CSS TRANSFORM (`translateX`),
  not the `x` geometry attribute, as on an HTML element.
- A bound `attrX` on `<motion.svg>` drives the `x` ATTRIBUTE: Motion 15 writes
  `attr*` keys as attributes on every SVG tag, `<svg>` included
  (`effects/svg/index.ts` @ v15.0.0). In 14.x it was a no-op on the root tag
  (issue #456); the `frozen-svg` test id predates that.
-->
<script lang="ts">
    import { motion, motionValue } from '$lib'

    const nestedX = motionValue(0)
    const frozenAttrX = motionValue(20)

    const bumpX = () => nestedX.set(nestedX.get() + 40)
    const bumpAttrX = () => frozenAttrX.set(frozenAttrX.get() + 40)
</script>

<main style="padding: 24px; font-family: monospace;">
    <h1>Nested &lt;motion.svg&gt; — root-tag parity pins</h1>

    <svg viewBox="0 0 400 120" width="400" height="120" style="border: 1px solid #ccc;">
        <!-- x MotionValue: animates via transform (upstream semantics) -->
        <motion.svg
            data-testid="transform-svg"
            style={{ x: nestedX }}
            y="10"
            width="80"
            height="40"
            viewBox="0 0 80 40"
        >
            <rect width="80" height="40" fill="#0d63f8" rx="6" />
        </motion.svg>

        <!-- attrX MotionValue: the x attribute, on the root svg tag too (#456) -->
        <motion.svg
            data-testid="frozen-svg"
            attrX={frozenAttrX}
            x="20"
            y="70"
            width="80"
            height="40"
            viewBox="0 0 80 40"
        >
            <rect width="80" height="40" fill="#ff0088" rx="6" />
        </motion.svg>
    </svg>

    <div style="margin-top: 12px; display: flex; gap: 8px;">
        <button data-testid="bump-x" onclick={bumpX}>bump x (transform)</button>
        <button data-testid="bump-attr-x" onclick={bumpAttrX}>bump attrX (no-op on root svg)</button
        >
    </div>
</main>
