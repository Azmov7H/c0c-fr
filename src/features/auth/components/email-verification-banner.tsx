'use client';

import * as React from 'react';
import { MailWarning } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from '@/lib/toast';

import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/store/auth-store';
import { useResendVerification } from '../hooks/use-auth';

const RESEND_COOLDOWN_MS = 60_000;
const COOLDOWN_STORAGE_KEY = 'verify-email-resend-after';

function readCooldownUntil(): number {
    if (typeof window === 'undefined') return 0;
    const raw = window.sessionStorage.getItem(COOLDOWN_STORAGE_KEY);
    const value = raw ? Number(raw) : 0;
    return Number.isFinite(value) && value > 0 ? value : 0;
}

const DISMISS_STORAGE_KEY = 'verify-email-banner-dismissed-for';
const PLACEHOLDER_DOMAINS = ['example.com', 'example.org', 'example.net'];
const PLACEHOLDER_TLDS = ['.test', '.invalid', '.example', '.localhost'];

/**
 * #96 - a real address is one we can truthfully say a link was sent to.
 * Missing, malformed and reserved placeholder domains are not.
 */
export function isRealEmailAddress(email: string | null | undefined): boolean {
    if (!email) return false;
    const match = /^[^\s@]+@([^\s@]+)$/.exec(email.trim());
    if (!match) return false;
    const domain = match[1].toLowerCase();
    if (PLACEHOLDER_DOMAINS.includes(domain)) return false;
    return !PLACEHOLDER_TLDS.some((tld) => domain.endsWith(tld));
}

export function resendCooldownRemaining(until: number, now: number): number {
    return Math.max(0, Math.ceil((until - now) / 1000));
}

/**
 * Dashboard email-verification banner (T12).
 *
 * - Only for a known, unverified user (`emailVerified === false`); absent
 *   field = older session payload = say nothing.
 * - Never auto-resends; the button is the only trigger, with a 60 s cooldown
 *   persisted in sessionStorage so a reload cannot bypass it.
 * - Non-blocking: it is a banner, not a wall.
 *
 * AR-026: every sentence the banner says is the catalog's; the address is the
 * user's DATA and is rendered as it arrived.
 */
export function EmailVerificationBanner() {
    // AR-026: every string on the banner is the catalog's.
    const t = useTranslations('auth');
    const user = useAuthStore((state) => state.user);
    const { mutate: resend, isPending } = useResendVerification();

    const [cooldownUntil, setCooldownUntil] = React.useState(readCooldownUntil);
    const [now, setNow] = React.useState(() => Date.now());

    const remaining = resendCooldownRemaining(cooldownUntil, now);
    // Dismissal is per address and per browser session; a new address or a new
    // session shows the banner again while the account is still unverified.
    const [dismissedFor, setDismissedFor] = React.useState<string | null>(() =>
        typeof window === 'undefined' ? null : window.sessionStorage.getItem(DISMISS_STORAGE_KEY)
    );

    React.useEffect(() => {
        if (cooldownUntil <= Date.now()) return;
        // The interval alone drives the countdown; `onSuccess` already set
        // `now` when the cooldown started, so there is no setState here
        // (react-hooks/set-state-in-effect).
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [cooldownUntil]);

    if (!user || user.emailVerified !== false) return null;
    if (!isRealEmailAddress(user.email) || dismissedFor === user.email) return null;

    const handleDismiss = () => {
        window.sessionStorage.setItem(DISMISS_STORAGE_KEY, user.email);
        setDismissedFor(user.email);
    };

    const handleResend = () => {
        resend(undefined, {
            onSuccess: () => {
                const until = Date.now() + RESEND_COOLDOWN_MS;
                window.sessionStorage.setItem(COOLDOWN_STORAGE_KEY, String(until));
                setCooldownUntil(until);
                setNow(Date.now());
                toast.success(t('toast.verificationSent'));
            },
            onError: () => {
                toast.error(t('toast.verificationFailed'));
            },
        });
    };

    return (
        <div
            role="region"
            aria-label={t('banner.ariaLabel')}
            data-testid="email-verification-banner"
            className="mb-6 flex flex-col gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
            <div className="flex items-start gap-3">
                <MailWarning className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
                <div className="text-sm">
                    <p className="font-medium text-foreground">{t('banner.title')}</p>
                    <p className="text-foreground">
                        {t('banner.bodyLead')}{' '}
                        <span className="font-medium text-foreground">{user.email}</span>.
                    </p>
                </div>
            </div>
            <div className="flex shrink-0 gap-2">
            <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleDismiss}
            >
                {t('banner.dismiss')}
            </Button>
            <Button
                type="button"
                size="sm"
                variant="outline"
                className="shrink-0"
                disabled={isPending || remaining > 0}
                onClick={handleResend}
            >
                {isPending
                    ? t('banner.sending')
                    : remaining > 0
                      ? t('banner.cooldown', { seconds: remaining })
                      : t('banner.resend')}
            </Button>
            </div>
        </div>
    );
}
