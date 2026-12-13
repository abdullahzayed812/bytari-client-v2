import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, RefreshControl, ScrollView, View } from 'react-native';

import {
  AmountBanner,
  DashSectionHead,
  DesignButton,
  EmptyBox,
  INK,
  Notice,
  RecordCard,
  Tag,
  useTone,
} from '@/components/designKit';
import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  Loading,
  useToast,
} from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { AddBatchSheet, CorrectStockSheet } from '../components/BatchSheets';
import { salesErrorMessage } from '../errors';
import { useInventoryItem, useSalesMutations } from '../hooks';
import { useSalesMoney } from '../money';
import type { Batch, Movement } from '../types';
import { useSalesCaps } from '../useSalesCaps';

/**
 * Route `/org-sales/[organizationId]/items/[itemId]` — one item: photo, type,
 * total stock, its batches (each with "تصحيح الكمية" for
 * `inventory.stock.adjust`), "تشغيلة جديدة", edit / sell, archive ↔ restore,
 * permanent delete (archived only, `inventory.item.delete`), and the
 * movement history (opening, batches, sales, returns, corrections).
 */
export default function ItemDetailScreen() {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const { t: tc } = useTranslation('common');
  const money = useSalesMoney();
  const toast = useToast();
  const blue = useTone('blue');
  const { organizationId, itemId } = useLocalSearchParams<{
    organizationId: string;
    itemId: string;
  }>();
  const orgId = organizationId ?? '';
  const caps = useSalesCaps(orgId);
  const query = useInventoryItem(orgId, caps.canViewItems ? itemId : undefined);
  const m = useSalesMutations(orgId);
  const [adding, setAdding] = useState(false);
  const [correcting, setCorrecting] = useState<Batch | null>(null);
  const [confirm, setConfirm] = useState<'archive' | 'remove' | null>(null);

  if (caps.ready && !caps.canViewItems) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('detail.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  const item = query.data;
  if (!item) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('detail.title')} showBack />
        {query.error ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <Loading fill />
        )}
      </SafeAreaScreen>
    );
  }

  const fail = (e: unknown) => toast.show({ tone: 'danger', message: salesErrorMessage(e) });
  const movementTitle = (mv: Movement) => t(`detail.kinds.${mv.kind}`, { no: mv.receiptNo ?? '' });
  const details = [
    item.activeIngredient,
    item.concentration,
    item.packageSize,
    item.company,
    item.barcode,
  ].filter(Boolean);

  return (
    <SafeAreaScreen>
      <AppHeader title={item.name} showBack />
      <ScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 12,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={blue.b}
            colors={[blue.b]}
          />
        }
      >
        {item.archived ? <Notice text={t('detail.archivedBanner')} icon="archive-outline" /> : null}
        <Row gap="md" style={{ alignItems: 'center' }}>
          {item.imageUrl ? (
            <Image
              source={{ uri: item.imageUrl }}
              style={{ width: 72, height: 72, borderRadius: 16 }}
              resizeMode="cover"
            />
          ) : null}
          <View style={{ flex: 1, rowGap: 4 }}>
            <Text weight="bold" style={{ fontSize: 17 }}>
              {item.name}
            </Text>
            <Row gap="sm" style={{ flexWrap: 'wrap' }}>
              <Tag label={t(`itemTypes.${item.itemType}`)} tone="blue" />
              {item.lowStock ? (
                <Tag
                  label={item.outOfStock ? t('items.outOfStock') : t('items.lowStock')}
                  tone={item.outOfStock ? 'red' : 'orange'}
                />
              ) : null}
              {item.expiringSoon ? <Tag label={t('items.expiringSoon')} tone="orange" /> : null}
            </Row>
            {details.length ? (
              <Text style={{ color: INK.muted, fontSize: 12 }}>{details.join(' · ')}</Text>
            ) : null}
          </View>
        </Row>
        <AmountBanner
          tone="blue"
          label={t('detail.total')}
          amount={`${item.totalQuantity} ${item.unit}`}
          sub={`${t('items.salePrice')}: ${money(item.salePrice)}${
            item.purchasePrice != null
              ? ` · ${t('items.cost', { amount: money(item.purchasePrice) })}`
              : ''
          }`}
          testID="item-total"
        />
        <Row gap="sm" style={{ flexWrap: 'wrap', rowGap: 8 }}>
          {caps.canSell && !item.archived && item.totalQuantity > 0 ? (
            <DesignButton
              tone="green"
              icon="cart-outline"
              label={t('items.sell')}
              onPress={() => router.push(Routes.orgNewSale(orgId, { itemId: item.id }) as never)}
              testID="item-sell"
            />
          ) : null}
          {caps.canManageItems && !item.archived ? (
            <>
              <DesignButton
                tone="blue"
                icon="add"
                label={t('detail.newBatch')}
                onPress={() => setAdding(true)}
                testID="item-add-batch"
              />
              <DesignButton
                tone="blue"
                variant="soft"
                icon="create-outline"
                label={t('detail.edit')}
                onPress={() => router.push(Routes.orgItemEdit(orgId, item.id) as never)}
                testID="item-edit"
              />
              <DesignButton
                tone="orange"
                variant="soft"
                icon="archive-outline"
                label={t('detail.archive')}
                onPress={() => setConfirm('archive')}
                testID="item-archive"
              />
            </>
          ) : null}
          {caps.canManageItems && item.archived ? (
            <DesignButton
              tone="green"
              variant="soft"
              icon="refresh"
              label={t('detail.restore')}
              loading={m.restore.isPending}
              onPress={() => m.restore.mutate(item.id, { onError: fail })}
              testID="item-restore"
            />
          ) : null}
          {caps.canDeleteItems && item.archived ? (
            <DesignButton
              tone="red"
              variant="soft"
              icon="trash-outline"
              label={t('detail.remove')}
              onPress={() => setConfirm('remove')}
              testID="item-remove"
            />
          ) : null}
        </Row>

        <DashSectionHead title={t('detail.batches')} />
        {item.batches.length === 0 ? (
          <EmptyBox icon="layers-outline" text={t('detail.noBatches')} />
        ) : (
          item.batches.map((b) => (
            <RecordCard
              key={b.id}
              testID={`batch-${b.id}`}
              tone={b.expired ? 'red' : b.expiringSoon ? 'orange' : 'blue'}
              icon="layers-outline"
              title={b.batchNo || t('detail.noBatchNo')}
              caption={b.expiryDate ? formatDate(b.expiryDate) : t('detail.noExpiry')}
              amount={t('detail.batchQty', { count: b.quantity })}
              amountColor={b.quantity === 0 ? 'danger' : 'ink'}
              tag={
                b.expired
                  ? { label: t('items.expired'), tone: 'red' }
                  : b.expiringSoon
                    ? { label: t('items.expiringSoon'), tone: 'orange' }
                    : null
              }
              onPress={caps.canAdjustStock && !item.archived ? () => setCorrecting(b) : undefined}
            />
          ))
        )}
        {caps.canAdjustStock && item.batches.length > 0 && !item.archived ? (
          <Text style={{ color: INK.muted, fontSize: 11 }}>{t('detail.correctHint')}</Text>
        ) : null}

        <DashSectionHead title={t('detail.movements')} />
        {item.movements.length === 0 ? (
          <EmptyBox icon="swap-vertical-outline" text={t('detail.noMovements')} />
        ) : (
          item.movements.map((mv) => (
            <RecordCard
              key={mv.id}
              tone={mv.quantityDelta < 0 ? 'pink' : 'green'}
              icon={mv.quantityDelta < 0 ? 'arrow-up-outline' : 'arrow-down-outline'}
              title={movementTitle(mv)}
              caption={[
                formatDate(mv.createdAt),
                mv.batchNo,
                t('detail.balanceAfter', { count: mv.balanceAfter }),
                mv.note,
                mv.createdByName,
              ]
                .filter(Boolean)
                .join(' · ')}
              amount={mv.quantityDelta > 0 ? `+${mv.quantityDelta}` : String(mv.quantityDelta)}
              amountColor={mv.quantityDelta < 0 ? 'danger' : 'good'}
              onPress={
                mv.receiptId && caps.canViewSales
                  ? () => router.push(Routes.orgReceipt(orgId, mv.receiptId as string) as never)
                  : undefined
              }
            />
          ))
        )}
      </ScrollView>
      <AddBatchSheet
        visible={adding}
        onClose={() => setAdding(false)}
        organizationId={orgId}
        itemId={item.id}
      />
      <CorrectStockSheet
        visible={correcting != null}
        onClose={() => setCorrecting(null)}
        organizationId={orgId}
        itemId={item.id}
        batch={correcting}
      />
      <ConfirmationDialog
        visible={confirm != null}
        title={confirm === 'remove' ? t('detail.removeTitle') : t('detail.archiveTitle')}
        message={confirm === 'remove' ? t('detail.removeBody') : t('detail.archiveBody')}
        confirmLabel={confirm === 'remove' ? t('detail.remove') : t('detail.archive')}
        cancelLabel={tc('actions.cancel')}
        destructive
        loading={m.archive.isPending || m.remove.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm === 'remove') {
            m.remove.mutate(item.id, {
              onSuccess: () => {
                setConfirm(null);
                router.back();
              },
              onError: (e) => {
                setConfirm(null);
                fail(e);
              },
            });
          } else {
            m.archive.mutate(item.id, {
              onSuccess: () => setConfirm(null),
              onError: (e) => {
                setConfirm(null);
                fail(e);
              },
            });
          }
        }}
      />
    </SafeAreaScreen>
  );
}
