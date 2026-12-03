import { serverGet } from '@/lib/server-api';
import { UserDetailPage } from '@/features/admin/components/user-detail-page';
import type { AdminQuotaRow } from '@/features/admin/services/quotas.admin.service';
import type { AdminUserDetailDto } from '@/features/admin/services/users.admin.service';

/**
 * User detail (spec §4.2): status badges, summary facts, recent audit rows.
 * Server-fetched (spec §5.1); the backend is authoritative.
 */
export default async function UserDetailRoute({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const user = await serverGet<AdminUserDetailDto>(`/admin/users/${id}`);
    // Usage counters need `quotas.read`; without it the backend answers 403 and the section is hidden.
    let usage: AdminQuotaRow[] | null = null;
    try {
        usage = (await serverGet<{ counters: AdminQuotaRow[] }>(`/admin/quotas/${id}`)).counters;
    } catch {
        usage = null;
    }
    return <UserDetailPage user={user} usage={usage} />;
}
