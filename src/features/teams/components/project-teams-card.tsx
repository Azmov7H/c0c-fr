'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowRight, Users } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useProjects } from '@/features/projects/hooks/use-projects';
import { useTeams } from '../hooks/use-teams';

/**
 * Teams belong to projects. Ali asked to see them that way: each team under its
 * project, with a click that takes him to the project rather than to a roster he
 * has to match up by hand. A team with no project stays in the workspace table
 * below, where it behaves as it always has.
 */
export function ProjectTeamsCard() {
    const t = useTranslations('team');
    const projects = useProjects({ limit: 100 });
    const teams = useTeams();

    const teamByProject = new Map(
        (teams.data ?? [])
            .filter((team) => team.projectId)
            .map((team) => [String(team.projectId), team])
    );
    const rows = projects.data?.data ?? [];

    if (rows.length === 0) return null;

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                    <Users className="size-4" aria-hidden="true" />
                    {t('projectTeams.title')}
                </CardTitle>
                <CardDescription>{t('projectTeams.description')}</CardDescription>
            </CardHeader>
            <CardContent>
                <ul className="divide-y divide-border/50">
                    {rows.map((project) => {
                        const team = teamByProject.get(String(project._id));
                        return (
                            <li
                                key={project._id}
                                className="flex flex-wrap items-center justify-between gap-2 py-2"
                            >
                                <span className="min-w-0 truncate text-sm font-medium">
                                    {project.title}
                                </span>
                                <span className="flex items-center gap-2">
                                    {team ? (
                                        <Badge variant="secondary">
                                            {t('projectTeams.members', { count: team.members.length })}
                                        </Badge>
                                    ) : (
                                        <span className="text-xs text-muted-foreground">
                                            {t('projectTeams.noTeam')}
                                        </span>
                                    )}
                                    <Link
                                        href={`/projects/${project._id}?tab=members`}
                                        className="inline-flex items-center gap-1 text-xs font-medium underline-offset-4 hover:underline"
                                    >
                                        {t('projectTeams.open')}
                                        <ArrowRight className="size-3" aria-hidden="true" />
                                    </Link>
                                </span>
                            </li>
                        );
                    })}
                </ul>
            </CardContent>
        </Card>
    );
}
