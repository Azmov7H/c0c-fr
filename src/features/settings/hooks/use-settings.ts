import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { settingsService } from '../services/settings.service';
import { UpdateProfileDTO, BrandPreference, ChannelNarrationSettings } from '../types';
import { toast } from '@/lib/toast';
import { toApiError } from '@/lib/api-error';
import {
    accountErrorMessage,
    mapAccountError,
} from '@/lib/account-error-map';

export const useProfile = () => {
    return useQuery({
        queryKey: ['user-profile'],
        queryFn: () => settingsService.getProfile(),
    });
};

export const useUpdateProfile = () => {
    const queryClient = useQueryClient();
    const t = useTranslations('settings');

    return useMutation({
        mutationFn: (data: UpdateProfileDTO) => settingsService.updateProfile(data),
        onSuccess: () => {
            toast.success(t('toast.updated'));
            queryClient.invalidateQueries({ queryKey: ['user-profile'] });
            queryClient.invalidateQueries({ queryKey: ['user'] }); // Sync with auth hook if any
        },
        onError: (error) => {
            // AR-028: the API's stable code picks the sentence; the API's own
            // English text only survives as an excerpt for unknown failures.
            const mapped = mapAccountError(
                toApiError(error, t('toast.updateFailed'))
            );
            // `accountErrorMessage` spans the keys both catalogs carry; this
            // surface's catalog does not define billing's `notConfigured`, but
            // it never requests it (no options are passed to the map).
            toast.error(
                accountErrorMessage(
                    t as unknown as Parameters<typeof accountErrorMessage>[0],
                    mapped
                )
            );
        },
    });
};

export const useVideoStyle = () =>
    useQuery({
        queryKey: ['video-style-preference'],
        queryFn: () => settingsService.getVideoStyle(),
    });

export const useSetVideoStyle = () => {
    const queryClient = useQueryClient();
    const t = useTranslations('settings');

    return useMutation({
        mutationFn: (stylePreset: string | null) => settingsService.setVideoStyle(stylePreset),
        onSuccess: (data) => {
            queryClient.setQueryData(['video-style-preference'], data);
            toast.success(t('videoStyle.saved'));
        },
        onError: () => {
            toast.error(t('videoStyle.saveFailed'));
        },
    });
};

export const useBrand = () =>
    useQuery({
        queryKey: ['brand-preference'],
        queryFn: () => settingsService.getBrand(),
    });

export const useSetBrand = () => {
    const queryClient = useQueryClient();
    const t = useTranslations('settings');

    return useMutation({
        mutationFn: (brand: Partial<BrandPreference>) => settingsService.setBrand(brand),
        onSuccess: (data) => {
            queryClient.setQueryData(['brand-preference'], data);
            toast.success(t('videoStyle.brand.saved'));
        },
        onError: () => {
            toast.error(t('videoStyle.brand.saveFailed'));
        },
    });
};

export const useChannel = () =>
    useQuery({
        queryKey: ['channel-preference'],
        queryFn: () => settingsService.getChannel(),
    });

export const useLinkChannel = () => {
    const queryClient = useQueryClient();
    const t = useTranslations('settings');

    return useMutation({
        mutationFn: (url: string) => settingsService.linkChannel(url),
        onSuccess: (data) => {
            queryClient.setQueryData(['channel-preference'], data);
            toast.success(t('videoStyle.channel.linked'));
        },
        onError: () => {
            toast.error(t('videoStyle.channel.failed'));
        },
    });
};

export const useChannelNarration = () =>
    useQuery({
        queryKey: ['channel-narration'],
        queryFn: () => settingsService.getChannelNarration(),
    });

export const useSetChannelNarration = () => {
    const queryClient = useQueryClient();
    const t = useTranslations('settings');

    return useMutation({
        mutationFn: (settings: ChannelNarrationSettings) =>
            settingsService.setChannelNarration(settings),
        onSuccess: (data) => {
            queryClient.setQueryData(['channel-narration'], data);
            toast.success(t('videoStyle.channel.narrationSaved'));
        },
        onError: () => {
            toast.error(t('videoStyle.channel.failed'));
        },
    });
};

export const useUnlinkChannel = () => {
    const queryClient = useQueryClient();
    const t = useTranslations('settings');

    return useMutation({
        mutationFn: () => settingsService.unlinkChannel(),
        onSuccess: () => {
            queryClient.setQueryData(['channel-preference'], null);
            toast.success(t('videoStyle.channel.unlinked'));
        },
        onError: () => {
            toast.error(t('videoStyle.channel.failed'));
        },
    });
};
