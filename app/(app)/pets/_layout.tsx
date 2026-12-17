import { DashboardStack } from '@/components/layout';

/** Data-entry / reading routes shown in the narrower form column on wide screens. */
const FORM_ROUTES = [
  'create',
  '[petId]/edit',
  '[petId]/ownership',
  '[petId]/publish/[kind]',
] as const;

/** Pet Owner stack: My Pets → Pet Details → Edit, plus Add Pet. */
export default function PetsLayout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
