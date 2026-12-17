/** The nonce the page's Content Security Policy allows when `?csp` is set. */
const POLICY_NONCE = 'abc123'

/**
 * Reads the test knobs from the URL.
 *
 * - `?csp` turns on a `style-src-elem` Content Security Policy that only
 *   allows `<style>` elements carrying the policy nonce.
 * - `?nonce=<value>` hands `MotionConfig` that nonce instead of the policy's,
 *   to show the injected `<style>` being blocked.
 */
export const load = ({ url }) => ({
    csp: url.searchParams.has('csp'),
    policyNonce: POLICY_NONCE,
    nonce: url.searchParams.get('nonce') ?? POLICY_NONCE
})
