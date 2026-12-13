import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, View } from 'react-native';

import {
  AmountBanner,
  DesignButton,
  INK,
  RecordCard,
  SectionTitle,
  TotalsBox,
} from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { PurchaseReturnSheet } from '../components/PurchaseReturnSheet';
import { usePurchase } from '../hooks';
import { useFinanceMoney } from '../money';
import { useFinanceCaps } from '../useFinanceCaps';

/**
 * Route `/org-finance/[organizationId]/purchase?purchaseId=` — "تفاصيل الشراء"
 * (`purchaseDetail`): supplier, lines (batch, expiry, cost), totals, the
 * supplier's current balance, the returns and "إرجاع مواد للمورد".
 */
export default function PurchaseScreen() {
  const theme = useTheme();
  const { t } = useTranslation('finance');
  const money = useFinanceMoney();
  const params = useLocalSearchParams<{ organizationId: string; purchaseId: string }>();
  const orgId = params.organizationId ?? '';
  const caps = useFinanceCaps(orgId);
  const q = usePurchase(orgId, caps.canViewPurchases ? params.purchaseId : undefined);
  const [returning, setReturning] = useState(false);

  if (caps.ready && !caps.canViewPurchases) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('purchase.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  if (!caps.ready || q.isLoading) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('purchase.title')} showBack />
        <Loading />
      </SafeAreaScreen>
    );
  }
  if (q.error || !q.data) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('purchase.title')} showBack />
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      </SafeAreaScreen>
    );
  }
  const p = q.data;
  const canReturn = caps.canReturnPurchase && p.lines.some((l) => l.returnableQuantity > 0);

  return (
    <SafeAreaScreen>
      <AppHeader title={t('purchase.title')} showBack />
      <ScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 12,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />
        }
      >
        <AmountBanner
          tone="teal"
          label={`${t('purchases.purchaseNo', { no: p.purchaseNo })} · ${formatDate(p.purchaseDate)}`}
          amount={money(p.total)}
          sub={p.supplierName}
          testID="purchase-banner"
        />
        <Row gap="sm" style={{ flexWrap: 'wrap' }}>
          {caps.canViewSuppliers ? (
            <DesignButton
              tone="teal"
              variant="soft"
              icon="person-outline"
              label={t('purchase.openSupplier')}
              onPress={() => router.push(Routes.orgSupplier(orgId, p.supplierId) as never)}
            />
          ) : null}
          {canReturn ? (
            <DesignButton
              tone="pink"
              icon="return-down-back-outline"
              label={t('purchase.returnToSupplier')}
              onPress={() => setReturning(true)}
              testID="purchase-return"
            />
          ) : null}
        </Row>

        <SectionTitle>{t('purchase.lines')}</SectionTitle>
        {p.lines.map((l) => (
          <RecordCard
            key={l.id}
            testID={`purchase-line-${l.lineNo}`}
            tone="teal"
            icon="cube-outline"
            title={`${l.name} × ${l.quantity}${l.unit ? ` ${l.unit}` : ''}`}
            caption={[
              l.batchNo ? t('purchase.batch', { no: l.batchNo }) : null,
              l.expiryDate ? t('purchase.expiry', { date: formatDate(l.expiryDate) }) : null,
              t('purchase.unitCost', { amount: money(l.unitCost) }),
              l.returnedQuantity > 0
                ? t('purchase.returnedQty', { count: l.returnedQuantity })
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            amount={money(l.lineTotal)}
            amountColor="ink"
          />
        ))}

        <TotalsBox
          tone="teal"
          rows={[
            { label: t('purchaseForm.total'), value: money(p.total) },
            { label: t('purchaseForm.paid'), value: money(p.paidAmount), color: 'good' },
            {
              label: t('purchaseForm.debt'),
              value: money(p.debtAmount),
              color: p.debtAmount === '0' ? 'ink' : 'danger',
            },
            ...(p.returnedTotal !== '0'
              ? [
                  {
                    label: t('purchase.returnedTotal'),
                    value: money(p.returnedTotal),
                    color: 'danger' as const,
                  },
                ]
              : []),
            {
              label: t('purchase.supplierBalance'),
              value: money(p.supplierBalance),
              testID: 'purchase-supplier-balance',
            },
          ]}
        />
        <View style={{ rowGap: 4 }}>
          {p.dueDate ? (
            <Text style={{ color: INK.muted, fontSize: 12 }}>
              {t('purchase.due', { date: formatDate(p.dueDate) })}
            </Text>
          ) : null}
          {p.supplierInvoiceNo ? (
            <Text style={{ color: INK.muted, fontSize: 12 }}>
              {t('purchase.invoiceNo', { no: p.supplierInvoiceNo })}
            </Text>
          ) : null}
          {p.note ? (
            <Text style={{ color: INK.muted, fontSize: 12 }}>
              {t('purchase.note', { note: p.note })}
            </Text>
          ) : null}
          <Text style={{ color: INK.muted, fontSize: 12 }}>
            {t('purchase.createdBy', { name: p.createdByName })}
          </Text>
        </View>

        {p.returns.length > 0 ? (
          <>
            <SectionTitle>{t('purchase.returns')}</SectionTitle>
            {p.returns.map((r) => (
              <RecordCard
                key={r.id}
                tone="pink"
                icon="return-down-back-outline"
                title={`${formatDate(r.returnDate)} · ${r.reason}`}
                caption={`${r.lines.map((l) => `${l.name} × ${l.quantity}`).join('، ')}\n${t(
                  'returnForm.credit',
                  { credit: money(r.debtCredit), refund: money(r.refundAmount) },
                )}`}
                amount={money(r.total)}
                amountColor="danger"
              />
            ))}
          </>
        ) : null}
      </ScrollView>
      <PurchaseReturnSheet
        visible={returning}
        onClose={() => setReturning(false)}
        organizationId={orgId}
        purchase={p}
      />
    </SafeAreaScreen>
  );
}
