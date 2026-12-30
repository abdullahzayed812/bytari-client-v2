import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import { DesignButton, EmptyBox, RecordCard } from '@/components/designKit';
import { ErrorState, Loading } from '@/components/feedback';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { useAuth } from '@/features/auth';
import { useMyClinicRelation } from '@/features/clinicClients/hooks';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import {
  PaperBalance,
  PaperBalances,
  PaperFrame,
  PaperHeader,
  PaperMeta,
  PaperMetaBox,
  PaperSign,
  PaperTable,
  PaperTotal,
} from '../components/Paper';
import { useMyReceipts } from '../hooks';
import { groupDigits, isZero, useSalesMoneyIn } from '../money';
import type { ViewerReceipt } from '../types';
import { useReceiptPrint } from '../useReceiptPrint';

/**
 * Route `/my-accounts/[relationId]/receipts` — the client's own "الوصولات"
 * with one clinic / office (V17 / V18 / V12): each receipt opens as the
 * paper the seller issued, printable. No cost, no staff names.
 */
export default function MyReceiptsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const money = useSalesMoneyIn();
  const { relationId } = useLocalSearchParams<{ relationId: string }>();
  const rel = useMyClinicRelation(relationId);
  const list = useMyReceipts(relationId ?? '');
  const print = useReceiptPrint();
  const me = useAuth().user;
  const myName = me ? `${me.firstName ?? ''} ${me.lastName ?? ''}`.trim() : '';
  const [open, setOpen] = useState<string | null>(null);
  const org = rel.data?.clinic
    ? {
        name: rel.data.clinic.name,
        address: rel.data.clinic.address,
        phone: rel.data.clinic.phone,
        logoUrl: rel.data.clinic.logoUrl,
      }
    : { name: '' };

  const paper = (r: ViewerReceipt) => (
    <View style={{ rowGap: 10 }}>
      <PaperFrame theme={list.paper}>
        <PaperHeader org={org} />
        <PaperMetaBox>
          <PaperMeta label={t('sale.receiptNo')}>{String(r.receiptNo)}</PaperMeta>
          <PaperMeta label={t('sale.date')}>{formatDate(r.saleDate)}</PaperMeta>
        </PaperMetaBox>
        <PaperTable
          lines={r.lines.map((l, i) => ({
            key: `${r.id}-${i}`,
            name: l.name,
            sub:
              l.returnedQuantity > 0
                ? t('clientItems.returned', { count: l.returnedQuantity })
                : null,
            quantity: String(l.quantity),
            price: l.unitPrice,
            total: l.lineTotal,
          }))}
          minRows={3}
        />
        <PaperTotal amount={r.total} currency={r.currency} />
        <PaperBalances>
          <PaperBalance label={t('receipt.paidAtSale')} value={groupDigits(r.paidAmount)} />
          <PaperBalance label={t('receipt.remainingAtSale')} value={groupDigits(r.debtAmount)} />
          {r.dueDate ? (
            <PaperBalance label={t('sale.dueDate')} value={formatDate(r.dueDate)} wide />
          ) : null}
        </PaperBalances>
        <PaperSign />
      </PaperFrame>
      <DesignButton
        tone="teal"
        icon="print-outline"
        label={t('receipt.print')}
        onPress={() =>
          void print({
            theme: list.paper,
            org,
            receiptNo: r.receiptNo,
            saleDate: r.saleDate,
            customer: myName,
            lines: r.lines,
            total: r.total,
            paidAmount: r.paidAmount,
            debtAmount: r.debtAmount,
            dueDate: r.dueDate,
            note: null,
            currency: r.currency,
            voidedLabel: r.voidedAt ? t('receipts.voided') : null,
          })
        }
        style={{ alignSelf: 'stretch' }}
      />
    </View>
  );

  return (
    <SafeAreaScreen>
      <AppHeader title={rel.data?.clinic.name ?? t('viewer.title')} showBack />
      <FlatList
        data={list.items}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 10,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} />
        }
        renderItem={({ item }) => {
          const owes = !isZero(item.remaining);
          const voided = Boolean(item.voidedAt);
          return (
            <View style={{ rowGap: 8 }}>
              <RecordCard
                testID={`my-receipt-${item.receiptNo}`}
                tone="purple"
                icon="receipt-outline"
                title={t('receipts.receiptNo', { no: item.receiptNo })}
                caption={[
                  formatDate(item.saleDate),
                  owes
                    ? t('receipts.remaining', { amount: money(item.remaining, item.currency) })
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                amount={money(item.total, item.currency)}
                amountColor="ink"
                struck={voided}
                tag={
                  voided
                    ? { label: t('receipts.voided'), tone: 'red' }
                    : owes
                      ? { label: t('sale.credit'), tone: 'red' }
                      : { label: t('receipts.paidFull'), tone: 'green' }
                }
                onPress={() => setOpen(open === item.id ? null : item.id)}
              />
              {open === item.id ? paper(item) : null}
            </View>
          );
        }}
        ListEmptyComponent={
          list.isLoading ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : (
            <EmptyBox icon="receipt-outline" text={t('viewer.empty')} />
          )
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
        }}
      />
    </SafeAreaScreen>
  );
}
