'use client';

import { useTranslations } from 'next-intl';
import { Users } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useTeams } from '../hooks/use-teams';

/**
 * The members tab answers "who can see this project", so it says which team is
 * attached to the project and that the team's reach stops here. A project with
 * no team renders nothing; the roster below already covers that case.
 */
export function ProjectTeamNote({ projectId }: { projectId: string }) {
    const t = useTranslations('team');
    const { data: teams } = useTeams();

    const team = (teams ?? []).find(
        (item) => item.projectId && String(item.projectId) === String(projectId)
    );

    if (!team) return null;

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                    <Users className="size-4" aria-hidden="true" />
                    {t('projectTeams.note')}
                </CardTitle>
                <CardDescription>{t('projectTeams.noteDescription')}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium">{team.name}</span>
                <Badge variant="secondary">
                    {t('projectTeams.members', { count: team.members.length })}
                </Badge>
                <span className="text-xs text-muted-foreground">{t('projectTeams.scope')}</span>
            </CardContent>
        </Card>
    );
}
