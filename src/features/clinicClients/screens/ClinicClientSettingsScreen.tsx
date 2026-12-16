import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';

import { SectionSettingsForm } from '../components/SectionSettingsForm';
import { useClinicClient, useClinicClientMutations, useDefaultSections } from '../hooks';
import type { ClinicClientKind } from '../types';

/**
 * Route `/clinic-dashboard/[organizationId]/clients/settings?kind=&clientId=` —
 * V36 "تخصيص الأيقونات" for a clinic's breeders / fields. The office's
 * customers use the same form on their own route (`OfficeCustomerSettingsScreen`).
 */
export default function ClinicClientSettingsScreen() {
  const { t } = useTranslation('clinicClients');
  const params = useLocalSearchParams<{
    organizationId: string;
    kind?: string;
    clientId?: string;
  }>();
  const orgId = params.organizationId ?? '';
  const kind: ClinicClientKind = params.kind === 'FIELD' ? 'FIELD' : 'BREEDER';
  const clientId = params.clientId || undefined;

  const client = useClinicClient(orgId, clientId);
  const defaults = useDefaultSections(orgId, kind);
  const m = useClinicClientMutations(orgId);

  return (
    <SafeAreaScreen>
      <AppHeader title={t('settings.title')} showBack />
      <SectionSettingsForm
        kind={kind}
        clientId={clientId}
        source={clientId ? client.data?.sections : defaults.data}
        defaults={defaults.data}
        loading={clientId ? client.isLoading : defaults.isLoading}
        error={clientId ? client.error : defaults.error}
        onRetry={() => void (clientId ? client.refetch() : defaults.refetch())}
        saving={m.saveSections.isPending}
        onSave={(input, cb) => m.saveSections.mutate({ ...input, kind }, cb)}
      />
    </SafeAreaScreen>
  );
}
