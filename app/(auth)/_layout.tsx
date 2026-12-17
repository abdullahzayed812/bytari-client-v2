import { DashboardStack } from '@/components/layout';

/** Sign-in / registration: one short centred card column on tablets and desktop. */
export default function AuthLayout() {
  return <DashboardStack defaultKind="auth" screenOptions={{ animation: 'fade' }} />;
}
