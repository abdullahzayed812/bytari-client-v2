import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView } from 'react-native';

import {
  AmountBanner,
  DesignButton,
  EmptyBox,
  Notice,
  RecordCard,
  SectionTitle,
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
import { Routes } from '@/constants/routes';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { PaySupplierSheet } from '../components/PaySupplierSheet';
import { SupplierFormSheet } from '../components/SupplierFormSheet';
import { financeErrorMessage } from '../errors';
import { useFinanceMutations, useSupplier } from '../hooks';
import { useFinanceMoney } from '../money';
import type { SupplierEntry } from '../types';
import { useFinanceCaps } from '../useFinanceCaps';

const ENTRY_TONE: Record<SupplierEntry['type'], 'red' | 'green' | 'blue'> = {
  PURCHASE: 'red',
  PAYMENT: 'green',
  RETURN: 'blue',
};

/**
 * Route `/org-finance/[organizationId]/supplier?supplierId=` — one supplier:
 * what is owed (separate from client debts), "تسديد للمورد", a new purchase
 * from them, their purchases, edit / archive, and the supplier statement.
 */
export default function SupplierScreen() {
  const theme = useTheme();
  const { t } = useTranslation('finance');
  const { t: tc } = useTranslation('common');
  const money = useFinanceMoney();
  const toast = useToast();
  const params = useLocalSearchParams<{ organizationId: string; supplierId: string }>();
  const orgId = params.organizationId ?? '';
  const caps = useFinanceCaps(orgId);
  const q = useSupplier(orgId, caps.canViewSuppliers ? params.supplierId : undefined);
  const { updateSupplier } = useFinanceMutations(orgId);
  const [sheet, setSheet] = useState<'pay' | 'edit' | 'archive' | null>(null);

  if (caps.ready && !caps.canViewSuppliers) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('supplier.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  if (!caps.ready || q.isLoading) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('supplier.title')} showBack />
        <Loading />
      </SafeAreaScreen>
    );
  }
  if (q.error || !q.data) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('supplier.title')} showBack />
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      </SafeAreaScreen>
    );
  }
  const s = q.data;
  const owes = s.balance !== '0';

  const setArchived = (archived: boolean) =>
    updateSupplier.mutate(
      { supplierId: s.id, input: { archived } },
      {
        onSuccess: () => setSheet(null),
        onError: (e) => {
          setSheet(null);
          toast.show({ tone: 'danger', message: financeErrorMessage(e) });
        },
      },
    );

  return (
    <SafeAreaScreen>
      <AppHeader title={s.name} showBack />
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
          tone={owes ? 'orange' : 'green'}
          label={t('supplier.balance')}
          amount={money(s.balance)}
          sub={[
            s.phone ?? t('suppliers.noPhone'),
            t('supplier.purchasesCount', { count: s.purchasesCount }),
            s.lastPurchaseDate
              ? t('supplier.lastPurchase', { date: formatDate(s.lastPurchaseDate) })
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          testID="supplier-balance"
        />
        {s.archived ? <Notice text={t('supplier.archivedNote')} /> : null}
        <Row gap="sm" style={{ flexWrap: 'wrap' }}>
          {caps.canPaySuppliers && owes ? (
            <DesignButton
              tone="green"
              icon="cash-outline"
              label={t('supplier.pay')}
              onPress={() => setSheet('pay')}
              testID="supplier-pay"
            />
          ) : null}
          {caps.canCreatePurchase && !s.archived ? (
            <DesignButton
              tone="teal"
              icon="cart-outline"
              label={t('supplier.newPurchase')}
              onPress={() => router.push(Routes.orgNewPurchase(orgId, s.id) as never)}
              testID="supplier-new-purchase"
            />
          ) : null}
          {caps.canViewPurchases ? (
            <DesignButton
              tone="teal"
              variant="soft"
              icon="list-outline"
              label={t('supplier.viewPurchases')}
              onPress={() => router.push(Routes.orgPurchases(orgId, s.id) as never)}
            />
          ) : null}
          {caps.canManageSuppliers ? (
            <>
              <DesignButton
                tone="blue"
                variant="soft"
                icon="create-outline"
                label={t('supplier.edit')}
                onPress={() => setSheet('edit')}
                testID="supplier-edit"
              />
              <DesignButton
                tone={s.archived ? 'green' : 'red'}
                variant="outline"
                icon={s.archived ? 'refresh-outline' : 'archive-outline'}
                label={s.archived ? t('supplier.restore') : t('supplier.archive')}
                onPress={() => (s.archived ? setArchived(false) : setSheet('archive'))}
                testID="supplier-archive"
              />
            </>
          ) : null}
        </Row>
        {s.notes ? <Notice icon="document-text-outline" text={s.notes} /> : null}

        <SectionTitle>{t('supplier.ledger')}</SectionTitle>
        {s.entries.length === 0 ? (
          <EmptyBox icon="swap-vertical-outline" text={t('supplier.noEntries')} />
        ) : (
          s.entries.map((e) => (
            <RecordCard
              key={e.id}
              testID={`supplier-entry-${e.type}`}
              tone={e.type === 'PURCHASE' ? 'orange' : e.type === 'PAYMENT' ? 'green' : 'pink'}
              icon={
                e.type === 'PURCHASE'
                  ? 'cart-outline'
                  : e.type === 'PAYMENT'
                    ? 'cash-outline'
                    : 'return-down-back-outline'
              }
              title={e.description ?? t(`supplier.entry.${e.type}`)}
              caption={[formatDate(e.entryDate), e.note, e.createdByName]
                .filter(Boolean)
                .join(' · ')}
              amount={`${e.type === 'PURCHASE' ? '+' : '−'}${money(e.amount)}`}
              amountColor={e.type === 'PURCHASE' ? 'danger' : 'good'}
              tag={{ label: t(`supplier.entry.${e.type}`), tone: ENTRY_TONE[e.type] }}
              onPress={
                e.purchaseId && caps.canViewPurchases
                  ? () => router.push(Routes.orgPurchase(orgId, e.purchaseId as string) as never)
                  : undefined
              }
            />
          ))
        )}
      </ScrollView>
      <PaySupplierSheet
        visible={sheet === 'pay'}
        onClose={() => setSheet(null)}
        organizationId={orgId}
        supplierId={s.id}
        balance={s.balance}
      />
      <SupplierFormSheet
        visible={sheet === 'edit'}
        onClose={() => setSheet(null)}
        organizationId={orgId}
        supplier={s}
      />
      <ConfirmationDialog
        visible={sheet === 'archive'}
        title={t('supplier.archiveTitle')}
        message={t('supplier.archiveBody')}
        confirmLabel={t('supplier.archive')}
        cancelLabel={tc('actions.cancel')}
        destructive
        loading={updateSupplier.isPending}
        onCancel={() => setSheet(null)}
        onConfirm={() => setArchived(true)}
      />
    </SafeAreaScreen>
  );
}
