// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { advertisementKeys } from '../lib/query-keys';
import { mediaKeys } from '@/features/media/hooks/use-media';
import { usePreparationStream } from './use-preparation-stream';

class FakeEventSource {
    static instances: FakeEventSource[] = [];
    url: string;
    closed = false;
    private listeners = new Map<string, ((event: MessageEvent<string>) => void)[]>();
    onerror: (() => void) | null = null;

    constructor(url: string) {
        this.url = url;
        FakeEventSource.instances.push(this);
    }

    addEventListener(type: string, listener: (event: MessageEvent<string>) => void) {
        this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
    }

    removeEventListener(type: string, listener: (event: MessageEvent<string>) => void) {
        this.listeners.set(
            type,
            (this.listeners.get(type) ?? []).filter((row) => row !== listener)
        );
    }

    close() {
        this.closed = true;
    }

    emit(type: string, data: unknown) {
        const event = { data: JSON.stringify(data) } as MessageEvent<string>;
        (this.listeners.get(type) ?? []).forEach((listener) => listener(event));
    }
}

const frame = {
    id: 'prep-1',
    projectId: 'p1',
    status: 'queued',
    contentPackageReady: false,
    progress: { percent: 33, completed: 2, total: 6 },
    resources: [
        { kind: 'images', label: 'Images/visual assets', status: 'processing', resultIds: ['m1'] },
    ],
};

const wrapper = (queryClient: QueryClient) =>
    function Wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    };

beforeEach(() => {
    FakeEventSource.instances = [];
    vi.stubGlobal('EventSource', FakeEventSource);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('usePreparationStream', () => {
    it('streams the run into the cache and refreshes the assets behind it', () => {
        const queryClient = new QueryClient();
        const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
        renderHook(() => usePreparationStream('p1', true), { wrapper: wrapper(queryClient) });

        const source = FakeEventSource.instances[0]!;
        expect(source.url).toBe('/api/v1/projects/p1/preparation/stream');

        act(() => source.emit('progress', frame));

        expect(queryClient.getQueryData(advertisementKeys.preparation('p1'))).toEqual(frame);
        expect(invalidate).toHaveBeenCalledWith({ queryKey: mediaKeys.list('p1') });
    });

    it('refreshes the preview and the ads lists the same way the socket path does', () => {
        const queryClient = new QueryClient();
        const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
        renderHook(() => usePreparationStream('p1', true), { wrapper: wrapper(queryClient) });

        act(() => FakeEventSource.instances[0]!.emit('progress', frame));

        expect(invalidate).toHaveBeenCalledWith({ queryKey: advertisementKeys.projectVideo('p1') });
        expect(invalidate).toHaveBeenCalledWith({ queryKey: advertisementKeys.lists() });
    });

    it('closes the stream on the terminal frame', () => {
        const queryClient = new QueryClient();
        renderHook(() => usePreparationStream('p1', true), { wrapper: wrapper(queryClient) });
        const source = FakeEventSource.instances[0]!;

        act(() => source.emit('done', { ...frame, contentPackageReady: true }));

        expect(source.closed).toBe(true);
        expect(queryClient.getQueryData(advertisementKeys.preparation('p1'))).toMatchObject({
            contentPackageReady: true,
        });
    });


    it('coalesces the asset refreshes a burst of frames would otherwise repeat', () => {
        vi.useFakeTimers();
        try {
            const queryClient = new QueryClient();
            const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
            renderHook(() => usePreparationStream('p1', true), { wrapper: wrapper(queryClient) });

            const source = FakeEventSource.instances[0]!;
            // The first frame refreshes at once: the page must not wait to look live.
            act(() => source.emit('progress', frame));
            const afterFirst = invalidate.mock.calls.length;
            expect(afterFirst).toBeGreaterThan(0);

            // Five more changes inside the same window are one refresh, not five.
            act(() => {
                for (let percent = 34; percent < 39; percent += 1) {
                    source.emit('progress', {
                        ...frame,
                        progress: { ...frame.progress, percent },
                    });
                }
            });
            expect(invalidate.mock.calls.length).toBe(afterFirst);

            // The newest frame is still applied to the cache immediately.
            expect(queryClient.getQueryData(advertisementKeys.preparation('p1'))).toMatchObject({
                progress: { percent: 38 },
            });

            // The window closes with exactly one more refresh.
            act(() => {
                vi.advanceTimersByTime(10_000);
            });
            expect(invalidate.mock.calls.length).toBe(afterFirst * 2);
        } finally {
            vi.useRealTimers();
        }
    });

    it('does not refresh the assets for a frame it already applied', () => {
        const queryClient = new QueryClient();
        const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
        renderHook(() => usePreparationStream('p1', true), { wrapper: wrapper(queryClient) });

        const source = FakeEventSource.instances[0]!;
        act(() => source.emit('progress', frame));
        const afterFirst = invalidate.mock.calls.length;

        act(() => source.emit('progress', frame));
        expect(invalidate.mock.calls.length).toBe(afterFirst);
    });

    it('does not open a stream when the run is not live', () => {
        const queryClient = new QueryClient();
        renderHook(() => usePreparationStream('p1', false), { wrapper: wrapper(queryClient) });
        expect(FakeEventSource.instances).toHaveLength(0);
    });
});
