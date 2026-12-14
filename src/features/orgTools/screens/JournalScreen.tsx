import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';

import {
  EmptyBox,
  FilterChip,
  RecordCard,
  SectionHero,
  SectionTitle,
  type Tone,
} from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { useFinanceMoney } from '@/features/finance/money';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { useJournal } from '../hooks';
import type { JournalEntry, JournalKind } from '../types';
import { useOrgToolsCaps } from '../useOrgToolsCaps';

/** V47 `recordsPage` icon + colour per movement. */
const LOOK: Record<JournalKind, { icon: Parameters<typeof RecordCard>[0]['icon']; tone: Tone }> = {
  SALE: { icon: 'receipt-outline', tone: 'purple' },
  SALE_RETURN: { icon: 'return-down-back-outline', tone: 'red' },
  CLIENT_PAYMENT: { icon: 'wallet-outline', tone: 'green' },
  PURCHASE: { icon: 'cart-outline', tone: 'blue' },
  PURCHASE_RETURN: { icon: 'return-down-back-outline', tone: 'red' },
  SUPPLIER_PAYMENT: { icon: 'business-outline', tone: 'teal' },
  EXPENSE: { icon: 'cash-outline', tone: 'orange' },
};

/** Money that came in (sales, payments, purchase refunds) vs went out. */
const INCOMING: ReadonlySet<JournalKind> = new Set(['SALE', 'CLIENT_PAYMENT', 'PURCHASE_RETURN']);

/**
 * Route `/org-tools/[organizationId]/journal` — "السجلات" (V47
 * `recordsPage`): every recorded money movement, newest first — receipts,
 * customer payments, purchases, supplier payments, expenses and returns —
 * each kind only when the member may read it ("بحسب النوع المتاح").
 */
export default function JournalScreen() {
  const theme = useTheme();
  const { t } = useTranslation('orgTools');
  const money = useFinanceMoney();
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const caps = useOrgToolsCaps(orgId);
  const [kind, setKind] = useState<JournalKind | ''>('');
  const list = useJournal(orgId, kind, caps.canViewJournal);

  if (caps.ready && !caps.canViewJournal) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('journal.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }

  const title = (e: JournalEntry) => {
    const k = t(`journal.kinds.${e.kind}`);
    const head = e.number != null ? t('journal.numbered', { kind: k, no: e.number }) : k;
    const party = e.party ?? (e.kind === 'SALE' ? t('journal.cash') : e.description);
    return party ? t('journal.withParty', { kind: head, party }) : head;
  };
  const open = (e: JournalEntry) => {
    const go = (p: string) => router.push(p as never);
    switch (e.kind) {
      case 'SALE':
        return go(Routes.orgReceipt(orgId, e.id));
      case 'SALE_RETURN':
        return go(Routes.orgReturns(orgId));
      case 'CLIENT_PAYMENT':
        return e.refId ? go(Routes.orgClientAccount(orgId, e.refId)) : undefined;
      case 'PURCHASE':
        return go(Routes.orgPurchase(orgId, e.id));
      case 'PURCHASE_RETURN':
        return e.refId ? go(Routes.orgPurchase(orgId, e.refId)) : undefined;
      case 'SUPPLIER_PAYMENT':
        return e.refId ? go(Routes.orgSupplier(orgId, e.refId)) : undefined;
      case 'EXPENSE':
        return go(Routes.orgExpenses(orgId));
    }
  };

  return (
    <SafeAreaScreen>
      <AppHeader title={t('journal.title')} showBack />
      <FlatList
        data={list.items}
        keyExtractor={(e) => `${e.kind}-${e.id}`}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 10,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} />
        }
        ListHeaderComponent={
          <View style={{ rowGap: 10 }}>
            <SectionHero
              tone="teal"
              icon="list-outline"
              title={t('journal.hero')}
              subtitle={t('journal.heroSub')}
            />
            {list.kinds.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', columnGap: 6, paddingVertical: 2 }}>
                  <FilterChip
                    tone="teal"
                    label={t('journal.all')}
                    selected={kind === ''}
                    onPress={() => setKind('')}
                  />
                  {list.kinds.map((k) => (
                    <FilterChip
                      key={k}
                      tone="teal"
                      label={t(`journal.kinds.${k}`)}
                      selected={kind === k}
                      onPress={() => setKind(k)}
                      testID={`journal-kind-${k}`}
                    />
                  ))}
                </View>
              </ScrollView>
            ) : null}
            <SectionTitle>{t('journal.heroSub')}</SectionTitle>
            {!caps.ready || list.isLoading ? <Loading /> : null}
            {list.error ? (
              <ErrorState error={list.error} onRetry={() => void list.refetch()} />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !list.isLoading && !list.error && caps.ready ? (
            <EmptyBox icon="list-outline" text={t('journal.empty')} />
          ) : null
        }
        renderItem={({ item }) => (
          <RecordCard
            testID={`journal-${item.kind}-${item.id}`}
            tone={LOOK[item.kind].tone}
            icon={LOOK[item.kind].icon}
            title={title(item)}
            caption={[formatDate(item.date), t('journal.by', { name: item.createdByName })].join(
              ' · ',
            )}
            amount={money(item.amount)}
            amountColor={INCOMING.has(item.kind) ? 'good' : 'danger'}
            struck={item.reversed}
            tag={item.reversed ? { label: t('journal.reversed'), tone: 'red' } : null}
            onPress={() => open(item)}
          />
        )}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
        }}
      />
    </SafeAreaScreen>
  );
}
