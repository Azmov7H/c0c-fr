import apiClient from '@/services/api-client';
import { UserProfile, UpdateProfileDTO, VideoStylePreference, BrandPreference, LinkedChannel, ChannelNarrationSettings } from '../types';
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

    async getBrand(): Promise<BrandPreference> {
        const response = await apiClient.get<ApiResponse<BrandPreference>>(`${this.baseUrl}/profile/preferences/brand`);
        return response.data.data;
    }

    async setBrand(brand: Partial<BrandPreference>): Promise<BrandPreference> {
        const response = await apiClient.patch<ApiResponse<BrandPreference>>(`${this.baseUrl}/profile/preferences/brand`, brand);
        return response.data.data;
    }

    async getChannel(): Promise<LinkedChannel | null> {
        const response = await apiClient.get<ApiResponse<LinkedChannel | null>>(`${this.baseUrl}/profile/preferences/channel`);
        return response.data.data;
    }

    async linkChannel(url: string): Promise<LinkedChannel> {
        const response = await apiClient.post<ApiResponse<LinkedChannel>>(`${this.baseUrl}/profile/preferences/channel`, { url });
        return response.data.data;
    }

    async unlinkChannel(): Promise<void> {
        await apiClient.delete(`${this.baseUrl}/profile/preferences/channel`);
    }

    async getChannelNarration(): Promise<ChannelNarrationSettings | null> {
        const response = await apiClient.get<ApiResponse<ChannelNarrationSettings | null>>(
            `${this.baseUrl}/profile/preferences/channel/narration`
        );
        return response.data.data;
    }

    async setChannelNarration(settings: ChannelNarrationSettings): Promise<ChannelNarrationSettings> {
        const response = await apiClient.put<ApiResponse<ChannelNarrationSettings>>(
            `${this.baseUrl}/profile/preferences/channel/narration`,
            settings
        );
        return response.data.data;
    }

    async setVideoStyle(stylePreset: string | null): Promise<VideoStylePreference> {
        const response = await apiClient.patch<ApiResponse<VideoStylePreference>>(`${this.baseUrl}/profile/preferences/style`, { stylePreset });
        return response.data.data;
    }
}

export const settingsService = new SettingsService();
