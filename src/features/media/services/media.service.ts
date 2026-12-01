import apiClient from '@/services/api-client';
import type { PaginatedMeta } from '@/types';

export interface MediaItem {
    _id: string;
    userId: string;
    projectId?: string;
    title: string;
    description?: string;
    category: 'image' | 'video' | 'audio' | 'document';
    source: 'upload' | 'generated' | 'external';
    mimeType: string;
    fileUrl?: string;
    thumbnailUrl?: string;
    fileSize?: number;
    width?: number;
    height?: number;
    duration?: number;
    tags?: string[];
    isPublic: boolean;
    /** M2-T23 Q1=A: `{ slot?: 0 | 1 | 2 }` marks the gallery slot. */
    metadata?: Record<string, unknown>;
    createdAt: string;
    updatedAt: string;
}

/** P07.6: the allowance counters, straight from the backend (never computed here). */
export interface MediaAllowance {
    thumbnail: { used: number; limit: number | null };
    images: { used: number; limit: number | null };
}

/**
 * The replacement for a gallery slot's image.
 *
 * `fileUrl` is the hotlinked image. For a photo picked with the Unsplash
 * picker it is the URL the API returned — `thumbnailUrl`, `source` and
 * `metadata` carry the rest of the provenance.
 */
export interface MediaReplacement {
    fileUrl: string;
    thumbnailUrl?: string;
    source?: 'upload' | 'generated' | 'external';
    metadata?: Record<string, unknown>;
    fileSize?: number;
    width?: number;
    height?: number;
}

/** What the backend says about direct upload. `enabled` follows the storage config on the server. */
export interface UploadCapability {
    enabled: boolean;
    maxBytes: number;
    acceptedTypes: string[];
}

export const mediaService = {
    async getUploadCapability(): Promise<UploadCapability> {
        const { data } = await apiClient.get<{ data: UploadCapability }>('/media/upload-capability');
        return data.data;
    },

    /** Posts the raw image bytes; the server checks the real type and size. */
    async upload(file: File, projectId?: string): Promise<MediaItem> {
        const { data } = await apiClient.post<{ data: MediaItem }>('/media/upload', file, {
            params: { ...(projectId ? { projectId } : {}), title: file.name.slice(0, 200) },
            headers: { 'Content-Type': file.type },
        });
        return data.data;
    },

    async getMedia(params?: {
        page?: number;
        limit?: number;
        category?: string;
        projectId?: string;
        search?: string;
    }): Promise<{ data: MediaItem[]; meta: PaginatedMeta }> {
        const { data } = await apiClient.get<{ data: MediaItem[]; meta: PaginatedMeta }>('/media', { params });
        return { data: data.data, meta: data.meta };
    },

    async getById(id: string): Promise<MediaItem> {
        const { data } = await apiClient.get<{ data: MediaItem }>(`/media/${id}`);
        return data.data;
    },

    async create(dto: Partial<MediaItem>): Promise<MediaItem> {
        const { data } = await apiClient.post<{ data: MediaItem }>('/media', dto);
        return data.data;
    },

    /** P07.4: replace one gallery row's bytes in place (siblings untouched). */
    async regenerate(id: string, replacement: MediaReplacement): Promise<MediaItem> {
        const { data } = await apiClient.post<{ data: MediaItem }>(
            `/media/${id}/regenerate`,
            replacement
        );
        return data.data;
    },

    async update(id: string, dto: Partial<MediaItem>): Promise<MediaItem> {
        const { data } = await apiClient.patch<{ data: MediaItem }>(`/media/${id}`, dto);
        return data.data;
    },

    async delete(id: string): Promise<void> {
        await apiClient.delete(`/media/${id}`);
    },

    async getStats(): Promise<{ total: number }> {
        const { data } = await apiClient.get<{ data: { total: number } }>('/media/stats');
        return data.data;
    },

    async getAllowance(projectId: string): Promise<MediaAllowance> {
        const { data } = await apiClient.get<{ data: MediaAllowance }>(
            `/media/project/${projectId}/allowance`
        );
        return data.data;
    },
};
