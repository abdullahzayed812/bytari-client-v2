import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, View } from 'react-native';

import { DashSectionHead, DesignButton, INK, RecordCard } from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import {
  PaperBalance,
  PaperFrame,
  PaperHeader,
  PaperMeta,
  PaperSign,
  PaperTable,
  PaperTotal,
} from '../components/Paper';
import { ReturnSheet } from '../components/ReturnSheet';
import { useReceipt } from '../hooks';
import { groupDigits, useSalesMoney } from '../money';
import { usePaperOrg, usePaperTheme } from '../usePaperOrg';
import { useReceiptPrint } from '../useReceiptPrint';
import { useSalesCaps } from '../useSalesCaps';

/**
 * Route `/org-sales/[organizationId]/receipt?receiptId=` — "معاينة الوصل":
 * the paper receipt as issued (never edited), "طباعة / حفظ PDF" (A5),
 * "إرجاع مواد من الوصل", the debt still due on it and its returns.
 */
export default function ReceiptScreen() {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const money = useSalesMoney();
  const params = useLocalSearchParams<{
    organizationId: string;
    receiptId: string;
    action?: string;
  }>();
  const orgId = params.organizationId ?? '';
  const caps = useSalesCaps(orgId);
  const query = useReceipt(orgId, caps.canViewSales ? params.receiptId : undefined);
  const paperOrg = usePaperOrg(orgId);
  const paperTheme = usePaperTheme(orgId);
  const print = useReceiptPrint();
  const [returning, setReturning] = useState(false);
  useEffect(() => {
    if (params.action === 'return' && query.data && caps.canReturn) setReturning(true);
  }, [params.action, query.data, caps.canReturn]);

  if (caps.ready && !caps.canViewSales) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('receipt.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  const r = query.data;
  if (!r) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('receipt.title')} showBack />
        {query.error ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <Loading fill />
        )}
      </SafeAreaScreen>
    );
  }
  const customer = r.customerName ?? t('receipts.cashSale');
  const canReturnAny = caps.canReturn && r.lines.some((l) => l.returnableQuantity > 0);

  return (
    <SafeAreaScreen>
      <AppHeader title={t('receipts.receiptNo', { no: r.receiptNo })} showBack />
      <ScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 12,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />
        }
      >
        <PaperFrame theme={paperTheme}>
          <PaperHeader org={paperOrg} />
          <Row gap="sm" style={{ flexWrap: 'wrap' }}>
            <PaperMeta label={t('sale.receiptNo')}>{String(r.receiptNo)}</PaperMeta>
            <PaperMeta label={t('sale.date')}>{formatDate(r.saleDate)}</PaperMeta>
            <PaperMeta label={t('sale.customer')} wide>
              {customer}
            </PaperMeta>
          </Row>
          <PaperTable
            lines={r.lines.map((l) => ({
              key: l.id,
              name: l.name,
              sub:
                l.returnedQuantity > 0
                  ? t('clientItems.returned', { count: l.returnedQuantity })
                  : l.batchNo,
              quantity: String(l.quantity),
              price: l.unitPrice,
              total: l.lineTotal,
            }))}
          />
          <PaperTotal amount={r.total} testID="receipt-total" />
          <Row gap="sm" style={{ flexWrap: 'wrap' }}>
            <PaperBalance label={t('receipt.paidAtSale')} value={groupDigits(r.paidAmount)} />
            <PaperBalance label={t('receipt.remainingAtSale')} value={groupDigits(r.debtAmount)} />
            {r.dueDate ? (
              <View style={{ flexBasis: '100%' }}>
                <PaperBalance label={t('sale.dueDate')} value={formatDate(r.dueDate)} />
              </View>
            ) : null}
          </Row>
          {r.note ? (
            <Text style={{ fontSize: 12 }}>
              {t('sale.note')}: {r.note}
            </Text>
          ) : null}
          <PaperSign />
        </PaperFrame>
        <DesignButton
          tone="teal"
          icon="print-outline"
          label={t('receipt.print')}
          onPress={() =>
            void print({
              theme: paperTheme,
              org: paperOrg,
              receiptNo: r.receiptNo,
              saleDate: r.saleDate,
              customer,
              lines: r.lines,
              total: r.total,
              paidAmount: r.paidAmount,
              debtAmount: r.debtAmount,
              dueDate: r.dueDate,
              note: r.note,
            })
          }
          testID="receipt-print"
          style={{ alignSelf: 'stretch' }}
        />
        {canReturnAny ? (
          <DesignButton
            tone="pink"
            variant="outline"
            icon="return-down-back-outline"
            label={t('receipt.returnCta')}
            onPress={() => setReturning(true)}
            testID="receipt-return"
            style={{ alignSelf: 'stretch' }}
          />
        ) : null}
        <Text testID="receipt-debt-now" style={{ color: INK.muted, fontSize: 12 }}>
          {t('receipt.debtNow', { amount: money(r.remaining), returned: money(r.returnedTotal) })}
        </Text>
        <Text style={{ color: INK.muted, fontSize: 11 }}>
          {t('receipt.by', { name: r.createdByName })}
        </Text>
        {r.clientId && caps.canViewAccounts ? (
          <DesignButton
            tone="orange"
            variant="soft"
            icon="wallet-outline"
            label={t('tiles.debts')}
            onPress={() =>
              router.push(Routes.orgClientAccount(orgId, r.clientId as string) as never)
            }
          />
        ) : null}
        {r.returns.length > 0 ? (
          <>
            <DashSectionHead title={t('receipt.returnsHead')} />
            {r.returns.map((ret) => (
              <RecordCard
                key={ret.id}
                tone="pink"
                icon="return-down-back-outline"
                title={`${formatDate(ret.returnDate)} · ${ret.reason}`}
                caption={`${ret.lines.map((l) => `${l.name} × ${l.quantity}`).join('، ')}\n${t(
                  'returns.credit',
                  {
                    credit: money(ret.debtCredit),
                    refund: money(ret.refundAmount),
                  },
                )}`}
                amount={money(ret.total)}
                amountColor="danger"
              />
            ))}
          </>
        ) : null}
      </ScrollView>
      <ReturnSheet
        visible={returning}
        onClose={() => setReturning(false)}
        organizationId={orgId}
        receipt={r}
      />
    </SafeAreaScreen>
  );
}
