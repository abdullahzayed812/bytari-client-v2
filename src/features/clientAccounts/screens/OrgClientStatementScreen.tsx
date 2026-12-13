import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { EmptyState } from '@/components/feedback';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { useTheme } from '@/theme';

import { StatementBody, StatementPeriodPicker, type StatementPeriod } from '../components';
import { SectionHero } from '../design';
import { useOrgAccount, useOrgStatement } from '../hooks';
import { useAccountCaps } from '../useAccountCaps';

/** Route `/org-accounts/[organizationId]/statement?clientId=` — "كشف الحساب" (design `statement25`). */
export default function OrgClientStatementScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const { organizationId, clientId } = useLocalSearchParams<{
    organizationId: string;
    clientId: string;
  }>();
  const orgId = organizationId ?? '';
  const cid = clientId ?? '';
  const caps = useAccountCaps(orgId);
  const [period, setPeriod] = useState<StatementPeriod>({});
  const account = useOrgAccount(orgId, caps.canView ? cid : undefined);
  const q = useOrgStatement(orgId, caps.canView ? cid : '', period);

  if (caps.ready && !caps.canView) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('statement.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  const name = account.data?.client.displayName ?? '';
  return (
    <SafeAreaScreen>
      <AppHeader title={t('statement.title')} showBack />
      <ScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 12,
          paddingBottom: theme.spacing.huge,
        }}
      >
        <SectionHero
          tone="teal"
          icon="document-text-outline"
          title={t('statement.title')}
          subtitle={name}
          description={t('statement.description')}
        />
        <StatementPeriodPicker value={period} onApply={setPeriod} />
        <StatementBody query={q} variant="org" heading={`${t('statement.title')} — ${name}`} />
      </ScrollView>
    </SafeAreaScreen>
  );
}
