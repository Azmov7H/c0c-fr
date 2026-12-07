import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';

import { mediaService, type MediaItem, type MediaReplacement } from '../services/media.service';
import { mergeMediaItems } from '../lib/merge-media';

export const mediaKeys = {
    all: ['media'] as const,
    lists: () => [...mediaKeys.all, 'list'] as const,
    list: (projectId: string) => [...mediaKeys.lists(), projectId] as const,
    unfiled: () => [...mediaKeys.lists(), 'unfiled'] as const,
    allowance: (projectId: string) => [...mediaKeys.list(projectId), 'allowance'] as const,
};

export function useProjectMedia(projectId: string) {
    return useQuery({
        queryKey: mediaKeys.list(projectId),
        queryFn: () => mediaService.getMedia({ projectId, limit: 50 }),
        enabled: !!projectId,
    });
}

/**
 * Media of several projects at once (the library's default "all projects"
 * view), plus the account's media that belongs to no project, newest first.
 *
 * The unfiled query is what makes the library show media the account owns but
 * no project query can reach (uploads and generated assets created outside a
 * project). Without it the view rendered "no media" over real rows.
 */
export function useAllProjectsMedia(projectIds: string[], enabled: boolean) {
    const results = useQueries({
        queries: [
            ...projectIds.map((projectId) => ({
                queryKey: mediaKeys.list(projectId),
                queryFn: () => mediaService.getMedia({ projectId, limit: 50 }),
                enabled,
            })),
            {
                queryKey: mediaKeys.unfiled(),
                queryFn: () => mediaService.getMedia({ limit: 50 }),
                enabled,
            },
        ],
    });
    const items = mergeMediaItems(...results.map((result) => result.data?.data));
    const isLoading = enabled && results.some((result) => result.isLoading);
    // A failed project fetch must surface as an error, never as an empty
    // library: silently dropping it renders "no media" for media that exists.
    const failed = results.find((result) => result.isError);
    const isError = enabled && failed !== undefined;
    const refetch = () => results.forEach((result) => result.refetch());
    return { items, isLoading, isError, error: failed?.error ?? null, refetch };
}

/** P07.6: the counters the backend enforced (used/limit), never computed here. */
export function useMediaAllowance(projectId: string) {
    return useQuery({
        queryKey: mediaKeys.allowance(projectId),
        queryFn: () => mediaService.getAllowance(projectId),
        enabled: !!projectId,
    });
}

export function useRegenerateMedia(projectId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, ...replacement }: MediaReplacement & { id: string }) =>
            mediaService.regenerate(id, replacement),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: mediaKeys.list(projectId) });
            queryClient.invalidateQueries({ queryKey: mediaKeys.allowance(projectId) });
        },
    });
}

export function useCreateMedia(projectId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (dto: Partial<MediaItem>) => mediaService.create(dto),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: mediaKeys.list(projectId) });
            queryClient.invalidateQueries({ queryKey: mediaKeys.unfiled() });
            queryClient.invalidateQueries({ queryKey: mediaKeys.allowance(projectId) });
        },
    });
}

/** Removes an asset — the gallery slot it held is free again. */
export function useDeleteMedia(projectId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (id: string) => mediaService.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: mediaKeys.list(projectId) });
            queryClient.invalidateQueries({ queryKey: mediaKeys.unfiled() });
            queryClient.invalidateQueries({ queryKey: mediaKeys.allowance(projectId) });
        },
    });
}

/** Asks the server whether upload works right now; the button follows this, never a local flag. */
export function useUploadCapability() {
    return useQuery({
        queryKey: [...mediaKeys.all, 'upload-capability'] as const,
        queryFn: () => mediaService.getUploadCapability(),
        staleTime: 5 * 60 * 1000,
    });
}

export function useUploadMedia(projectId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (file: File) => mediaService.upload(file, projectId || undefined),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: mediaKeys.list(projectId) });
            queryClient.invalidateQueries({ queryKey: mediaKeys.unfiled() });
            queryClient.invalidateQueries({ queryKey: mediaKeys.allowance(projectId) });
        },
    });
}
