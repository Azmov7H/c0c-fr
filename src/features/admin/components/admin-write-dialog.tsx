'use client';

import { useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { toast } from '@/lib/toast';
import { useStepUpToken } from '@/features/admin/lib/step-up-context';
import { REASON_MIN } from '@/features/admin/services/admin-actions.service';

import { AdminActionDialog } from './admin-action-dialog';
import { ReasonField } from './reason-field';

/**
 * Shared shell for the quota and render write dialogs: reason field (10+ chars), step-up,
 * one Idempotency-Key per open dialog, error path that keeps the dialog open, refresh on success.
 */
export function AdminWriteDialog({
    open,
    onClose,
    title,
    description,
    consequence,
    submitLabel,
    successLabel,
    valid = true,
    invalidMessage,
    call,
    children,
}: {
    open: boolean;
    onClose: () => void;
    title: string;
    description: string;
    consequence: string;
    submitLabel: string;
    successLabel: string;
    valid?: boolean;
    invalidMessage?: string;
    call: (args: { reason: string; key: string; token: string | null }) => Promise<unknown>;
    children?: ReactNode;
}) {
    const t = useTranslations('admin');
    const router = useRouter();
    const token = useStepUpToken();
    const [reason, setReason] = useState('');
    const [key] = useState(() => crypto.randomUUID());
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const submit = async () => {
        const trimmed = reason.trim();
        if (trimmed.length < REASON_MIN) {
            setError(t('pages.actions.reasonTooShort'));
            return;
        }
        if (!valid) {
            setError(invalidMessage ?? t('pages.actions.failed'));
            return;
        }
        setSubmitting(true);
        setError(null);
        try {
            await call({ reason: trimmed, key, token: token ?? null });
            toast.success(successLabel);
            onClose();
            void router.refresh();
        } catch (err) {
            setError(err instanceof Error && err.message ? err.message : t('pages.actions.failed'));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AdminActionDialog
            open={open}
            onOpenChange={(next) => {
                if (!next) onClose();
            }}
            title={title}
            description={description}
            consequence={consequence}
            submitLabel={submitLabel}
            onSubmit={() => void submit()}
            submitting={submitting}
            error={error}
            requiresStepUp
        >
            {children}
            <ReasonField value={reason} onChange={setReason} label={t('pages.actions.reasonLabel')} required />
        </AdminActionDialog>
    );
}
