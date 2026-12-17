import { Redirect } from 'expo-router';

import { Loading } from '@/components/feedback';
import { DashboardStack } from '@/components/layout';
import { useManagementAccess } from '@/features/management';
import { useAuth } from '@/hooks';

/**
 * Internal Management group (Admin + System Supervisor) — navigation guard (§24).
 *
 * Gated on the authoritative `/auth/me` snapshot. This is UX routing, not
 * security: every management API is independently authorised by the backend.
 */
export default function ManagementLayout() {
  const { isBootstrapping } = useAuth();
  const { canAccess, isResolving } = useManagementAccess();

  if (isBootstrapping || isResolving) return <Loading fill />;
  if (!canAccess) return <Redirect href="/(app)/(tabs)" />;

  // Sub-screens share the responsive dashboard column; the home keeps the
  // whole window for its own wide sidebar shell.
  return <DashboardStack fullWidthRoutes={['index']} />;
}
