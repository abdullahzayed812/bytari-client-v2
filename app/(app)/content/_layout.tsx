import { DashboardStack } from '@/components/layout';

/** Data-entry / reading routes shown in the narrower form column on wide screens. */
const FORM_ROUTES = ['item/[contentId]/index'] as const;

/** Route group: /(app)/content/* — the Content & Knowledge reading experience (Phase 11). */
export default function ContentLayout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
