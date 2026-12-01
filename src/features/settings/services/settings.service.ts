import apiClient from '@/services/api-client';
import { UserProfile, UpdateProfileDTO, VideoStylePreference } from '../types';
import { ApiResponse } from '@/types';

class SettingsService {
    private readonly baseUrl = '/users';

    async getProfile(): Promise<UserProfile> {
        const response = await apiClient.get<ApiResponse<UserProfile>>(`${this.baseUrl}/profile`);
        return response.data.data;
    }

    async updateProfile(data: UpdateProfileDTO): Promise<UserProfile> {
        const response = await apiClient.patch<ApiResponse<UserProfile>>(`${this.baseUrl}/profile`, data);
        return response.data.data;
    }

    /** The user's video style preset (null = none chosen) and the presets the server offers. */
    async getVideoStyle(): Promise<VideoStylePreference> {
        const response = await apiClient.get<ApiResponse<VideoStylePreference>>(`${this.baseUrl}/profile/preferences/style`);
        return response.data.data;
    }

    async setVideoStyle(stylePreset: string | null): Promise<VideoStylePreference> {
        const response = await apiClient.patch<ApiResponse<VideoStylePreference>>(`${this.baseUrl}/profile/preferences/style`, { stylePreset });
        return response.data.data;
    }
}

export const settingsService = new SettingsService();
