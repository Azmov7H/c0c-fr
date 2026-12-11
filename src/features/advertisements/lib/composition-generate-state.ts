/**
 * Why "Generate video" cannot be pressed, in one sentence a person can read.
 *
 * The button goes disabled for four different reasons and used to say none of them. A dead control
 * with no explanation is the same failure as a panel that reports the wrong state: the person is
 * left to guess whether the platform is broken, whether they did something wrong, or whether
 * something is happening. One line under the button answers it, and says what to do.
 */
export const generateBlockedReasonKey = (state: {
    canEdit: boolean;
    hasScript: boolean;
    generating: boolean;
    regeneratingImages: boolean;
}): string | null => {
    if (!state.canEdit) return 'composition.blockedNoPermission';
    if (!state.hasScript) return 'composition.blockedNoScript';
    if (state.generating) return 'composition.blockedGenerating';
    if (state.regeneratingImages) return 'composition.blockedRegeneratingImages';
    return null;
};
