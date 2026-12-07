import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from '@/lib/toast';

import { toApiError } from '@/lib/api-error';
import { projectKeys } from '../lib/query-keys';
import {
    myInvitesService,
    peopleService,
    projectActivityService,
    projectInvitesService,
    projectMembersService,
} from '../services/collaboration.service';
import type {
    ProjectMembersResponse,
    ProjectMemberRole,
    ProjectActivityType,
} from '../types';

const invalidateCollaboration = (
    queryClient: ReturnType<typeof useQueryClient>,
    projectId: string
) => {
    void queryClient.invalidateQueries({ queryKey: projectKeys.members(projectId) });
    void queryClient.invalidateQueries({ queryKey: projectKeys.invites(projectId) });
    queryClient.invalidateQueries({ queryKey: projectKeys.activity(projectId) }).catch(() => {});
};

export function useProjectMembers(projectId: string) {
    return useQuery({
        queryKey: projectKeys.members(projectId),
        queryFn: () => projectMembersService.list(projectId),
        enabled: !!projectId,
    });
}

export function useUpdateMemberRole(projectId: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('workspace');

    return useMutation({
        mutationFn: ({ userId, role }: { userId: string; role: ProjectMemberRole }) =>
            projectMembersService.updateRole(projectId, userId, role),
        onMutate: async ({ userId, role }) => {
            await queryClient.cancelQueries({ queryKey: projectKeys.members(projectId) });
            const previous = queryClient.getQueryData<ProjectMembersResponse>(
                projectKeys.members(projectId)
            );
            queryClient.setQueryData<ProjectMembersResponse>(
                projectKeys.members(projectId),
                (current) =>
                    current
                        ? {
                              ...current,
                              members: current.members.map((member) =>
                                  member.userId === userId ? { ...member, role } : member
                              ),
                          }
                        : current
            );
            return { previous };
        },
        onSuccess: (_data, variables) => {
            toast.success(t('collab.roleChanged', { role: variables.role }));
        },
        onError: (error, _variables, context) => {
            if (context?.previous) {
                queryClient.setQueryData(projectKeys.members(projectId), context.previous);
            }
            toast.error(toApiError(error, t('collab.roleFailed')).message);
        },
        onSettled: () => invalidateCollaboration(queryClient, projectId),
    });
}

export function useRemoveMember(projectId: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('workspace');

    return useMutation({
        mutationFn: (userId: string) => projectMembersService.remove(projectId, userId),
        onSuccess: () => {
            toast.success(t('collab.memberRemoved'));
        },
        onError: (error) => {
            toast.error(toApiError(error, t('collab.memberRemoveFailed')).message);
        },
        onSettled: () => invalidateCollaboration(queryClient, projectId),
    });
}

export function useProjectInvites(projectId: string) {
    return useQuery({
        queryKey: projectKeys.invites(projectId),
        queryFn: () => projectInvitesService.list(projectId),
        enabled: !!projectId,
        // Pending invites expire without any server event; refresh so a stale row
        // cannot sit there claiming to be live.
        refetchInterval: 60_000,
    });
}

export function useCreateInvite(projectId: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('workspace');

    return useMutation({
        mutationFn: (data: { email?: string; userId?: string; role: ProjectMemberRole }) =>
            projectInvitesService.create(projectId, data),
        onSuccess: () => {
            toast.success(t('collab.inviteCreated'));
        },
        // The caller owns the failure copy: the members tab maps the server's
        // invite states to catalog strings (see lib/invite-errors).
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: projectKeys.invites(projectId) });
            void queryClient.invalidateQueries({ queryKey: projectKeys.activity(projectId) });
        },
    });
}

export function useRevokeInvite(projectId: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('workspace');

    return useMutation({
        mutationFn: (inviteId: string) => projectInvitesService.revoke(projectId, inviteId),
        onSuccess: () => {
            toast.success(t('collab.inviteRevoked'));
        },
        onError: (error) => {
            toast.error(toApiError(error, t('collab.inviteRevokeFailed')).message);
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: projectKeys.invites(projectId) });
            void queryClient.invalidateQueries({ queryKey: projectKeys.activity(projectId) });
        },
    });
}

export function useProjectActivity(
    projectId: string,
    filters: { type?: ProjectActivityType; page: number }
) {
    return useQuery({
        queryKey: projectKeys.activity(projectId, filters),
        queryFn: () =>
            projectActivityService.list(projectId, {
                type: filters.type,
                page: filters.page,
                limit: 20,
            }),
        enabled: !!projectId,
        placeholderData: (previous) => previous,
    });
}

/** Directory search, debounced by the caller's query state. */
export function usePeopleSearch(query: string) {
    const trimmed = query.trim();
    return useQuery({
        queryKey: projectKeys.people(trimmed),
        queryFn: () => peopleService.search(trimmed),
        enabled: trimmed.length >= 2,
        staleTime: 30_000,
    });
}

/** Requests addressed to the signed-in person. */
export function useMyInvites() {
    return useQuery({
        queryKey: projectKeys.myInvites(),
        queryFn: () => myInvitesService.list(),
        refetchInterval: 60_000,
    });
}

export function useAnswerInvite() {
    const queryClient = useQueryClient();
    // Its own binding name: the hooks above bind t to the workspace namespace,
    // and the i18n usage checker keys off the variable, so a second t here made
    // every workspace key in this file look unused and these look missing.
    const tp = useTranslations('projects');

    return useMutation({
        mutationFn: async ({ inviteId, answer }: { inviteId: string; answer: 'accept' | 'decline' }) => {
            if (answer === 'accept') {
                await myInvitesService.accept(inviteId);
                return;
            }
            await myInvitesService.decline(inviteId);
        },
        onSuccess: (_data, variables) => {
            toast.success(
                variables.answer === 'accept'
                    ? tp('inviteRequests.accepted')
                    : tp('inviteRequests.declined')
            );
        },
        onError: (error) => {
            toast.error(toApiError(error, tp('inviteRequests.answerFailed')).message);
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: projectKeys.myInvites() });
            void queryClient.invalidateQueries({ queryKey: projectKeys.lists() });
        },
    });
}
