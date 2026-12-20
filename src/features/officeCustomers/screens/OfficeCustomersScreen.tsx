import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';

import { Button, IconButton } from '@/components/actions';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useAccountCaps } from '@/features/clientAccounts';
import { StatCard } from '@/features/clientAccounts/components';
import { ClientCard } from '@/features/clinicClients/components';
import type { ClinicClientSectionKey } from '@/features/clinicClients/types';
import { orgCapabilities } from '@/features/organizations';
import { isOpenForSale } from '@/features/sales/clientSale';
import { SellButton } from '@/features/sales/components/SellButton';
import { useCapabilities, useDebouncedValue } from '@/hooks';
import { useTheme } from '@/theme';

import { CustomerFormSheet } from '../components';
import { useOfficeCustomerCounts, useOfficeCustomers } from '../hooks';
import { canOpenOfficeSection } from '../sections';

/**
 * Route `/office-customers/[organizationId]` (`?archived=1` for the archive) —
 * V47 "الزبائن": totals, search, "إضافة زبون", the archived list, and
 * expandable customer cards with shortcut tiles + "إظهار المزيد".
 */
export default function OfficeCustomersScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const { t: tc } = useTranslation('clinicClients');
  const params = useLocalSearchParams<{ organizationId: string; archived?: string }>();
  const orgId = params.organizationId ?? '';
  const archived = params.archived === '1';
  const { isAdmin } = useCapabilities();
  const acc = useAccountCaps(orgId);
  const caps = orgCapabilities(acc.org.data?.myRole, isAdmin, acc.org.data?.myPermissions);
  const canView = acc.ready && caps.canViewOfficeCustomers;
  const [raw, setRaw] = useState('');
  const search = useDebouncedValue(raw, 300);
  const list = useOfficeCustomers(orgId, { archived, search, enabled: canView });
  const counts = useOfficeCustomerCounts(orgId, canView);
  const [adding, setAdding] = useState(false);

  const title = archived ? t('customers.archivedTitle') : t('customers.title');
  if (acc.ready && !caps.canViewOfficeCustomers) {
    return (
      <SafeAreaScreen>
        <AppHeader title={title} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  const tileCaps = {
    canViewAccounts: acc.canView,
    canPay: acc.canPay,
    canViewSales: caps.canViewSales,
  };
  const onSection = (clientId: string, key: ClinicClientSectionKey) => {
    if (key === 'debt') router.push(Routes.orgClientAccount(orgId, clientId) as never);
    else if (key === 'finpay')
      router.push(Routes.orgClientAccount(orgId, clientId, 'pay') as never);
    else if (key === 'finstatement')
      router.push(Routes.orgClientStatement(orgId, clientId) as never);
    else if (key === 'finitems') router.push(Routes.orgClientItems(orgId, clientId) as never);
    else if (key === 'finreceipts') router.push(Routes.orgReceipts(orgId, clientId) as never);
    else router.push(Routes.officeCustomerDetail(orgId, clientId) as never);
  };

  return (
    <SafeAreaScreen>
      <AppHeader
        title={title}
        showBack
        right={
          caps.canManageOfficeCustomers ? (
            <IconButton
              icon="options-outline"
              testID="customers-customize"
              accessibilityLabel={tc('settings.general', { what: t('customers.title') })}
              onPress={() => router.push(Routes.officeCustomerSettings(orgId) as never)}
            />
          ) : undefined
        }
      />
      <FlatList
        data={list.customers}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: theme.spacing.sm,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={list.isRefetching}
            onRefresh={() => {
              void list.refetch();
              void counts.refetch();
            }}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        ListHeaderComponent={
          <View style={{ rowGap: theme.spacing.md, marginBottom: theme.spacing.sm }}>
            {!archived ? (
              <Row gap="sm">
                <StatCard
                  label={t('customers.total')}
                  value={String(counts.data?.active ?? 0)}
                  testID="customers-total"
                />
                <StatCard
                  label={t('customers.linked')}
                  value={String(counts.data?.linked ?? 0)}
                  testID="customers-linked"
                />
              </Row>
            ) : null}
            <SearchInput value={raw} onChangeText={setRaw} placeholder={t('customers.search')} />
            {!archived && caps.canManageOfficeCustomers ? (
              <Button
                label={t('customers.add')}
                leftIcon="person-add-outline"
                onPress={() => setAdding(true)}
                testID="customers-add"
              />
            ) : null}
            {!archived ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(Routes.officeCustomers(orgId, true) as never)}
              >
                <Text variant="label" color="primary">
                  {t('customers.archivedList', { count: counts.data?.archived ?? 0 })}
                </Text>
              </Pressable>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <ClientCard
            client={item}
            tag={item.customerType ? t(`customers.types.${item.customerType}`) : null}
            canOpen={(key) => canOpenOfficeSection(key, tileCaps)}
            onOpen={() => router.push(Routes.officeCustomerDetail(orgId, item.id) as never)}
            onSection={(key) => onSection(item.id, key)}
            action={
              caps.canCreateSale && isOpenForSale(item) ? (
                <SellButton
                  organizationId={orgId}
                  clientId={item.id}
                  clientName={item.displayName}
                  style={{ alignSelf: 'stretch' }}
                />
              ) : null
            }
          />
        )}
        ListEmptyComponent={
          list.isLoading || !acc.ready ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : (
            <EmptyState
              icon="people-outline"
              title={archived ? t('customers.emptyArchived') : t('customers.empty')}
              message={archived ? undefined : t('customers.emptyHint')}
            />
          )
        }
        ListFooterComponent={list.isFetchingNextPage ? <Caption>…</Caption> : null}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
        }}
      />
      <CustomerFormSheet
        visible={adding}
        onClose={() => setAdding(false)}
        organizationId={orgId}
        onSaved={(c) => router.push(Routes.officeCustomerDetail(orgId, c.id) as never)}
      />
    </SafeAreaScreen>
  );
}
