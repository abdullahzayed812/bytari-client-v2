import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import { Button } from '@/components/actions';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption } from '@/components/typography';
import { useTheme } from '@/theme';

import { LedgerRow, ReverseSheet, entryCaption, useMoney } from '../components';
import { useAccountEntries } from '../hooks';
import type { AccountEntry } from '../types';
import { useAccountCaps } from '../useAccountCaps';

/**
 * Route `/org-accounts/[organizationId]/ledger?clientId=` — every posted entry,
 * newest first, with who recorded it. Nothing is edited or deleted: a mistake
 * is corrected by "عكس القيد" (owner / explicit grant only).
 */
export default function OrgClientLedgerScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const money = useMoney();
  const { organizationId, clientId } = useLocalSearchParams<{
    organizationId: string;
    clientId: string;
  }>();
  const orgId = organizationId ?? '';
  const cid = clientId ?? '';
  const caps = useAccountCaps(orgId);
  const q = useAccountEntries(orgId, cid, caps.canView);
  const [reversing, setReversing] = useState<AccountEntry | null>(null);

  if (caps.ready && !caps.canView) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('account.ledger')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }

  const icon = (e: AccountEntry) =>
    e.type === 'PAYMENT'
      ? 'cash-outline'
      : e.type === 'REVERSAL'
        ? 'return-up-back-outline'
        : 'wallet-outline';
  return (
    <SafeAreaScreen>
      <AppHeader title={t('account.ledger')} showBack />
      <FlatList
        data={q.entries}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: theme.spacing.sm,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={q.isRefetching}
            onRefresh={() => void q.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        renderItem={({ item: e }) => (
          <View style={{ rowGap: theme.spacing.xs }}>
            <LedgerRow
              testID={`entry-${e.id}`}
              icon={icon(e)}
              tone={e.type === 'PAYMENT' ? 'mint' : e.type === 'REVERSAL' ? 'violet' : 'amber'}
              title={e.description ?? t(`types.${e.type}`)}
              caption={entryCaption(
                e.entryDate,
                [t('ledger.by', { name: e.createdByName }), e.internalNote]
                  .filter(Boolean)
                  .join(' • '),
              )}
              amount={`${e.effect === 'DEBIT' ? '+' : '-'}${money(e.amount)}`}
              amountTone={e.effect === 'DEBIT' ? 'danger' : 'success'}
              struck={Boolean(e.reversedByEntryId)}
            />
            {e.reversedByEntryId ? (
              <Caption>{t('ledger.reversed')}</Caption>
            ) : caps.canReverse && e.type !== 'REVERSAL' ? (
              <View style={{ alignSelf: 'flex-start' }}>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon="return-up-back-outline"
                  label={t('reverse.action')}
                  onPress={() => setReversing(e)}
                  testID={`reverse-${e.id}`}
                />
              </View>
            ) : null}
          </View>
        )}
        ListEmptyComponent={
          q.isLoading || !caps.ready ? (
            <Loading />
          ) : q.error ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : (
            <EmptyState icon="time-outline" title={t('ledger.empty')} />
          )
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
        }}
      />
      <ReverseSheet
        visible={reversing != null}
        onClose={() => setReversing(null)}
        organizationId={orgId}
        clientId={cid}
        entry={reversing}
      />
    </SafeAreaScreen>
  );
}
