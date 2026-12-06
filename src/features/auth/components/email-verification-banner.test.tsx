// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import type { User } from '@/types';
import { useAuthStore } from '@/store/auth-store';
import { render } from '../test-utils';
import { EmailVerificationBanner, isRealEmailAddress, resendCooldownRemaining } from './email-verification-banner';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const BASE_USER: User = {
    id: 'u1',
    email: 'ada@acme.dev',
    firstName: 'Ada',
    lastName: 'Lovelace',
    role: 'user',
    plan: 'starter',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
};

function renderBanner() {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    return render(
        <QueryClientProvider client={client}>
            <EmailVerificationBanner />
        </QueryClientProvider>
    );
}

beforeEach(() => {
    useAuthStore.setState({ user: null, isAuthenticated: false, isLoading: false });
    window.sessionStorage.clear();
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

describe('EmailVerificationBanner', () => {
    it('renders nothing without a user', () => {
        renderBanner();
        expect(screen.queryByTestId('email-verification-banner')).toBeNull();
    });

    it('renders nothing for a verified user or when the field is absent', () => {
        useAuthStore.setState({ user: { ...BASE_USER, emailVerified: true } });
        renderBanner();
        expect(screen.queryByTestId('email-verification-banner')).toBeNull();

        cleanup();
        useAuthStore.setState({ user: { ...BASE_USER } });
        renderBanner();
        expect(screen.queryByTestId('email-verification-banner')).toBeNull();
    });

    it('hides for a placeholder or missing address, and can be dismissed', () => {
        for (const email of ['ada@example.com', 'ada@mail.test', '', 'not-an-email']) {
            useAuthStore.setState({ user: { ...BASE_USER, email, emailVerified: false } });
            renderBanner();
            expect(screen.queryByTestId('email-verification-banner')).toBeNull();
            cleanup();
        }
        expect(isRealEmailAddress('ada@acme.dev')).toBe(true);

        useAuthStore.setState({ user: { ...BASE_USER, emailVerified: false } });
        renderBanner();
        expect(screen.getByTestId('email-verification-banner')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
        expect(screen.queryByTestId('email-verification-banner')).toBeNull();
    });

    it('never auto-resends: only the explicit click hits the network', async () => {
        useAuthStore.setState({ user: { ...BASE_USER, emailVerified: false } });
        const fetchMock = vi.fn().mockResolvedValue(
            new Response(JSON.stringify({ success: true, data: { sent: true } }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
            })
        );
        vi.stubGlobal('fetch', fetchMock);

        renderBanner();
        expect(screen.getByTestId('email-verification-banner').textContent).toContain(
            'ada@acme.dev'
        );

        // Let effects and potential timers settle: still no request.
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(fetchMock).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: /Send verification link/i }));

        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
        expect(fetchMock.mock.calls[0][0]).toBe('/api/auth/resend-verification');
    });

    it('arms a 60s cooldown after a successful resend and persists it across reloads', async () => {
        useAuthStore.setState({ user: { ...BASE_USER, emailVerified: false } });
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue(
                new Response(JSON.stringify({ success: true, data: { sent: true } }), {
                    status: 200,
                    headers: { 'Content-Type': 'application/json' },
                })
            )
        );

        renderBanner();
        fireEvent.click(screen.getByRole('button', { name: /Send verification link/i }));

        const button = await screen.findByRole('button', { name: /Resend in \d+s/i });
        expect(button).toHaveProperty('disabled', true);
        expect(window.sessionStorage.getItem('verify-email-resend-after')).toBeTruthy();

        // Remount (as if the dashboard reloaded): cooldown survives.
        cleanup();
        renderBanner();
        expect(screen.getByRole('button', { name: /Resend in \d+s/i })).toHaveProperty(
            'disabled',
            true
        );
    });

    it('never claims a send the API says did not happen', async () => {
        useAuthStore.setState({ user: { ...BASE_USER, emailVerified: false } });
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue(
                new Response(JSON.stringify({ success: true, data: { sent: false } }), {
                    status: 200,
                    headers: { 'Content-Type': 'application/json' },
                })
            )
        );
        const { toast } = await import('@/lib/toast');

        renderBanner();
        fireEvent.click(screen.getByRole('button', { name: /Send verification link/i }));

        await waitFor(() => expect(toast.error).toHaveBeenCalled());
        expect(toast.success).not.toHaveBeenCalled();
        // No cooldown: nothing was sent, so the button stays available.
        expect(window.sessionStorage.getItem('verify-email-resend-after')).toBeNull();
        expect(screen.getByRole('button', { name: /Send verification link/i })).toHaveProperty(
            'disabled',
            false
        );
    });

    it('cooldown helper only counts down, never negative', () => {
        expect(resendCooldownRemaining(1_000 + 30_000, 1_000)).toBe(30);
        expect(resendCooldownRemaining(1_000, 61_000)).toBe(0);
    });
});
