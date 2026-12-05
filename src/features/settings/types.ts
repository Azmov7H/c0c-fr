export interface UserProfile {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    avatar?: string;
    plan: 'starter' | 'pro' | 'studio';
    role: 'user' | 'admin';
    createdAt: string;
}

export interface UpdateProfileDTO {
    firstName?: string;
    lastName?: string;
    email?: string;
}

/** GET/PATCH /users/profile/preferences/brand. null = not set. */
export interface BrandPreference {
    name: string | null;
    primaryColor: string | null;
    logoUrl: string | null;
}

/** GET/POST/DELETE /users/profile/preferences/channel. null = nothing linked. */
export interface LinkedChannel {
    url: string;
    fetchedAt: string;
    profile: { name: string; topics: string[]; avatarUrl: string | null; dominantColor: string | null };
}

/** GET/PUT /users/profile/preferences/channel/narration. Both fields optional; unset means "use the default". */
export interface ChannelNarrationSettings {
    speed?: number;
    voiceId?: string;
}

/** GET/PATCH /users/profile/preferences/style. `presets` is the server's list of valid ids. */
export interface VideoStylePreference {
    stylePreset: string | null;
    presets: string[];
}
