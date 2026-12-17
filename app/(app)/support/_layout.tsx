import { DashboardStack } from '@/components/layout';

/** Data-entry / reading routes shown in the narrower form column on wide screens. */
const FORM_ROUTES = ['[kind]/create', '[kind]/[threadId]'] as const;

/** Route group: /(app)/support/* — Consultations & Inquiries (Phase 13). */
export default function SupportLayout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
