import apiClient from '@/services/api-client';
import { Project, PaginatedResponse, ApiResponse, ContentFormat, Platform } from '@/types';

export interface CreateProjectDTO {
    title: string;
    description?: string;
    idea: string;
    platform: Platform;
    tone: 'educational' | 'dramatic' | 'viral' | 'storytelling' | 'casual' | 'professional';
    contentFormat?: ContentFormat;
    durationSeconds?: number;
    language?: string;
    voiceGender?: string;
    dialect?: string;
    topic?: string;
}

export interface UpdateProjectDTO extends Partial<CreateProjectDTO> {
    status?: 'draft' | 'processing' | 'completed' | 'archived';
}

export interface SpeechOptionSnapshot {
    /** False while D8 is blocked; the UI must render no voice pickers. */
    enabled: boolean;
    provider: string | null;
    model: string | null;
    locales: ReadonlyArray<{
        code: string;
        language: string;
        dialectId?: string;
        /** The voice the backend resolves as this locale's default. */
        defaultVoiceId?: string;
        dialectLabel?: string;
    }>;
    voices: ReadonlyArray<{
        id: string;
        locale: string;
        style?: string;
        /** Stated by the provider that serves the voice; absent when it states none. */
        gender?: 'male' | 'female';
    }>;
    maxCharsPerSegment: number;
    note: string;
}

export interface ConfigurationOptions {
    platforms: readonly string[];
    contentFormats: readonly string[];
    /** Empty until D8 verifies TTS capabilities (see backend configuration-options). */
    languages: readonly string[];
    /** Empty: a gender is a property of a voice, not a project-wide option. */
    voiceGenders: readonly string[];
    dialects: readonly string[];
    durationSeconds: { min: number; max: number };
    voiceNote: string;
    speech: SpeechOptionSnapshot;
}

export interface ProjectsQuery {
    page?: number;
    limit?: number;
    status?: string;
    platform?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    search?: string;
}

export const projectsService = {
    create: async (data: CreateProjectDTO): Promise<Project> => {
        const response = await apiClient.post<ApiResponse<Project>>('/projects', data);
        return response.data.data;
    },

    getAll: async (params?: ProjectsQuery): Promise<PaginatedResponse<Project>> => {
        const response = await apiClient.get<PaginatedResponse<Project>>('/projects', { params });
        return response.data;
    },

    getById: async (id: string): Promise<Project> => {
        const response = await apiClient.get<ApiResponse<Project>>(`/projects/${id}`);
        return response.data.data;
    },

    update: async (id: string, data: UpdateProjectDTO): Promise<Project> => {
        const response = await apiClient.patch<ApiResponse<Project>>(`/projects/${id}`, data);
        return response.data.data;
    },

    delete: async (id: string): Promise<void> => {
        await apiClient.delete(`/projects/${id}`);
    },

    getConfigurationOptions: async (): Promise<ConfigurationOptions> => {
        const response = await apiClient.get<ApiResponse<ConfigurationOptions>>('/projects/configuration-options');
        return response.data.data;
    },
};
