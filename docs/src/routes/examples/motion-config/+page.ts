import type { PageLoad } from './$types'

export const load: PageLoad = async () => {
    return {
        title: 'MotionConfig',
        description:
            'Filter which props reach the DOM with isValidProp, and pass a Content Security Policy nonce to the styles Motion injects.'
    }
}
