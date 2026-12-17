import { DashboardStack } from '@/components/layout';

/** Data-entry / reading routes shown in the narrower form column on wide screens. */
const FORM_ROUTES = ['cart', 'checkout'] as const;

/** Pet Owners Store stack — home → products → detail → cart → checkout → order. */
export default function PetOwnerStoreLayout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
