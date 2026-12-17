import { useLocalSearchParams } from 'expo-router';

import { DashboardStack } from '@/components/layout';
import { ClinicOperationalGate } from '@/features/clinicDashboard/components';

/**
 * Every Clinic Dashboard screen renders behind the clinic operability gate
 * (pending / inactive / expired → the matching state screen), so deep links
 * and back navigation cannot expose it. The backend enforces the same rule on
 * every API call. Screens share the responsive dashboard column.
 */
export default function ClinicDashboardLayout() {
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  return (
    <ClinicOperationalGate organizationId={organizationId ?? ''}>
      <DashboardStack formRoutes={['quick-review-settings', 'clients/settings']} />
    </ClinicOperationalGate>
  );
}
