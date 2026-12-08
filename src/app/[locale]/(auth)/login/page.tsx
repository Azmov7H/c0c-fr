import { Suspense } from 'react';

import { LoginForm } from '@/features/auth/components/login-form';
import { OAuthButtons } from '@/features/auth/components/oauth-buttons';

export default function LoginPage() {
    // LoginForm reads search params (post-redirect notices) — Suspense keeps
    // the route statically prerenderable.
    return (
        // Providers the API can actually sign in with; nothing renders when this
        // deployment has no credentials, and the card simply starts at the form.
        <Suspense>
            <LoginForm oauth={<OAuthButtons />} />
        </Suspense>
    );
}
