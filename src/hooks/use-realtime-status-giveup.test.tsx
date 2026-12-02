import { renderHook, act } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useRealtimeStatus } from '@/hooks/use-realtime-status';
import { useAuthStore } from '@/store/auth-store';
import { useRealtimeStore } from '@/store/realtime-store';

describe('useRealtimeStatus when realtime gave up', () => {
    afterEach(() => {
        useRealtimeStore.setState({ isConnected: false, gaveUp: false });
        useAuthStore.setState({ user: null });
    });

    it('reports connecting while retrying and disconnected once retrying stopped', () => {
        useAuthStore.setState({ user: { id: 'u1' } as never });
        const { result } = renderHook(() => useRealtimeStatus());
        expect(result.current).toBe('connecting');
        act(() => useRealtimeStore.getState().setGaveUp(true));
        expect(result.current).toBe('disconnected');
    });
});
