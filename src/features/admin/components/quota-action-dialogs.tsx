'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    adminActionsService,
    isValidAdjustUnits,
} from '@/features/admin/services/admin-actions.service';
import type { AdminQuotaRow } from '@/features/admin/services/quotas.admin.service';

import { AdminWriteDialog } from './admin-write-dialog';

interface QuotaDialogProps {
    open: boolean;
    onClose: () => void;
    row: AdminQuotaRow;
}

const target = (row: AdminQuotaRow, reason: string) => ({ feature: row.feature, month: row.month, reason });

export function QuotaResetDialog({ open, onClose, row }: QuotaDialogProps) {
    const t = useTranslations('admin');
    const who = row.userEmail || row.userId;
    return (
        <AdminWriteDialog
            open={open}
            onClose={onClose}
            title={t('pages.actions.quotaReset.title', { feature: row.feature, user: who })}
            description={t('pages.actions.quotaReset.description', { month: row.month, used: row.used, limit: row.limit })}
            consequence={t('pages.actions.quotaReset.consequence')}
            submitLabel={t('pages.actions.quotaReset.confirm')}
            successLabel={t('pages.actions.quotaReset.success')}
            call={({ reason, key, token }) => adminActionsService.resetQuota(row.userId, target(row, reason), key, token)}
        />
    );
}

export function QuotaAdjustDialog({ open, onClose, row }: QuotaDialogProps) {
    const t = useTranslations('admin');
    const who = row.userEmail || row.userId;
    const [units, setUnits] = useState('');
    const parsed = Number(units);
    return (
        <AdminWriteDialog
            open={open}
            onClose={onClose}
            title={t('pages.actions.quotaAdjust.title', { feature: row.feature, user: who })}
            description={t('pages.actions.quotaAdjust.description', { month: row.month, used: row.used, limit: row.limit })}
            consequence={t('pages.actions.quotaAdjust.consequence')}
            submitLabel={t('pages.actions.quotaAdjust.confirm')}
            successLabel={t('pages.actions.quotaAdjust.success')}
            valid={units.trim() !== '' && isValidAdjustUnits(parsed)}
            invalidMessage={t('pages.actions.quotaAdjust.unitsInvalid')}
            call={({ reason, key, token }) =>
                adminActionsService.adjustQuota(row.userId, { ...target(row, reason), units: parsed }, key, token)
            }
        >
            <div className="space-y-1.5">
                <Label htmlFor="quota-adjust-units" className="text-sm text-muted-foreground">
                    {t('pages.actions.quotaAdjust.unitsLabel')}
                </Label>
                <Input
                    id="quota-adjust-units"
                    inputMode="numeric"
                    value={units}
                    onChange={(event) => setUnits(event.target.value)}
                />
            </div>
        </AdminWriteDialog>
    );
}
