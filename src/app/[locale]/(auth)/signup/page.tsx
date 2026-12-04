import { OAuthButtons } from '@/features/auth/components/oauth-buttons';
import { SignupForm } from '@/features/auth/components/signup-form';

/**
 * Canonical signup route (T12). `/register` 301s here — see
 * src/app/(auth)/register/route.ts.
 */
export default function SignupPage() {
    return (
        <div className="space-y-4">
            <OAuthButtons />
            <SignupForm />
        </div>
    );
}
