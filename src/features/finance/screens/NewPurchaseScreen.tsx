import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import {
  DesignButton,
  INK,
  Notice,
  SectionHero,
  SectionTitle,
  TotalsBox,
  useFieldStyle,
} from '@/components/designKit';
import { EmptyState, Loading, useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { FormScrollView, Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { DateFieldInput } from '@/features/farmShared';
import {
  compareAmounts,
  lineTotal,
  minusFloor,
  normalizePrice,
  parseQty,
  sumAmounts,
} from '@/features/sales/money';
import type { InventoryItem } from '@/features/sales/types';
import { businessToday } from '@/lib/businessDate';
import { useTheme } from '@/theme';
import { normalizeIsoDate } from '@/utils/localDate';
import { newRequestId } from '@/utils/requestId';

import { ItemPickerSheet, SupplierPickerSheet } from '../components/Pickers';
import { SupplierFormSheet } from '../components/SupplierFormSheet';
import { financeErrorMessage } from '../errors';
import { useFinanceMutations, useSupplier } from '../hooks';
import { useFinanceMoney } from '../money';
import { useFinanceCaps } from '../useFinanceCaps';

interface Line {
  key: string;
  item: Pick<InventoryItem, 'id' | 'name' | 'unit'>;
  qty: string;
  cost: string;
  batchNo: string;
  expiry: string;
}

let seq = 0;
const lineKey = () => `l${(seq += 1)}`;

/**
 * Route `/org-finance/[organizationId]/purchase-new` — "شراء جديد"
 * (`purchaseForm` / `savePurchase`): a supplier ("أضف مورداً أولاً"), item
 * lines (quantity, unit cost, batch no. + expiry), paid / on credit with a due
 * date. Saving adds the stock and moves each item's cost to the weighted
 * average — all on the server, in one transaction.
 */
export default function NewPurchaseScreen() {
  const theme = useTheme();
  const { t } = useTranslation('finance');
  const money = useFinanceMoney();
  const toast = useToast();
  const field = useFieldStyle('teal');
  const params = useLocalSearchParams<{ organizationId: string; supplierId?: string }>();
  const orgId = params.organizationId ?? '';
  const caps = useFinanceCaps(orgId);
  const preset = useSupplier(orgId, params.supplierId);
  const { createPurchase } = useFinanceMutations(orgId);

  const [requestId] = useState(newRequestId);
  const [supplier, setSupplier] = useState<{ id: string; name: string } | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [date, setDate] = useState(businessToday);
  const [invoiceNo, setInvoiceNo] = useState('');
  const [paid, setPaid] = useState('');
  const [due, setDue] = useState('');
  const [note, setNote] = useState('');
  const [picker, setPicker] = useState<'supplier' | 'item' | 'newSupplier' | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (preset.data && !preset.data.archived && !supplier) {
      setSupplier({ id: preset.data.id, name: preset.data.name });
    }
  }, [preset.data, supplier]);

  const total = useMemo(
    () =>
      sumAmounts(
        lines.map((l) => {
          const q = parseQty(l.qty);
          const c = normalizePrice(l.cost);
          return q && c ? lineTotal(c, q) : '0';
        }),
      ),
    [lines],
  );
  const paidValue = paid.trim() === '' ? '0' : normalizePrice(paid);
  const debt = paidValue ? minusFloor(total, paidValue) : total;

  const update = (key: string, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const day = normalizeIsoDate(date.trim());
  const dueDay = due.trim() ? normalizeIsoDate(due.trim()) : null;
  const badLine = lines.some(
    (l) =>
      !parseQty(l.qty) ||
      normalizePrice(l.cost) === null ||
      (l.expiry.trim() !== '' && !normalizeIsoDate(l.expiry.trim())),
  );
  const error = !supplier
    ? t('purchaseForm.needSupplier')
    : lines.length === 0
      ? t('purchaseForm.needLine')
      : badLine
        ? t('purchaseForm.badLine')
        : total === '0'
          ? t('purchaseForm.zeroTotal')
          : !paidValue || compareAmounts(paidValue, total) > 0
            ? t('purchaseForm.paidTooMuch')
            : !day || day > businessToday()
              ? t('form.badDate')
              : due.trim() && (!dueDay || dueDay < day)
                ? t('purchaseForm.badDue')
                : null;

  const submit = () => {
    setSubmitted(true);
    if (error || !supplier || !day || !paidValue) return;
    createPurchase.mutate(
      {
        requestId,
        supplierId: supplier.id,
        purchaseDate: day,
        supplierInvoiceNo: invoiceNo.trim() || null,
        lines: lines.map((l) => ({
          itemId: l.item.id,
          quantity: parseQty(l.qty) as number,
          unitCost: normalizePrice(l.cost) as string,
          batchNo: l.batchNo.trim() || null,
          expiryDate: l.expiry.trim() ? normalizeIsoDate(l.expiry.trim()) : null,
        })),
        paidAmount: paidValue,
        dueDate: debt !== '0' ? dueDay : null,
        note: note.trim() || null,
      },
      {
        onSuccess: (p) => {
          toast.show({ tone: 'success', message: t('purchaseForm.saved') });
          router.replace(Routes.orgPurchase(orgId, p.id) as never);
        },
        onError: (e) => toast.show({ tone: 'danger', message: financeErrorMessage(e) }),
      },
    );
  };

  if (!caps.ready || (params.supplierId && preset.isLoading)) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('purchaseForm.title')} showBack />
        <Loading />
      </SafeAreaScreen>
    );
  }
  if (!caps.canCreatePurchase) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('purchaseForm.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }

  return (
    <SafeAreaScreen>
      <AppHeader title={t('purchaseForm.title')} showBack />
      <FormScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 12,
          paddingBottom: theme.spacing.huge,
        }}
      >
        <SectionHero
          tone="teal"
          icon="cart-outline"
          title={t('purchaseForm.title')}
          subtitle={t('purchases.subtitle')}
        />

        <SectionTitle>{t('purchaseForm.supplier')}</SectionTitle>
        <Pressable
          testID="purchase-supplier"
          accessibilityRole="button"
          onPress={() => setPicker('supplier')}
          style={[
            field.fieldStyle,
            { borderRadius: 12, paddingVertical: 12, paddingHorizontal: 12 },
          ]}
        >
          <Text
            weight={supplier ? 'bold' : 'regular'}
            style={{ color: supplier ? undefined : INK.muted }}
          >
            {supplier?.name ?? t('purchaseForm.chooseSupplier')}
          </Text>
        </Pressable>

        <SectionTitle
          right={
            <DesignButton
              tone="teal"
              variant="soft"
              icon="add"
              label={t('purchaseForm.addLine')}
              onPress={() => setPicker('item')}
              testID="purchase-add-line"
            />
          }
        >
          {t('purchaseForm.lines')}
        </SectionTitle>
        {lines.length === 0 ? (
          <Text style={{ color: INK.muted, fontSize: 12 }}>{t('purchaseForm.needLine')}</Text>
        ) : null}
        {lines.map((l, index) => {
          const q = parseQty(l.qty);
          const c = normalizePrice(l.cost);
          return (
            <View
              key={l.key}
              testID={`purchase-line-${index}`}
              style={{
                borderWidth: 1,
                borderColor: theme.colors.border,
                borderRadius: 14,
                padding: 10,
                rowGap: 8,
              }}
            >
              <Row style={{ alignItems: 'center', justifyContent: 'space-between' }}>
                <Text weight="bold" style={{ flex: 1, fontSize: 13 }}>
                  {l.item.name}
                </Text>
                <DesignButton
                  tone="red"
                  variant="outline"
                  icon="trash-outline"
                  label={t('purchaseForm.remove')}
                  onPress={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                />
              </Row>
              <Row gap="sm">
                <View style={{ flex: 1 }}>
                  <Input
                    label={t('purchaseForm.qty', { unit: l.item.unit })}
                    required
                    value={l.qty}
                    onChangeText={(v) => update(l.key, { qty: v })}
                    keyboardType="number-pad"
                    testID={`purchase-qty-${index}`}
                    fieldStyle={field.fieldStyle}
                    labelColor={field.labelColor}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Input
                    label={t('purchaseForm.unitCost')}
                    required
                    value={l.cost}
                    onChangeText={(v) => update(l.key, { cost: v })}
                    keyboardType="number-pad"
                    testID={`purchase-cost-${index}`}
                    fieldStyle={field.fieldStyle}
                    labelColor={field.labelColor}
                  />
                </View>
              </Row>
              <Row gap="sm">
                <View style={{ flex: 1 }}>
                  <Input
                    label={t('purchaseForm.batchNo')}
                    value={l.batchNo}
                    onChangeText={(v) => update(l.key, { batchNo: v })}
                    maxLength={64}
                    fieldStyle={field.fieldStyle}
                    labelColor={field.labelColor}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <DateFieldInput
                    label={t('purchaseForm.expiry')}
                    value={l.expiry}
                    onChangeText={(v) => update(l.key, { expiry: v })}
                    fieldStyle={field.fieldStyle}
                    labelColor={field.labelColor}
                  />
                </View>
              </Row>
              <Text style={{ color: INK.muted, fontSize: 12 }}>
                {t('purchaseForm.lineTotal', { amount: money(q && c ? lineTotal(c, q) : '0') })}
              </Text>
            </View>
          );
        })}
        {lines.length > 0 ? <Notice text={t('purchaseForm.costNote')} /> : null}

        <DateFieldInput
          label={t('purchaseForm.date')}
          value={date}
          onChangeText={setDate}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Input
          label={t('purchaseForm.invoiceNo')}
          value={invoiceNo}
          onChangeText={setInvoiceNo}
          maxLength={64}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />

        <SectionTitle>{t('purchaseForm.payment')}</SectionTitle>
        <Row gap="sm">
          <DesignButton
            tone="green"
            variant="soft"
            label={t('purchaseForm.payFull')}
            onPress={() => setPaid(total)}
            testID="purchase-pay-full"
          />
          <DesignButton
            tone="orange"
            variant="soft"
            label={t('purchaseForm.payNone')}
            onPress={() => setPaid('0')}
            testID="purchase-pay-none"
          />
        </Row>
        <Input
          label={t('purchaseForm.paid')}
          value={paid}
          onChangeText={setPaid}
          keyboardType="number-pad"
          placeholder="0"
          testID="purchase-paid"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        {debt !== '0' ? (
          <DateFieldInput
            label={t('purchaseForm.due')}
            value={due}
            onChangeText={setDue}
            fieldStyle={field.fieldStyle}
            labelColor={field.labelColor}
          />
        ) : null}
        <Input
          label={t('purchaseForm.note')}
          value={note}
          onChangeText={setNote}
          maxLength={500}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <TotalsBox
          tone="teal"
          rows={[
            { label: t('purchaseForm.total'), value: money(total), testID: 'purchase-total' },
            { label: t('purchaseForm.paid'), value: money(paidValue ?? '0'), color: 'good' },
            {
              label: t('purchaseForm.debt'),
              value: money(debt),
              color: debt === '0' ? 'ink' : 'danger',
              testID: 'purchase-debt',
            },
          ]}
        />
        {submitted && error ? <Notice text={error} /> : null}
        <DesignButton
          tone="teal"
          icon="checkmark"
          label={t('purchaseForm.save')}
          onPress={submit}
          loading={createPurchase.isPending}
          testID="purchase-save"
          style={{ alignSelf: 'stretch' }}
        />
      </FormScrollView>

      <SupplierPickerSheet
        visible={picker === 'supplier'}
        onClose={() => setPicker(null)}
        organizationId={orgId}
        onPick={(s) => {
          setSupplier({ id: s.id, name: s.name });
          setPicker(null);
        }}
        onAdd={caps.canManageSuppliers ? () => setPicker('newSupplier') : undefined}
      />
      <SupplierFormSheet
        visible={picker === 'newSupplier'}
        onClose={() => setPicker(null)}
        organizationId={orgId}
        onSaved={(s) => setSupplier({ id: s.id, name: s.name })}
      />
      <ItemPickerSheet
        visible={picker === 'item'}
        onClose={() => setPicker(null)}
        organizationId={orgId}
        onPick={(item) => {
          setLines((ls) => [
            ...ls,
            {
              key: lineKey(),
              item: { id: item.id, name: item.name, unit: item.unit },
              qty: '',
              cost: item.purchasePrice ?? '',
              batchNo: '',
              expiry: '',
            },
          ]);
          setPicker(null);
        }}
      />
    </SafeAreaScreen>
  );
}
