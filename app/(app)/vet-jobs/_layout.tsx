import { DashboardStack } from '@/components/layout';

/** Data-entry / reading routes shown in the narrower form column on wide screens. */
const FORM_ROUTES = [
  'offers/new',
  'seekers/new',
  'offers/[offerId]/edit',
  'offers/[offerId]/apply',
  'seekers/mine/edit',
] as const;

/** Veterinarian Jobs stack — home → offers / seekers / my ads & applications. */
export default function VetJobsLayout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
