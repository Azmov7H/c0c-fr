import { ApiError } from '@/lib/api-error';

/**
 * Invite failures are the server's state talking, not a crash: the same email
 * already has a pending invite, the person is already a member, the plan is
 * full. The API answers those with an English message, which used to land in
 * an Arabic toast verbatim (Dec 5: "A pending invite already exists for this
 * email" on his own project). Map the ones we know to catalog copy; anything
 * else keeps the caller's generic failure wording.
 */
export type InviteErrorKey =
    | 'members.errors.pendingExists'
    | 'members.errors.alreadyMember'
    | 'members.errors.selfInvite'
    | 'members.errors.limitReached'
    | 'collab.inviteFailed';

export function inviteErrorKey(error: unknown): InviteErrorKey {
    if (!(error instanceof ApiError)) return 'collab.inviteFailed';

    switch (error.code) {
        case 'PLAN_LIMIT_REACHED':
            return 'members.errors.limitReached';
        case 'BAD_REQUEST':
            return 'members.errors.selfInvite';
        case 'CONFLICT':
            // One code covers both states; the message is the only signal the
            // server gives, and both answers are safe to show either way.
            return /pending invite/i.test(error.message)
                ? 'members.errors.pendingExists'
                : 'members.errors.alreadyMember';
        default:
            return 'collab.inviteFailed';
    }
}
