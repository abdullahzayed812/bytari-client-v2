import { DashboardStack } from '@/components/layout';

/** Data-entry / reading routes shown in the narrower form column on wide screens. */
const FORM_ROUTES = ['[kind]/create'] as const;

/** Animal community stack: browse (adoption / mating / lost) → publication detail. */
export default function PublicationsLayout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
