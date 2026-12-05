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
 * How often a frame is allowed to pull the asset queries behind the
 * workspace. Every refresh is six authenticated requests, and the API's per-IP
 * allowance (500 requests / 15 min in production) has to cover a whole run:
 * measured on a live run, a two-second window still spent ~2 requests a
 * second, which is over the allowance on its own. Ten seconds keeps a live run
 * inside it, while the status document — a cache write, not a request — still
 * lands on every frame.
 */
const ASSET_REFRESH_WINDOW_MS = 10_000;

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
 * The status document itself lands on every frame (it is a cache write, not a
 * request). The asset refreshes behind it are coalesced: the first frame
 * refreshes immediately, and frames inside the next window share one refresh
 * at its end. Coalescing never drops the last frame — it only waits for it.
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

        // The trailing half of the coalescing window: a frame that arrives
        // inside it sets `pending` and is flushed when the window closes.
        let pending = false;
        let flushTimer: ReturnType<typeof setTimeout> | null = null;
        let lastRefreshAt = 0;
        let lastFrameData = '';

        const refreshAssets = () => {
            if (flushTimer) {
                clearTimeout(flushTimer);
                flushTimer = null;
            }
            if (!pending) return;
            pending = false;
            lastRefreshAt = Date.now();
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

        const requestRefresh = () => {
            pending = true;
            const elapsed = Date.now() - lastRefreshAt;
            if (elapsed >= ASSET_REFRESH_WINDOW_MS) {
                refreshAssets();
                return;
            }
            if (!flushTimer) {
                flushTimer = setTimeout(refreshAssets, ASSET_REFRESH_WINDOW_MS - elapsed);
            }
        };

        const apply = (event: MessageEvent<string>) => {
            // A repeat of the frame already applied would refresh the same six
            // queries for a document that did not change.
            if (event.data === lastFrameData) return;
            let dto: ProjectPreparationState;
            try {
                dto = JSON.parse(event.data) as ProjectPreparationState;
            } catch {
                return;
            }
            lastFrameData = event.data;
            queryClient.setQueryData(advertisementKeys.preparation(projectId), dto);
            requestRefresh();
        };

        const onProgress = (event: Event) => apply(event as MessageEvent<string>);
        const onDone = (event: Event) => {
            apply(event as MessageEvent<string>);
            // The terminal frame is the one the page must not wait for.
            refreshAssets();
            source.close();
        };

        source.addEventListener('progress', onProgress);
        source.addEventListener('done', onDone);
        // A stream that cannot stay open leaves the polling query in charge.
        source.onerror = () => source.close();

        return () => {
            if (flushTimer) clearTimeout(flushTimer);
            source.removeEventListener('progress', onProgress);
            source.removeEventListener('done', onDone);
            source.close();
        };
    }, [projectId, enabled, queryClient]);
}
