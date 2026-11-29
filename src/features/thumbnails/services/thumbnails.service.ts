import apiClient from '@/services/api-client';
import {
    Thumbnail,
    CreateThumbnailDTO,
    GenerateThumbnailDTO,
    UpdateThumbnailDTO,
} from '../types';
import { ApiResponse } from '@/types';
import type { UnsplashPhoto } from '@/features/images/types';

/**
 * A stable idempotency key is deliberate: a double click or a retried request
 * for the same concept returns the already reserved generation instead of
 * spending a second credit.
 */
const generationKey = (data: GenerateThumbnailDTO): string => {
    let hash = 2166136261;
    for (const char of JSON.stringify(data)) {
        hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    }
    return `thumbnails-generate-${(hash >>> 0).toString(16)}`;
};

class ThumbnailsService {
    private readonly baseUrl = '/thumbnails';

    /**
     * WP4 — the only "generate" surface. This is the billable, idempotent
     * backend route; the raw `POST /thumbnails` row creation is never used for
     * it. Allowance and quota stay server-owned.
     */
    async generateThumbnail(data: GenerateThumbnailDTO): Promise<Thumbnail> {
        const response = await apiClient.post<ApiResponse<Thumbnail>>(
            `${this.baseUrl}/generate`,
            data,
            { headers: { 'Idempotency-Key': generationKey(data) } }
        );
        return response.data.data;
    }

    async createThumbnail(data: CreateThumbnailDTO): Promise<Thumbnail> {
        const response = await apiClient.post<ApiResponse<Thumbnail>>(this.baseUrl, data);
        return response.data.data;
    }

    async getProjectThumbnails(projectId: string): Promise<Thumbnail[]> {
        const response = await apiClient.get<ApiResponse<Thumbnail[]>>(`${this.baseUrl}/project/${projectId}`);
        return response.data.data;
    }

    async getThumbnailById(id: string): Promise<Thumbnail> {
        const response = await apiClient.get<ApiResponse<Thumbnail>>(`${this.baseUrl}/${id}`);
        return response.data.data;
    }

    async updateThumbnail(id: string, data: UpdateThumbnailDTO): Promise<Thumbnail> {
        const response = await apiClient.patch<ApiResponse<Thumbnail>>(`${this.baseUrl}/${id}`, data);
        return response.data.data;
    }

    async deleteThumbnail(id: string): Promise<void> {
        await apiClient.delete(`${this.baseUrl}/${id}`);
    }

    /** P07.4: regenerate one thumbnail in place (no new asset). */
    async regenerateThumbnail(
        id: string,
        data?: { prompt?: string; stylePreset?: string; image?: UnsplashPhoto }
    ): Promise<Thumbnail> {
        const response = await apiClient.post<ApiResponse<Thumbnail>>(
            `${this.baseUrl}/${id}/regenerate`,
            data ?? {}
        );
        return response.data.data;
    }
}

export const thumbnailsService = new ThumbnailsService();
