'use client';

import { useTranslations } from 'next-intl';

import { adminActionsService } from '@/features/admin/services/admin-actions.service';
import type { AdminRenderRow } from '@/features/admin/services/renders.admin.service';

import { AdminWriteDialog } from './admin-write-dialog';

interface RenderDialogProps {
    open: boolean;
    onClose: () => void;
    row: AdminRenderRow;
}

export function RenderRetryDialog({ open, onClose, row }: RenderDialogProps) {
    const t = useTranslations('admin');
    return (
        <AdminWriteDialog
            open={open}
            onClose={onClose}
            title={t('pages.actions.renderRetry.title', { user: row.userEmail || row.userId })}
            description={t('pages.actions.renderRetry.description')}
            consequence={t('pages.actions.renderRetry.consequence')}
            submitLabel={t('pages.actions.renderRetry.confirm')}
            successLabel={t('pages.actions.renderRetry.success')}
            call={({ reason, key, token }) => adminActionsService.retryRender(row.id, { reason }, key, token)}
        />
    );
}

export function RenderCancelDialog({ open, onClose, row }: RenderDialogProps) {
    const t = useTranslations('admin');
    return (
        <AdminWriteDialog
            open={open}
            onClose={onClose}
            title={t('pages.actions.renderCancel.title', { user: row.userEmail || row.userId })}
            description={t('pages.actions.renderCancel.description', { status: row.status })}
            consequence={t('pages.actions.renderCancel.consequence')}
            submitLabel={t('pages.actions.renderCancel.confirm')}
            successLabel={t('pages.actions.renderCancel.success')}
            call={({ reason, key, token }) => adminActionsService.cancelRender(row.id, { reason }, key, token)}
        />
    );
}
