'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { AppLocale } from '@/i18n/routing';
import { useMemo, useRef, useState } from 'react';
import { FileAudio, Image as ImageIcon, Search, Upload, Video } from 'lucide-react';

import { PageHeader } from '@/components/shared/page-header';
import { FilterBar } from '@/components/shared/filter-bar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { toast } from '@/lib/toast';
import { toApiError } from '@/lib/api-error';
import { useAllProjectsMedia, useProjectMedia, useUploadCapability, useUploadMedia } from '@/features/media/hooks/use-media';
import { useProjects } from '@/features/projects/hooks/use-projects';
import { UnsplashAttribution } from '@/features/images/components/unsplash-attribution';
import { unsplashMetadataOf } from '@/features/images/types';
import { useProjectAudio } from '@/features/audio/hooks/use-audio';
import { audioAssetsToMedia, audioPartsOf } from '../lib/project-audio-assets';
import { formatRelativeTime } from '@/lib/relative-time';

const ALL_PROJECTS = 'all';

/**
 * Tab ids are plural, `MediaItem.category` is singular. Comparing the two
 * directly left the images/videos/documents tabs permanently empty.
 */
const TAB_CATEGORY: Record<string, string> = {
    all: '',
    images: 'image',
    videos: 'video',
    audio: 'audio',
    documents: 'document',
};

export function MediaLibrary() {
    const t = useTranslations('media');
    const locale = useLocale();
    const projects = useProjects();
    const [selected, setSelected] = useState(ALL_PROJECTS);
    const projectId = selected === ALL_PROJECTS ? '' : selected;
    const [search, setSearch] = useState('');
    const [tab, setTab] = useState('all');
    const { data, isLoading: projectLoading, isError: projectError, error: projectErrorDetail, refetch: refetchProject } = useProjectMedia(projectId);
    const projectIds = useMemo(() => (projects.data?.data ?? []).map((project) => project._id), [projects.data]);
    const all = useAllProjectsMedia(projectIds, !projectId);
    const isLoading = projectId ? projectLoading : all.isLoading || projects.isLoading;
    const loadError = projectId
        ? projectError
            ? projectErrorDetail
            : null
        : all.isError
          ? all.error
          : null;
    const retryLoad = () => (projectId ? refetchProject() : all.refetch());
    const capability = useUploadCapability();
    const uploadMedia = useUploadMedia(projectId);
    const fileInput = useRef<HTMLInputElement>(null);
    const uploadEnabled = capability.data?.enabled === true;
    const canUpload = uploadEnabled && !!projectId && !uploadMedia.isPending;

    const onFile = (file: File | undefined) => {
        if (!file) return;
        if (capability.data && file.size > capability.data.maxBytes) {
            toast.error(t('library.uploadTooLarge', { mb: Math.floor(capability.data.maxBytes / 1024 / 1024) }));
            return;
        }
        uploadMedia.mutate(file, {
            onSuccess: () => toast.success(t('library.uploaded')),
            onError: (error) => toast.error(toApiError(error, t('library.uploadFailed')).message),
        });
    };

    const projectAudio = useProjectAudio(projectId);
    const audioItems = useMemo(
        () =>
            audioAssetsToMedia(projectAudio.data, projectId, {
                narration: t('library.audioAssets.narration'),
                music: t('library.audioAssets.music'),
                sfx: t('library.audioAssets.sfx'),
                soundmail: t('library.audioAssets.soundmail'),
            }),
        [projectAudio.data, projectId, t]
    );
    const items = useMemo(() => {
        const media = projectId ? data?.data ?? [] : all.items;
        // Generated audio lives on AudioSuggestion rows; only the single-project
        // view loads it, so the all-projects view stays one query per project.
        return projectId ? [...media, ...audioItems] : media;
    }, [projectId, data, all.items, audioItems]);
    const filtered = useMemo(() => {
        const query = search.trim().toLowerCase();
        const wantedCategory = TAB_CATEGORY[tab] ?? '';
        return items.filter((item) => {
            const tabMatch = !wantedCategory || item.category === wantedCategory;
            const queryMatch =
                !query ||
                item.title.toLowerCase().includes(query) ||
                (item.tags ?? []).some((tag) => tag.toLowerCase().includes(query));
            return tabMatch && queryMatch;
        });
    }, [items, search, tab]);

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            <PageHeader
                title={t('library.title')}
                description={t('library.description')}
                actions={
                    <>
                        <input
                            ref={fileInput}
                            type="file"
                            hidden
                            accept={(capability.data?.acceptedTypes ?? []).join(',')}
                            onChange={(event) => {
                                onFile(event.target.files?.[0]);
                                event.target.value = '';
                            }}
                        />
                        <Button
                            disabled={!canUpload}
                            title={
                                !uploadEnabled
                                    ? t('library.uploadDisabledTitle')
                                    : !projectId
                                      ? t('library.uploadChooseProject')
                                      : undefined
                            }
                            onClick={() => fileInput.current?.click()}
                        >
                            <Upload className="me-2 h-4 w-4" />
                            {uploadMedia.isPending ? t('library.uploading') : t('library.upload')}
                        </Button>
                    </>
                }
            />

            <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <Select value={selected} onValueChange={setSelected}>
                    <SelectTrigger className="w-full md:w-[260px]" aria-label={t('library.projectAria')}>
                        <SelectValue placeholder={t('library.projectPlaceholder')} />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={ALL_PROJECTS}>{t('library.allProjects')}</SelectItem>
                        {(projects.data?.data ?? []).map((project) => (
                            <SelectItem key={project._id} value={project._id}>
                                {project.title}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                {!uploadEnabled && (
                    <p className="text-xs text-muted-foreground">{t('library.uploadsDisabled')}</p>
                )}
            </div>

            <FilterBar
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder={t('library.searchPlaceholder')}
                filters={[]}
            />

            <Tabs value={tab} onValueChange={setTab}>
                <TabsList>
                    <TabsTrigger value="all">{t('library.tabs.all')}</TabsTrigger>
                    <TabsTrigger value="images">{t('library.tabs.images')}</TabsTrigger>
                    <TabsTrigger value="videos">{t('library.tabs.videos')}</TabsTrigger>
                    <TabsTrigger value="audio">{t('library.tabs.audio')}</TabsTrigger>
                    <TabsTrigger value="documents">{t('library.tabs.documents')}</TabsTrigger>
                </TabsList>
                <TabsContent value={tab} className="mt-4">
                    {isLoading ? (
                        <div
                            className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
                            aria-busy="true"
                            aria-label={t('library.loading')}
                        >
                            {Array.from({ length: 8 }).map((_, i) => (
                                <Skeleton key={i} className="h-52 rounded-xl" />
                            ))}
                        </div>
                    ) : loadError ? (
                        <Alert variant="destructive">
                            <AlertTitle>{t('library.loadErrorTitle')}</AlertTitle>
                            <AlertDescription className="flex flex-wrap items-center gap-3">
                                {toApiError(loadError, t('library.loadErrorFallback')).message}
                                <Button variant="outline" className="h-11" onClick={retryLoad}>
                                    {t('library.retry')}
                                </Button>
                            </AlertDescription>
                        </Alert>
                    ) : filtered.length === 0 ? (
                        <EmptyState
                            icon={Search}
                            title={search ? t('library.emptyFoundTitle') : t('library.emptyTitle')}
                            description={
                                search
                                    ? t('library.emptyFoundDescription')
                                    : t('library.emptyDescription')
                            }
                        />
                    ) : (
                        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                            {filtered.map((item) => {
                                const Icon =
                                    item.category === 'image'
                                        ? ImageIcon
                                        : item.category === 'video'
                                            ? Video
                                            : item.category === 'audio'
                                                ? FileAudio
                                                : Search;
                                const previewUrl = item.thumbnailUrl ?? item.fileUrl;
                                return (
                                    <Card key={item._id} className="overflow-hidden">
                                        {item.category === 'image' && previewUrl ? (
                                            <div className="h-28 w-full overflow-hidden bg-muted/40">
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src={previewUrl}
                                                    alt={item.title}
                                                    loading="lazy"
                                                    className="h-full w-full object-cover"
                                                />
                                            </div>
                                        ) : item.category === 'audio' && item.fileUrl ? (
                                            <div className="flex h-28 flex-col items-center justify-center gap-1 bg-muted/40 px-3">
                                                <audio
                                                    controls
                                                    preload="none"
                                                    src={item.fileUrl}
                                                    className="w-full"
                                                    data-testid="media-audio-player"
                                                />
                                                {audioPartsOf(item) > 1 ? (
                                                    <span className="text-[10px] text-muted-foreground">
                                                        {t('library.audioAssets.parts', { count: audioPartsOf(item) })}
                                                    </span>
                                                ) : null}
                                            </div>
                                        ) : (
                                            <div className="flex h-28 items-center justify-center bg-muted/40">
                                                <Icon className="h-8 w-8 text-muted-foreground" />
                                            </div>
                                        )}
                                        <CardContent className="space-y-2 p-3">
                                            <p className="truncate text-sm font-medium">{item.title}</p>
                                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                                <Badge variant="outline" className="text-[10px] capitalize">
                                                    {item.category}
                                                </Badge>
                                                <span>{formatRelativeTime(item.createdAt, locale as AppLocale).relative}</span>
                                            </div>
                                            {(() => {
                                                const u = unsplashMetadataOf(item.metadata as Record<string, unknown> | undefined);
                                                return u ? <UnsplashAttribution photo={u} /> : null;
                                            })()}
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    )}
                </TabsContent>
            </Tabs>
        </div>
    );
}
