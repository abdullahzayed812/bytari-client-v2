import { DashboardStack } from '@/components/layout';

/** Route group: /(app)/chat/* — Pet Owner ↔ Clinic / Farm Owner ↔ member chat. */
export default function ChatLayout() {
  return <DashboardStack defaultKind="form" />;
}
