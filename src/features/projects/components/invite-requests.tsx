'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Check, Loader2, MailOpen, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

import { useAnswerInvite, useMyInvites } from '../hooks/use-collaboration';
import { roleLabel } from '../lib/projects-labels';

/**
 * Requests addressed to the signed-in person, answered where they already are.
 *
 * Inviting used to end at "an email went out": the person had to find the link,
 * and nothing in the app told them a project was waiting. This is the other
 * half, and it renders nothing at all when there is nothing to answer.
 */
export function InviteRequests() {
    const t = useTranslations('projects');
    const router = useRouter();
    const invites = useMyInvites();
    const answer = useAnswerInvite();

    const pending = invites.data ?? [];
    if (pending.length === 0) return null;

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <MailOpen className="size-5" aria-hidden="true" />
                    {t('inviteRequests.title')}
                </CardTitle>
                <CardDescription>{t('inviteRequests.description')}</CardDescription>
            </CardHeader>
            <CardContent>
                <ul className="divide-y divide-border/60" aria-label={t('inviteRequests.listAria')}>
                    {pending.map((invite) => (
                        <li key={invite.id} className="flex flex-wrap items-center gap-3 py-3">
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-medium"><bdi>{invite.projectTitle}</bdi></p>
                                <p className="text-xs text-muted-foreground">
                                    {t('inviteRequests.invitedBy', {
                                        name: invite.invitedByName,
                                        role: roleLabel(t, invite.role),
                                    })}
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    className="h-11"
                                    disabled={answer.isPending}
                                    onClick={() =>
                                        answer.mutate(
                                            { inviteId: invite.id, answer: 'accept' },
                                            {
                                                onSuccess: () =>
                                                    router.push(`/projects/${invite.projectId}`),
                                            }
                                        )
                                    }
                                >
                                    {answer.isPending ? (
                                        <Loader2 className="me-2 size-4 animate-spin" aria-hidden="true" />
                                    ) : (
                                        <Check className="me-2 size-4" aria-hidden="true" />
                                    )}
                                    {t('inviteRequests.accept')}
                                </Button>
                                <Button
                                    variant="outline"
                                    className="h-11"
                                    disabled={answer.isPending}
                                    onClick={() =>
                                        answer.mutate({ inviteId: invite.id, answer: 'decline' })
                                    }
                                >
                                    <X className="me-2 size-4" aria-hidden="true" />
                                    {t('inviteRequests.decline')}
                                </Button>
                            </div>
                        </li>
                    ))}
                </ul>
            </CardContent>
        </Card>
    );
}
