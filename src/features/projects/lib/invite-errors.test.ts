import { describe, expect, it } from 'vitest';

import { ApiError } from '@/lib/api-error';
import { inviteErrorKey } from './invite-errors';

const apiError = (code: string, message: string) =>
    new ApiError({ code, message, status: 400 });

describe('invite error copy', () => {
    it('turns a duplicate pending invite into the actionable Arabic-safe key', () => {
        expect(
            inviteErrorKey(apiError('CONFLICT', 'A pending invite already exists for this email'))
        ).toBe('members.errors.pendingExists');
    });

    it('separates "already a member" from "pending invite" under the same code', () => {
        expect(
            inviteErrorKey(apiError('CONFLICT', 'User is already a member of this project'))
        ).toBe('members.errors.alreadyMember');
    });

    it('maps a self invite and a plan limit', () => {
        expect(inviteErrorKey(apiError('BAD_REQUEST', 'You cannot invite yourself'))).toBe(
            'members.errors.selfInvite'
        );
        expect(
            inviteErrorKey(apiError('PLAN_LIMIT_REACHED', 'You have reached the 1 project members'))
        ).toBe('members.errors.limitReached');
    });

    it('keeps the generic wording for anything it does not recognise', () => {
        expect(inviteErrorKey(apiError('INTERNAL_ERROR', 'boom'))).toBe('collab.inviteFailed');
        expect(inviteErrorKey(new Error('network down'))).toBe('collab.inviteFailed');
    });
});
