import { DashboardStack } from '@/components/layout';

/** Settings stack: menu → About / Privacy & security / Change password. */
export default function SettingsLayout() {
  return <DashboardStack defaultKind="form" />;
}
