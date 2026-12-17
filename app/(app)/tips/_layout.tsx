import { DashboardStack } from '@/components/layout';

/** Data-entry / reading routes shown in the narrower form column on wide screens. */
const FORM_ROUTES = ['[tipId]'] as const;

/** Route group: /(app)/tips/* — "أفضل النصائح" (structured care advice from the content module). */
export default function TipsLayout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
