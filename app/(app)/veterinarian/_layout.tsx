import { DashboardStack } from '@/components/layout';

/** Data-entry / reading routes shown in the narrower form column on wide screens. */
const FORM_ROUTES = ['apply', 'join-farm'] as const;

/** Veterinarian stack: Veterinarian Home → apply (re-apply). */
export default function VeterinarianLayout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
