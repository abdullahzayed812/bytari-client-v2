import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';

import { Button } from '@/components/actions';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Text } from '@/components/typography';
import { DateFieldInput, isValidIsoDate } from '@/features/farmShared';
import { useDebouncedValue } from '@/hooks';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { ReverseSheet, entryCaption, useMoney } from '../components';
import {
  EmptyBox,
  FilterChip,
  INK,
  RecordCard,
  useFieldStyle,
  useTone,
  type Tone,
} from '../design';
import { useAccountEntries } from '../hooks';
import type { AccountEntry, EntryFilters, EntryType } from '../types';
import { useAccountCaps } from '../useAccountCaps';

const TYPES: EntryType[] = ['CHARGE', 'PAYMENT', 'ADJUSTMENT', 'REVERSAL'];
const LOOK: Record<
  EntryType,
  {
    tone: Tone;
    icon: 'receipt-outline' | 'wallet-outline' | 'pricetag-outline' | 'return-up-back-outline';
  }
> = {
  CHARGE: { tone: 'orange', icon: 'receipt-outline' },
  PAYMENT: { tone: 'green', icon: 'wallet-outline' },
  ADJUSTMENT: { tone: 'blue', icon: 'pricetag-outline' },
  REVERSAL: { tone: 'purple', icon: 'return-up-back-outline' },
};

/**
 * Route `/org-accounts/[organizationId]/ledger?clientId=` — every posted entry,
 * newest first, with who recorded it; filters by type, overdue debts, a date
 * range and text. Nothing is edited or deleted: a mistake is corrected by
 * "عكس القيد" (owner / explicit grant only).
 */
export default function OrgClientLedgerScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const money = useMoney();
  const field = useFieldStyle('orange');
  const orange = useTone('orange');
  const { organizationId, clientId } = useLocalSearchParams<{
    organizationId: string;
    clientId: string;
  }>();
  const orgId = organizationId ?? '';
  const cid = clientId ?? '';
  const caps = useAccountCaps(orgId);
  const [type, setType] = useState<EntryType | 'OVERDUE' | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [rawSearch, setRawSearch] = useState('');
  const search = useDebouncedValue(rawSearch.trim(), 300);
  const goodDate = (v: string) => (v.trim() && isValidIsoDate(v.trim()) ? v.trim() : undefined);
  const fromOk = goodDate(from);
  const toOk = goodDate(to);
  const filters = useMemo<EntryFilters>(
    () => ({
      type: type && type !== 'OVERDUE' ? type : undefined,
      overdue: type === 'OVERDUE' || undefined,
      from: fromOk,
      to: toOk,
      search: search || undefined,
    }),
    [type, fromOk, toOk, search],
  );
  const filtered = Object.values(filters).some((v) => v !== undefined);
  const q = useAccountEntries(orgId, cid, caps.canView, filters);
  const total = q.data?.pages[0]?.meta.total;
  const [reversing, setReversing] = useState<AccountEntry | null>(null);

  if (caps.ready && !caps.canView) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('account.ledger')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }

  const clear = () => {
    setType(null);
    setFrom('');
    setTo('');
    setRawSearch('');
  };

  return (
    <SafeAreaScreen>
      <AppHeader title={t('account.ledger')} showBack />
      <FlatList
        data={q.entries}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 10,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={q.isRefetching}
            onRefresh={() => void q.refetch()}
            tintColor={orange.b}
            colors={[orange.b]}
          />
        }
        ListHeaderComponent={
          <View style={{ rowGap: 10, marginBottom: 4 }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ columnGap: 8 }}
            >
              <FilterChip
                tone="orange"
                label={t('filters.all')}
                selected={type == null}
                onPress={() => setType(null)}
                testID="ledger-filter-all"
              />
              {TYPES.map((ty) => (
                <FilterChip
                  key={ty}
                  tone="orange"
                  label={t(`types.${ty}`)}
                  selected={type === ty}
                  onPress={() => setType(ty)}
                  testID={`ledger-filter-${ty}`}
                />
              ))}
              <FilterChip
                tone="pink"
                label={t('filters.overdue')}
                selected={type === 'OVERDUE'}
                onPress={() => setType('OVERDUE')}
                testID="ledger-filter-overdue"
              />
            </ScrollView>
            <Row gap="sm" style={{ alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <DateFieldInput
                  label={t('statement.from')}
                  value={from}
                  onChangeText={setFrom}
                  fieldStyle={field.fieldStyle}
                  labelColor={field.labelColor}
                  testID="ledger-from"
                />
              </View>
              <View style={{ flex: 1 }}>
                <DateFieldInput
                  label={t('statement.to')}
                  value={to}
                  onChangeText={setTo}
                  fieldStyle={field.fieldStyle}
                  labelColor={field.labelColor}
                  testID="ledger-to"
                />
              </View>
            </Row>
            <SearchInput
              value={rawSearch}
              onChangeText={setRawSearch}
              onClear={() => setRawSearch('')}
              placeholder={t('filters.search')}
              fieldStyle={field.fieldStyle}
              testID="ledger-search"
            />
            {filtered ? (
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, color: INK.muted }}>
                  {total != null ? t('filters.count', { count: total }) : ''}
                </Text>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon="close"
                  label={t('filters.clear')}
                  onPress={clear}
                  testID="ledger-clear"
                />
              </Row>
            ) : null}
          </View>
        }
        renderItem={({ item: e }) => {
          const look = LOOK[e.type];
          const due =
            e.type === 'CHARGE' && e.dueDate ? t('due.on', { date: formatDate(e.dueDate) }) : null;
          return (
            <RecordCard
              testID={`entry-${e.id}`}
              tone={look.tone}
              icon={look.icon}
              title={e.description ?? t(`types.${e.type}`)}
              caption={entryCaption(
                e.entryDate,
                [due, t('ledger.by', { name: e.createdByName }), e.internalNote]
                  .filter(Boolean)
                  .join(' • '),
              )}
              amount={`${e.effect === 'DEBIT' ? '+' : '-'}${money(e.amount)}`}
              amountColor={e.effect === 'DEBIT' ? 'danger' : 'good'}
              struck={Boolean(e.reversedByEntryId)}
              footer={
                e.reversedByEntryId ? (
                  <Text style={{ fontSize: 11, color: INK.muted }}>{t('ledger.reversed')}</Text>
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
                ) : null
              }
            />
          );
        }}
        ListEmptyComponent={
          q.isLoading || !caps.ready ? (
            <Loading />
          ) : q.error ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : (
            <EmptyBox
              icon="time-outline"
              text={filtered ? t('filters.empty') : t('ledger.empty')}
            />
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
