import { DashboardStack } from '@/components/layout';

/** Data-entry / reading routes shown in the narrower form column on wide screens. */
const FORM_ROUTES = ['[newsId]'] as const;

/** News stack — list → detail (آخر الأخبار). */
export default function NewsLayout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
