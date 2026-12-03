'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { audioKeys } from '@/features/audio/hooks/use-audio';
import { mediaKeys } from '@/features/media/hooks/use-media';
import { scriptsKeys } from '@/features/scripts/hooks/use-scripts';
import { seoKeys } from '@/features/seo/hooks/use-seo';

import { advertisementKeys } from '../lib/query-keys';
import type { ProjectPreparationState } from '../types';

/**
 * Watch a preparation run as it happens.
 *
 * The backend streams the same preparation document the status read returns,
 * so every change (a resource starting, each image landing, a step finishing)
 * arrives as one frame. The frame goes straight into the query cache and the
 * asset queries behind the workspace are invalidated, which is what makes the
 * script, the images and the counters fill in while the work is still running
 * instead of appearing all at once when it ends.
 *
 * Falls back to the normal polling query whenever the stream cannot open.
 */
export function usePreparationStream(projectId: string | undefined, enabled: boolean): void {
    const queryClient = useQueryClient();

    useEffect(() => {
        if (!projectId || !enabled || typeof window === 'undefined') return;
        if (typeof window.EventSource === 'undefined') return;

        const source = new window.EventSource(
            `/api/v1/projects/${projectId}/preparation/stream`,
            { withCredentials: true }
        );

        const apply = (event: MessageEvent<string>) => {
            let dto: ProjectPreparationState;
            try {
                dto = JSON.parse(event.data) as ProjectPreparationState;
            } catch {
                return;
            }
            queryClient.setQueryData(advertisementKeys.preparation(projectId), dto);
            void queryClient.invalidateQueries({ queryKey: scriptsKeys.list(projectId) });
            void queryClient.invalidateQueries({ queryKey: audioKeys.list(projectId) });
            void queryClient.invalidateQueries({ queryKey: seoKeys.project(projectId) });
            void queryClient.invalidateQueries({ queryKey: mediaKeys.list(projectId) });
            // The workspace's preview reads the project's video/composition, and the ads
            // lists feed the dashboard. The socket path already refreshes both; a stream
            // that only refreshed the assets left the preview showing the old cut until a
            // reload. Same keys on both paths, so preparation finishing always lands.
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.projectVideo(projectId) });
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.lists() });
        };

        const onProgress = (event: Event) => apply(event as MessageEvent<string>);
        const onDone = (event: Event) => {
            apply(event as MessageEvent<string>);
            source.close();
        };

        source.addEventListener('progress', onProgress);
        source.addEventListener('done', onDone);
        // A stream that cannot stay open leaves the polling query in charge.
        source.onerror = () => source.close();

        return () => {
            source.removeEventListener('progress', onProgress);
            source.removeEventListener('done', onDone);
            source.close();
        };
    }, [projectId, enabled, queryClient]);
}
