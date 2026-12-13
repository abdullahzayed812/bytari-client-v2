import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import {
  AmountBanner,
  DesignButton,
  EmptyBox,
  FilterChip,
  RecordCard,
  SectionHero,
  SectionTitle,
  useTone,
} from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { useDebouncedValue } from '@/hooks';
import { useTheme } from '@/theme';

import { SupplierFormSheet } from '../components/SupplierFormSheet';
import { useSuppliers } from '../hooks';
import { useFinanceMoney } from '../money';
import { useFinanceCaps } from '../useFinanceCaps';

type Tab = 'active' | 'debt' | 'archived';

/**
 * Route `/org-finance/[organizationId]/suppliers` — "الموردون"
 * (`suppliersPage`): "مورد جديد", what is owed to all suppliers, and one
 * record per supplier (phone or "لا يوجد رقم هاتف", purchases, balance).
 */
export default function SuppliersScreen() {
  const theme = useTheme();
  const { t } = useTranslation('finance');
  const money = useFinanceMoney();
  const tone = useTone('teal');
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const caps = useFinanceCaps(orgId);
  const [raw, setRaw] = useState('');
  const [tab, setTab] = useState<Tab>('active');
  const [adding, setAdding] = useState(false);
  const search = useDebouncedValue(raw, 300);
  const list = useSuppliers(
    orgId,
    { search, archived: tab === 'archived', withDebt: tab === 'debt' },
    caps.canViewSuppliers,
  );

  if (caps.ready && !caps.canViewSuppliers) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('suppliers.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  return (
    <SafeAreaScreen>
      <AppHeader title={t('suppliers.title')} showBack />
      <FlatList
        data={list.items}
        keyExtractor={(s) => s.id}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 10,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
            tintColor={tone.b}
            colors={[tone.b]}
          />
        }
        ListHeaderComponent={
          <View style={{ rowGap: 12, marginBottom: 3 }}>
            <SectionHero
              tone="teal"
              icon="business-outline"
              title={t('suppliers.title')}
              subtitle={t('suppliers.subtitle')}
            />
            {caps.canManageSuppliers ? (
              <Row>
                <DesignButton
                  tone="teal"
                  icon="add"
                  label={t('suppliers.newSupplier')}
                  onPress={() => setAdding(true)}
                  testID="suppliers-new"
                />
              </Row>
            ) : null}
            <AmountBanner
              tone="orange"
              label={t('suppliers.totalDebt')}
              amount={money(list.sum)}
              testID="suppliers-total-debt"
            />
            <SearchInput value={raw} onChangeText={setRaw} placeholder={t('suppliers.search')} />
            <Row gap="sm">
              {(['active', 'debt', 'archived'] as const).map((k) => (
                <FilterChip
                  key={k}
                  tone="teal"
                  label={t(`suppliers.tabs.${k}`)}
                  selected={tab === k}
                  onPress={() => setTab(k)}
                  testID={`suppliers-tab-${k}`}
                />
              ))}
            </Row>
            <SectionTitle>{t('suppliers.section')}</SectionTitle>
          </View>
        }
        renderItem={({ item }) => {
          const owes = item.balance !== '0';
          return (
            <RecordCard
              testID={`supplier-${item.id}`}
              tone="teal"
              icon="business-outline"
              title={item.name}
              caption={[
                item.phone ?? t('suppliers.noPhone'),
                t('suppliers.purchasesTotal', { amount: money(item.purchasesTotal) }),
              ].join(' · ')}
              amount={owes ? money(item.balance) : null}
              amountColor="danger"
              tag={
                item.archived
                  ? { label: t('suppliers.archivedTag'), tone: 'blue' }
                  : owes
                    ? { label: t('suppliers.owed'), tone: 'red' }
                    : { label: t('suppliers.settled'), tone: 'green' }
              }
              onPress={() => router.push(Routes.orgSupplier(orgId, item.id) as never)}
            />
          );
        }}
        ListEmptyComponent={
          list.isLoading || !caps.ready ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : (
            <EmptyBox icon="business-outline" text={t('suppliers.empty')} />
          )
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
        }}
      />
      <SupplierFormSheet visible={adding} onClose={() => setAdding(false)} organizationId={orgId} />
    </SafeAreaScreen>
  );
}
