import { DashboardStack } from '@/components/layout';

/** Data-entry / reading routes shown in the narrower form column on wide screens. */
const FORM_ROUTES = [
  'listings/new',
  'requests/new',
  'listings/[listingId]/request',
  'requests/[requestId]/offer',
] as const;

/** Veterinary Services stack — hub → listings / requests / my services / deals. */
export default function VetServicesLayout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
