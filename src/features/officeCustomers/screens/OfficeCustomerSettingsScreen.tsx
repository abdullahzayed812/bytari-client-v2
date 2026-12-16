import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { SectionSettingsForm } from '@/features/clinicClients/components/SectionSettingsForm';

import { useOfficeCustomer, useOfficeCustomerMutations, useOfficeDefaultSections } from '../hooks';
import { isOfficeCustomizable } from '../sections';

/**
 * Route `/office-customers/[organizationId]/settings?clientId=` — "تخصيص
 * الأيقونات" for a veterinary office's customers: the same form and rules as
 * a clinic's breeders (show / hide, ≤4 shortcuts, order, share with the
 * customer, apply to one / all / new / all+new), on the office's own
 * endpoints — kind CUSTOMER is fixed server-side, so it never touches a
 * clinic's breeder / field layouts.
 */
export default function OfficeCustomerSettingsScreen() {
  const { t } = useTranslation('clinicClients');
  const params = useLocalSearchParams<{ organizationId: string; clientId?: string }>();
  const orgId = params.organizationId ?? '';
  const clientId = params.clientId || undefined;

  const client = useOfficeCustomer(orgId, clientId);
  const defaults = useOfficeDefaultSections(orgId);
  const m = useOfficeCustomerMutations(orgId);

  return (
    <SafeAreaScreen>
      <AppHeader title={t('settings.title')} showBack />
      <SectionSettingsForm
        kind="CUSTOMER"
        clientId={clientId}
        source={clientId ? client.data?.sections : defaults.data}
        defaults={defaults.data}
        loading={clientId ? client.isLoading : defaults.isLoading}
        error={clientId ? client.error : defaults.error}
        onRetry={() => void (clientId ? client.refetch() : defaults.refetch())}
        saving={m.saveSections.isPending}
        onSave={(input, cb) => m.saveSections.mutate(input, cb)}
        include={isOfficeCustomizable}
      />
    </SafeAreaScreen>
  );
}
