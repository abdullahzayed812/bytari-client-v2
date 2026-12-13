import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';

import { DesignButton, EmptyBox, FilterChip, SectionHero, useTone } from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { useDebouncedValue } from '@/hooks';
import { useTheme } from '@/theme';

import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { ItemCard } from '../components/ItemCard';
import { ScanSearch } from '../components/ScanSearch';
import { useInventoryItems } from '../hooks';
import { ITEM_TYPES, type ItemStatusFilter, type ItemType } from '../types';
import { useSalesCaps } from '../useSalesCaps';

/**
 * Route `/org-sales/[organizationId]/items` — "المواد والمخزون" (V36 / V47
 * `productsPage`): new item, search by name / barcode / company (or scan),
 * all / alerts / archived tabs, a type filter, and one stock row per item.
 */
export default function InventoryListScreen() {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const blue = useTone('blue');
  const params = useLocalSearchParams<{ organizationId: string; status?: string }>();
  const orgId = params.organizationId ?? '';
  const caps = useSalesCaps(orgId);
  const [status, setStatus] = useState<ItemStatusFilter>(
    params.status === 'alerts' || params.status === 'archived' ? params.status : 'active',
  );
  const [itemType, setItemType] = useState<ItemType | undefined>();
  const [raw, setRaw] = useState('');
  const [scanning, setScanning] = useState(false);
  const search = useDebouncedValue(raw, 300);
  const list = useInventoryItems(orgId, { search, status, itemType }, caps.canViewItems);
  const total = list.data?.pages[0]?.meta.total ?? 0;

  if (caps.ready && !caps.canViewItems) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('items.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }

  const tabs: { key: ItemStatusFilter; label: string }[] = [
    { key: 'active', label: t('items.all') },
    { key: 'alerts', label: t('items.alerts') },
    { key: 'archived', label: t('items.archived') },
  ];

  return (
    <SafeAreaScreen>
      <AppHeader title={t('items.title')} showBack />
      <FlatList
        data={list.items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 10,
          paddingBottom: theme.spacing.huge,
        }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
            tintColor={blue.b}
            colors={[blue.b]}
          />
        }
        ListHeaderComponent={
          <View style={{ rowGap: 12, marginBottom: 3 }}>
            <SectionHero
              tone="blue"
              icon="cube-outline"
              title={t('items.title')}
              subtitle={t('items.count', { count: total })}
            />
            {caps.canManageItems ? (
              <Row>
                <DesignButton
                  tone="blue"
                  icon="add"
                  label={t('items.newItem')}
                  onPress={() => router.push(Routes.orgItemNew(orgId) as never)}
                  testID="items-new"
                />
              </Row>
            ) : null}
            <ScanSearch
              value={raw}
              onChangeText={setRaw}
              placeholder={t('items.search')}
              onScan={() => setScanning(true)}
              testID="items-search"
            />
            <Row gap="sm">
              {tabs.map((tab) => (
                <FilterChip
                  key={tab.key}
                  tone="blue"
                  label={tab.label}
                  selected={status === tab.key}
                  onPress={() => setStatus(tab.key)}
                  testID={`items-tab-${tab.key}`}
                />
              ))}
            </Row>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <Row gap="sm">
                <FilterChip
                  tone="gray"
                  label={t('items.allTypes')}
                  selected={!itemType}
                  onPress={() => setItemType(undefined)}
                />
                {ITEM_TYPES.map((type) => (
                  <FilterChip
                    key={type}
                    tone="gray"
                    label={t(`itemTypes.${type}`)}
                    selected={itemType === type}
                    onPress={() => setItemType(itemType === type ? undefined : type)}
                  />
                ))}
              </Row>
            </ScrollView>
          </View>
        }
        renderItem={({ item }) => (
          <ItemCard
            item={item}
            onPress={() => router.push(Routes.orgItem(orgId, item.id) as never)}
            actions={
              caps.canSell && !item.archived && item.totalQuantity > 0
                ? [
                    {
                      label: t('items.sell'),
                      icon: 'add',
                      onPress: () =>
                        router.push(Routes.orgNewSale(orgId, { itemId: item.id }) as never),
                      testID: `item-sell-${item.id}`,
                    },
                  ]
                : undefined
            }
          />
        )}
        ListEmptyComponent={
          list.isLoading || !caps.ready ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : (
            <EmptyBox icon="cube-outline" text={t('items.empty')} />
          )
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
        }}
      />
      <BarcodeScannerModal
        visible={scanning}
        onClose={() => setScanning(false)}
        onScanned={(code) => {
          setScanning(false);
          setRaw(code);
        }}
      />
    </SafeAreaScreen>
  );
}
