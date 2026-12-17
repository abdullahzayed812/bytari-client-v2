import { DashboardStack } from '@/components/layout';

/** Route group: /(app)/notifications/* — the inbox and one notification's details. */
export default function NotificationsLayout() {
  return <DashboardStack defaultKind="form" />;
}
