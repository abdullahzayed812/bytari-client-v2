import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import { Button, IconButton } from '@/components/actions';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SearchInput, SegmentedControl } from '@/components/forms';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useClinicDashboard } from '@/features/clinicDashboard/hooks';
import { isOpenForSale } from '@/features/sales/clientSale';
import { SellButton } from '@/features/sales/components/SellButton';
import { useSalesCaps } from '@/features/sales/useSalesCaps';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import { AddClientSheet, BreederFormSheet, ClientCard, ContactSheet } from '../components';
import { SALES_SECTIONS } from '../constants';
import { useClinicClients } from '../hooks';
import { isRecordSection, recordAccess } from '../recordAccess';
import type { ClinicClient, ClinicClientKind, ClinicClientSectionKey } from '../types';

/**
 * Route `/clinic-dashboard/[organizationId]/clients?kind=BREEDER|FIELD` —
 * V36 "قسم المربين" / "قسم الحقول": search, total, add, expandable cards and
 * the archived view.
 */
export default function ClinicClientsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const params = useLocalSearchParams<{ organizationId: string; kind?: string }>();
  const orgId = params.organizationId ?? '';
  const kind: ClinicClientKind = params.kind === 'FIELD' ? 'FIELD' : 'BREEDER';

  const [search, setSearch] = useState('');
  const [view, setView] = useState<'active' | 'archived'>('active');
  const [adding, setAdding] = useState(false);
  const [manual, setManual] = useState(false);
  const [contact, setContact] = useState<ClinicClient | null>(null);

  const perms = useClinicDashboard(orgId).data?.permissions;
  const canManage = Boolean(perms?.canManageClients);
  const list = useClinicClients(orgId, { kind, archived: view === 'archived', search });
  const archivedCount = useClinicClients(orgId, { kind, archived: true }).total;

  const denied = list.error instanceof ApiError && [400, 403, 404].includes(list.error.status);
  const k = `kinds.${kind}` as const;

  const onSection = (client: ClinicClient, key: ClinicClientSectionKey) => {
    if (key === 'contact') setContact(client);
    else if (key === 'finitems') router.push(Routes.orgClientItems(orgId, client.id) as never);
    else if (key === 'finreceipts') router.push(Routes.orgReceipts(orgId, client.id) as never);
    else if (isRecordSection(key))
      router.push(Routes.clinicClientRecords(orgId, client.id, key) as never);
    else router.push(Routes.clinicClientDetail(orgId, client.id) as never);
  };
  const sales = useSalesCaps(orgId);
  const canOpen = (key: ClinicClientSectionKey): boolean =>
    SALES_SECTIONS.has(key)
      ? sales.canViewSales
      : !isRecordSection(key) || recordAccess(perms, key).read;

  return (
    <SafeAreaScreen>
      <AppHeader
        title={t(`${k}.title`)}
        showBack
        right={
          canManage ? (
            <IconButton
              icon="options-outline"
              accessibilityLabel={t('settings.general', { what: t(`${k}.title`) })}
              onPress={() => router.push(Routes.clinicClientSettings(orgId, kind) as never)}
            />
          ) : undefined
        }
      />
      {denied ? (
        <EmptyState icon="lock-closed-outline" title={t(`${k}.empty`)} />
      ) : (
        <FlatList
          data={list.clients}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{
            padding: theme.screenPadding,
            rowGap: theme.spacing.md,
            paddingBottom: theme.spacing.huge,
          }}
          refreshControl={
            <RefreshControl
              refreshing={list.isRefetching && !list.isFetchingNextPage}
              onRefresh={() => void list.refetch()}
              tintColor={theme.colors.primary}
              colors={[theme.colors.primary]}
            />
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
          }}
          ListHeaderComponent={
            <View style={{ rowGap: theme.spacing.md }}>
              <Row justify="space-between" align="center">
                <View>
                  <Text variant="bodyStrong">{t(`${k}.list`)}</Text>
                  <Caption>
                    {t(`${k}.total`)}: {view === 'active' ? list.total : '—'}
                  </Caption>
                </View>
                {canManage ? (
                  <Button
                    size="sm"
                    label={t(`${k}.add`)}
                    leftIcon="add"
                    onPress={() => setAdding(true)}
                  />
                ) : null}
              </Row>
              <SearchInput
                placeholder={t(`${k}.searchPlaceholder`)}
                value={search}
                onChangeText={setSearch}
                onClear={() => setSearch('')}
              />
              <SegmentedControl
                value={view}
                onChange={setView}
                options={[
                  { value: 'active', label: t(`${k}.list`) },
                  { value: 'archived', label: t(`${k}.archived`, { count: archivedCount }) },
                ]}
              />
            </View>
          }
          ListEmptyComponent={
            list.isLoading ? (
              <Loading />
            ) : list.error ? (
              <ErrorState error={list.error} onRetry={() => void list.refetch()} />
            ) : (
              <EmptyState
                icon={kind === 'FIELD' ? 'leaf-outline' : 'people-outline'}
                title={view === 'archived' ? t('archivedEmpty') : t(`${k}.empty`)}
                message={view === 'archived' ? undefined : t(`${k}.emptyHint`)}
              />
            )
          }
          ListFooterComponent={list.isFetchingNextPage ? <Loading /> : null}
          renderItem={({ item }) => (
            <ClientCard
              client={item}
              onOpen={() => router.push(Routes.clinicClientDetail(orgId, item.id) as never)}
              onSection={(key) => onSection(item, key)}
              canOpen={canOpen}
              action={
                sales.canSell && isOpenForSale(item) ? (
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
        />
      )}

      <AddClientSheet
        visible={adding}
        onClose={() => setAdding(false)}
        organizationId={orgId}
        kind={kind}
        onManual={() => setManual(true)}
      />
      <BreederFormSheet visible={manual} onClose={() => setManual(false)} organizationId={orgId} />
      {contact ? (
        <ContactSheet
          visible
          onClose={() => setContact(null)}
          organizationId={orgId}
          phone={contact.phone}
          targetUserId={contact.contactUserId}
          chatAvailable={Boolean(contact.contactUserId)}
        />
      ) : null}
    </SafeAreaScreen>
  );
}
