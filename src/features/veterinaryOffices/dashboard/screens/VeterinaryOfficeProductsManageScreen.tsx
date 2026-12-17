import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';

import { DesignButton } from '@/components/designKit';
import {
  Alert,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  Loading,
  useToast,
} from '@/components/feedback';
import { SearchInput, SegmentedControl } from '@/components/forms';
import { useResponsiveGrid } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { orgCapabilities, useOrganization } from '@/features/organizations';
import { useCapabilities, useDebouncedValue } from '@/hooks';
import { useTheme } from '@/theme';

import type { VeterinaryOfficeProduct } from '../../types';
import { veterinaryOfficeErrorMessage } from '../../validation/schemas';
import { VeterinaryOfficeDashboardShell, VeterinaryOfficeProductManageCard } from '../components';
import {
  useDeleteVeterinaryOfficeProduct,
  useUpdateVeterinaryOfficeProduct,
  useVeterinaryOfficeProducts,
} from '../hooks';

/** Narrowest product card before a row drops a column (wide screens only). */
const MIN_CARD_WIDTH = 160;
const GRID_GAP = 12;

/**
 * Route `/vet-office-dashboard/[organizationId]/products` — "عرض كل المنتجات":
 * the office's public product CATALOGUE (separate from the office's own
 * materials / stock): search, "إضافة منتج", and the shown / hidden lists —
 * a hidden product stays here (المخفية) and can be shown again; only shown
 * products appear on the office profile. `?view=hidden` opens the hidden list.
 */
export default function VeterinaryOfficeProductsManageScreen() {
  const theme = useTheme();
  const { t } = useTranslation('veterinaryOfficeDashboard');
  const { t: tOffice } = useTranslation('veterinaryOffices');
  const toast = useToast();
  const { organizationId, view: initialView } = useLocalSearchParams<{
    organizationId: string;
    view?: string;
  }>();
  const orgId = organizationId ?? '';
  const { isAdmin } = useCapabilities();

  const org = useOrganization(orgId);
  const canOperate =
    org.data?.status === 'ACTIVE' && org.data?.details.subscriptionStatus === 'ACTIVE';
  const caps = orgCapabilities(org.data?.myRole, isAdmin, org.data?.myPermissions);
  const canManage = canOperate && caps.canManageStoreProducts;

  const [view, setView] = useState<'shown' | 'hidden'>(
    initialView === 'hidden' ? 'hidden' : 'shown',
  );
  const hidden = view === 'hidden';
  const [rawSearch, setRawSearch] = useState('');
  const search = useDebouncedValue(rawSearch);
  const q = useVeterinaryOfficeProducts(orgId, { search, status: 'ACTIVE', hidden });
  // The other list's size for its tab label (a cheap first page).
  const other = useVeterinaryOfficeProducts(orgId, {
    status: 'ACTIVE',
    hidden: !hidden,
    pageSize: 1,
  });
  const shownTotal = hidden ? other.total : q.total;
  const hiddenTotal = hidden ? q.total : other.total;
  const update = useUpdateVeterinaryOfficeProduct(orgId);
  const del = useDeleteVeterinaryOfficeProduct(orgId);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // 3 cards per row on a phone (the design); more on a tablet / desktop
  // column, measured from the list itself.
  const grid = useResponsiveGrid({
    minCell: MIN_CARD_WIDTH,
    gap: GRID_GAP,
    padding: theme.screenPadding,
    min: 3,
    max: 6,
  });
  const cardWidth = grid.cellWidth;

  const onToggleHidden = (product: VeterinaryOfficeProduct) => {
    const nextHidden = !product.isHidden;
    update.mutate(
      { productId: product.id, body: { isHidden: nextHidden } },
      {
        onSuccess: () =>
          toast.show({
            tone: 'success',
            message: nextHidden ? t('products.hideSuccess') : t('hiddenProducts.showSuccess'),
          }),
        onError: (error) =>
          toast.show({ tone: 'danger', message: veterinaryOfficeErrorMessage(error, tOffice) }),
      },
    );
  };

  const onConfirmDelete = () => {
    if (!confirmDeleteId) return;
    const productId = confirmDeleteId;
    setConfirmDeleteId(null);
    del.mutate(
      { productId },
      {
        onSuccess: () => toast.show({ tone: 'success', message: t('products.deleteSuccess') }),
        onError: (error) =>
          toast.show({ tone: 'danger', message: veterinaryOfficeErrorMessage(error, tOffice) }),
      },
    );
  };

  return (
    <VeterinaryOfficeDashboardShell organizationId={orgId} active="home">
      <AppHeader title={t('products.title')} showBack />

      <View
        style={{
          paddingHorizontal: theme.screenPadding,
          paddingBottom: theme.spacing.md,
          rowGap: theme.spacing.md,
        }}
      >
        {canOperate ? null : <Alert tone="warning" message={t('status.actionsDisabledNotice')} />}
        {/* The design's products head: search + "إضافة منتج" on one row. */}
        <View style={{ flexDirection: 'row', columnGap: 8, alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <SearchInput
              value={rawSearch}
              onChangeText={setRawSearch}
              onClear={() => setRawSearch('')}
              placeholder={
                hidden ? t('hiddenProducts.searchPlaceholder') : t('products.searchPlaceholder')
              }
              accessibilityLabel={t('products.searchPlaceholder')}
              fieldStyle={{
                borderRadius: 15,
                minHeight: 46,
                borderColor: '#e4ebe7',
                backgroundColor: '#fff',
              }}
            />
          </View>
          {canManage ? (
            <DesignButton
              tone="green"
              icon="add"
              label={t('home.addProductCta')}
              onPress={() => router.push(Routes.organizationOfficeProductCreate(orgId))}
              style={{ flex: 0, minHeight: 46, minWidth: 124 }}
              testID="office-products-add"
            />
          ) : null}
        </View>
        <SegmentedControl
          value={view}
          onChange={setView}
          options={[
            { value: 'shown', label: t('products.shownTab', { count: shownTotal }) },
            { value: 'hidden', label: t('products.hiddenTab', { count: hiddenTotal }) },
          ]}
        />
      </View>

      {q.isLoading ? (
        <View style={{ paddingHorizontal: theme.screenPadding }}>
          <Loading />
        </View>
      ) : q.isError ? (
        <View style={{ paddingHorizontal: theme.screenPadding }}>
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        </View>
      ) : (
        <FlatList
          data={q.products}
          keyExtractor={(p) => p.id}
          // numColumns cannot change on a mounted FlatList — remount per count.
          key={`grid-${grid.columns}`}
          onLayout={grid.onLayout}
          numColumns={grid.columns}
          columnWrapperStyle={{ columnGap: GRID_GAP }}
          ItemSeparatorComponent={() => <View style={{ height: theme.spacing.md }} />}
          contentContainerStyle={{
            paddingHorizontal: theme.screenPadding,
            paddingBottom: theme.spacing.huge,
            flexGrow: 1,
          }}
          ListHeaderComponent={
            q.total > 0 ? (
              <Caption style={{ paddingBottom: theme.spacing.sm }}>
                {hidden
                  ? t('hiddenProducts.count', { count: q.total })
                  : t('products.count', { count: q.total })}
              </Caption>
            ) : null
          }
          ListEmptyComponent={
            <EmptyState
              icon={hidden ? 'eye-off-outline' : 'cube-outline'}
              title={
                search
                  ? t('products.emptyFiltered')
                  : hidden
                    ? t('hiddenProducts.empty')
                    : t('products.empty')
              }
              message={
                search
                  ? undefined
                  : hidden
                    ? t('hiddenProducts.emptyHint')
                    : t('products.emptyHint')
              }
              actionLabel={canManage && !search && !hidden ? t('home.addProductCta') : undefined}
              onAction={
                canManage && !search && !hidden
                  ? () => router.push(Routes.organizationOfficeProductCreate(orgId))
                  : undefined
              }
            />
          }
          ListFooterComponent={
            q.isFetchingNextPage ? <Loading label={t('products.loadingMore')} /> : null
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
          }}
          renderItem={({ item }) => (
            <VeterinaryOfficeProductManageCard
              product={item}
              width={cardWidth}
              onPress={() => router.push(Routes.organizationOfficeProduct(orgId, item.id))}
              onEdit={() => router.push(Routes.organizationOfficeProductEdit(orgId, item.id))}
              onDelete={() => setConfirmDeleteId(item.id)}
              onToggleHidden={() => onToggleHidden(item)}
              readOnly={!canManage}
            />
          )}
        />
      )}

      <ConfirmationDialog
        visible={confirmDeleteId != null}
        title={t('products.deleteConfirmTitle')}
        message={t('products.deleteConfirmBody')}
        confirmLabel={t('products.deleteConfirmCta')}
        cancelLabel={t('products.cancel')}
        destructive
        loading={del.isPending}
        onConfirm={onConfirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </VeterinaryOfficeDashboardShell>
  );
}
