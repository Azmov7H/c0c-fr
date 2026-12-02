import { create } from 'zustand';

interface RealtimeState {
    isConnected: boolean;
    setConnected: (connected: boolean) => void;
    /** True once reconnecting stopped for this session; the app then relies on polling. */
    gaveUp: boolean;
    setGaveUp: (gaveUp: boolean) => void;
}

/**
 * Shared socket connection state (RT-06). Written by the single
 * `useWebSocket` instance, read by `useRealtimeStatus` and any other
 * consumer — no duplicate sockets.
 */
export const useRealtimeStore = create<RealtimeState>()((set) => ({
    isConnected: false,
    setConnected: (isConnected) => set({ isConnected }),
    gaveUp: false,
    setGaveUp: (gaveUp) => set({ gaveUp }),
}));
