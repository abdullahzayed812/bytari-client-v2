import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';

import { IconButton } from '@/components/actions';
import { DesignButton, INK, Notice, useTone } from '@/components/designKit';
import { EmptyState, Loading, useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useClinicClient } from '@/features/clinicClients/hooks';
import { isValidIsoDate } from '@/features/farmShared';
import { useOfficeCustomer } from '@/features/officeCustomers/hooks';
import { useDebouncedValue } from '@/hooks';
import { businessToday } from '@/lib/businessDate';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';
import { newRequestId } from '@/utils/requestId';

import { isOpenForSale } from '../clientSale';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { ClientPicker, type PickedClient } from '../components/ClientPicker';
import {
  PAPER,
  PaperBalance,
  PaperFrame,
  PaperHeader,
  PaperMeta,
  PaperSign,
  PaperTotal,
} from '../components/Paper';
import { ScanSearch } from '../components/ScanSearch';
import { salesErrorMessage } from '../errors';
import { useInventoryItem, useSalesMutations, useSellableItems } from '../hooks';
import {
  compareAmounts,
  groupDigits,
  lineTotal,
  minusFloor,
  normalizePrice,
  parseQty,
  sumAmounts,
  useSalesMoney,
} from '../money';
import type { Batch, PaymentMethod, SaleLineInput, SellableItem } from '../types';
import { usePaperOrg, usePaperTheme } from '../usePaperOrg';
import { useSalesCaps } from '../useSalesCaps';

type DraftLine =
  | {
      key: string;
      kind: 'stock';
      itemId: string;
      name: string;
      unit: string;
      batches: Batch[];
      batchId: string;
      qty: string;
      price: string;
    }
  | { key: string; kind: 'manual'; name: string; qty: string; price: string };

let seq = 0;
const nextKey = () => `l${++seq}`;

/** A batch can be sold when it has stock and is not past its expiry (the server re-checks). */
const sellableBatches = (batches: Batch[]) => batches.filter((b) => b.quantity > 0 && !b.expired);

/**
 * Route `/org-sales/[organizationId]/new` — "وصل جديد" (V36 / V47 `showPos`):
 * the paper receipt itself is the form. Item search (name / barcode / camera
 * scan) adds a line on the earliest-expiring batch; each line has its batch,
 * quantity (+ / −) and an editable price; "إدخال يدوي" adds a free line.
 * The customer is searched by name / phone / ID, or left "بدون اسم" (cash
 * only). Payment: نقدي كامل / دفع جزئي / آجل, with the remaining amount and a
 * due date. "حفظ وإصدار الوصل" posts once (one request id per open form).
 */
export default function NewSaleScreen() {
  const { t } = useTranslation('sales');
  const params = useLocalSearchParams<{
    organizationId: string;
    clientId?: string;
    itemId?: string;
  }>();
  const orgId = params.organizationId ?? '';
  const caps = useSalesCaps(orgId);
  if (caps.ready && !caps.canSell) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('sale.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  return (
    <SafeAreaScreen>
      <AppHeader title={t('sale.title')} showBack />
      {!caps.ready ? (
        <Loading fill />
      ) : (
        <SaleForm
          orgId={orgId}
          isClinic={caps.isClinic}
          canAddItem={caps.canManageItems}
          canViewItems={caps.canViewItems}
          presetClientId={params.clientId}
          presetItemId={params.itemId}
        />
      )}
    </SafeAreaScreen>
  );
}

function SaleForm({
  orgId,
  isClinic,
  canAddItem,
  canViewItems,
  presetClientId,
  presetItemId,
}: {
  orgId: string;
  isClinic: boolean;
  canAddItem: boolean;
  canViewItems: boolean;
  presetClientId?: string;
  presetItemId?: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const money = useSalesMoney();
  const toast = useToast();
  const teal = useTone('teal');
  const paperOrg = usePaperOrg(orgId);
  const paperTheme = usePaperTheme(orgId);
  const { createReceipt } = useSalesMutations(orgId);
  const [requestId] = useState(newRequestId);

  const [query, setQuery] = useState('');
  const search = useDebouncedValue(query, 250);
  const sellable = useSellableItems(orgId, search);
  const [scanning, setScanning] = useState(false);

  const [date, setDate] = useState(businessToday);
  const [client, setClient] = useState<PickedClient | null>(null);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [manual, setManual] = useState<{ name: string; qty: string; price: string } | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [paid, setPaid] = useState('');
  const [due, setDue] = useState('');
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);

  // A client's "بيع" (card / profile) or "وصل جديد" (their receipts) opens with
  // that client chosen — looked up inside THIS organization, so an unrelated id
  // finds nothing. A closed relationship (archived / left) is not preselected:
  // the server would refuse the receipt anyway (CLIENT_ACCOUNT_CLOSED).
  const presetClinic = useClinicClient(orgId, isClinic ? presetClientId : undefined);
  const presetOffice = useOfficeCustomer(orgId, isClinic ? undefined : presetClientId);
  const preset = presetClinic.data ?? presetOffice.data;
  const presetError = presetClientId ? (presetClinic.error ?? presetOffice.error) : null;
  const presetClosed = Boolean(preset && !isOpenForSale(preset));
  useEffect(() => {
    if (preset && !client && isOpenForSale(preset)) {
      setClient({ id: preset.id, name: preset.displayName });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset]);

  // An item page's "بيع" opens with that item on the receipt.
  const presetItem = useInventoryItem(orgId, canViewItems ? presetItemId : undefined);
  const presetDone = useRef(false);
  useEffect(() => {
    if (presetDone.current || !presetItem.data) return;
    presetDone.current = true;
    if (!presetItem.data.archived) addItem({ ...presetItem.data });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetItem.data]);

  function addItem(item: SellableItem) {
    const batches = sellableBatches(item.batches);
    const first = batches[0];
    if (!first) {
      toast.show({ tone: 'danger', message: t('errors.INVENTORY_INSUFFICIENT_STOCK') });
      return;
    }
    setLines((prev) => {
      const same = prev.find(
        (l) => l.kind === 'stock' && l.itemId === item.id && l.batchId === first.id,
      );
      if (same) {
        return prev.map((l) =>
          l === same ? { ...l, qty: String((parseQty(l.qty) ?? 0) + 1) } : l,
        );
      }
      return [
        ...prev,
        {
          key: nextKey(),
          kind: 'stock',
          itemId: item.id,
          name: item.name,
          unit: item.unit,
          batches,
          batchId: first.id,
          qty: '1',
          price: item.salePrice,
        },
      ];
    });
  }

  const onScanned = (code: string) => {
    setScanning(false);
    setQuery(code);
  };
  // Enter on an exact barcode adds that item straight away (the design's `barcodeAdd`).
  const onSubmitSearch = () => {
    const exact = sellable.items.find((i) => i.barcode && i.barcode === query.trim());
    if (exact) {
      addItem(exact);
      setQuery('');
    }
  };

  const update = (key: string, patch: Partial<DraftLine>) =>
    setLines((prev) => prev.map((l) => (l.key === key ? ({ ...l, ...patch } as DraftLine) : l)));
  const remove = (key: string) => setLines((prev) => prev.filter((l) => l.key !== key));
  const step = (key: string, by: number) =>
    setLines((prev) =>
      prev.map((l) =>
        l.key === key ? { ...l, qty: String(Math.max(1, (parseQty(l.qty) ?? 0) + by)) } : l,
      ),
    );

  const lineErrors = useMemo(
    () =>
      Object.fromEntries(
        lines.map((l) => {
          const q = parseQty(l.qty);
          const p = normalizePrice(l.price);
          let e: string | null = null;
          if (q == null || p == null) e = t('form.badNumber');
          else if (l.kind === 'stock') {
            const b = l.batches.find((x) => x.id === l.batchId);
            if (b && q > b.quantity) e = t('sale.stockLeft', { count: b.quantity });
          } else if (!l.name.trim()) e = t('form.required');
          return [l.key, e];
        }),
      ) as Record<string, string | null>,
    [lines, t],
  );
  const total = sumAmounts(
    lines.map((l) => lineTotal(normalizePrice(l.price) ?? '0', parseQty(l.qty) ?? 0)),
  );
  const paidAmount =
    method === 'CASH' ? total : method === 'CREDIT' ? '0' : (normalizePrice(paid) ?? '');
  const remaining = minusFloor(total, paidAmount || '0');
  const hasDebt = compareAmounts(remaining, '0') > 0;

  const formError = (() => {
    if (lines.length === 0) return t('sale.needLines');
    if (Object.values(lineErrors).some(Boolean)) return t('form.fixFields');
    if (!isValidIsoDate(date.trim())) return t('form.badDate');
    if (method === 'PARTIAL' && paidAmount === '') return t('form.badNumber');
    if (compareAmounts(paidAmount || '0', total) > 0) return t('sale.paidTooMuch');
    if (hasDebt && !client) return t('sale.needCustomer');
    if (hasDebt && due.trim() && !isValidIsoDate(due.trim())) return t('form.badDate');
    return null;
  })();

  const submit = () => {
    setSubmitted(true);
    if (formError) return;
    const body: SaleLineInput[] = lines.map((l) =>
      l.kind === 'stock'
        ? {
            itemId: l.itemId,
            batchId: l.batchId,
            quantity: parseQty(l.qty) as number,
            unitPrice: normalizePrice(l.price) as string,
          }
        : {
            manual: true,
            name: l.name.trim(),
            quantity: parseQty(l.qty) as number,
            unitPrice: normalizePrice(l.price) as string,
          },
    );
    createReceipt.mutate(
      {
        requestId,
        clientId: client?.id ?? null,
        saleDate: date.trim(),
        lines: body,
        paidAmount: paidAmount || '0',
        dueDate: hasDebt && due.trim() ? due.trim() : null,
        note: note.trim() || null,
      },
      {
        onSuccess: (r) => {
          toast.show({ tone: 'success', message: t('sale.saved', { no: r.receiptNo }) });
          router.replace(Routes.orgReceipt(orgId, r.id) as never);
        },
        onError: (e) => toast.show({ tone: 'danger', message: salesErrorMessage(e) }),
      },
    );
  };

  // The picker shows at most three rows in a fixed-height box that scrolls on
  // its own (clinic and office alike), so the receipt and its actions stay in
  // reach however many items match. Rows have a fixed height so three always fit. The
  // list is not capped: the next page loads as the box nears its end, so every
  // sellable material can be reached by scrolling.
  const results = sellable.items;
  const PICK_ROW = 64;
  const PICK_GAP = 6;
  const PICK_VISIBLE = 3;
  const pickScrolls = results.length > PICK_VISIBLE;
  const loadMore = () => {
    if (sellable.hasNextPage && !sellable.isFetchingNextPage) void sellable.fetchNextPage();
  };
  const onPickScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    // Within about two rows of the end.
    if (contentOffset.y + layoutMeasurement.height >= contentSize.height - PICK_ROW * 2) {
      loadMore();
    }
  };
  const methodBtn = (m: PaymentMethod, label: string) => (
    <Pressable
      key={m}
      testID={`sale-method-${m}`}
      accessibilityRole="button"
      accessibilityState={{ selected: method === m }}
      accessibilityLabel={label}
      onPress={() => {
        setMethod(m);
        if (m === 'PARTIAL') setPaid('');
      }}
      style={{
        flex: 1,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: method === m ? PAPER.accent : PAPER.rule,
        backgroundColor: method === m ? PAPER.accent : '#fff',
        paddingVertical: 9,
        alignItems: 'center',
      }}
    >
      <Text weight="bold" style={{ fontSize: 12, color: method === m ? '#fff' : PAPER.ink }}>
        {label}
      </Text>
    </Pressable>
  );
  const small = { minHeight: 38, backgroundColor: '#fff', borderColor: PAPER.rule };

  return (
    <>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 12,
          paddingBottom: theme.spacing.huge,
        }}
      >
        {presetClosed ? <Notice text={t('sell.closed')} /> : null}
        {presetError ? <Notice text={t('sell.notFound')} /> : null}
        <ScanSearch
          value={query}
          onChangeText={setQuery}
          placeholder={t('sale.searchItems')}
          onScan={() => setScanning(true)}
          onSubmit={onSubmitSearch}
          testID="sale-item-search"
        />
        <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Text weight="bold" style={{ fontSize: 13, flex: 1 }}>
            {t('sale.pickItems')}
          </Text>
          {canAddItem ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(Routes.orgItemNew(orgId) as never)}
              testID="sale-new-item"
            >
              <Text weight="bold" style={{ color: teal.b, fontSize: 12 }}>
                {t('sale.newItem')}
              </Text>
            </Pressable>
          ) : null}
        </Row>
        <View
          testID="sale-pick-list"
          style={{
            // three rows + the gaps between them + top/bottom padding + border
            maxHeight: PICK_ROW * PICK_VISIBLE + PICK_GAP * (PICK_VISIBLE + 1) + 2,
            borderRadius: 14,
            borderWidth: pickScrolls ? 1 : 0,
            borderColor: theme.colors.border,
            overflow: 'hidden',
          }}
        >
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
            scrollEnabled={pickScrolls}
            onScroll={onPickScroll}
            scrollEventThrottle={64}
            testID="sale-pick-scroll"
            contentContainerStyle={{ rowGap: PICK_GAP, padding: pickScrolls ? PICK_GAP : 0 }}
          >
            {results.map((i) => {
              const stock = sellableBatches(i.batches).reduce((a, b) => a + b.quantity, 0);
              return (
                <Pressable
                  key={i.id}
                  testID={`sale-pick-${i.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={i.name}
                  onPress={() => addItem(i)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    columnGap: 8,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface,
                    borderRadius: 12,
                    paddingHorizontal: 10,
                    height: PICK_ROW,
                  }}
                >
                  {/* The material's image (or its type icon). */}
                  <View
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 10,
                      overflow: 'hidden',
                      backgroundColor: teal.soft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {i.imageUrl ? (
                      <Image
                        source={{ uri: i.imageUrl }}
                        style={{ width: '100%', height: '100%' }}
                        contentFit="cover"
                        accessibilityIgnoresInvertColors
                      />
                    ) : (
                      <Ionicons name="cube-outline" size={20} color={teal.b} />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text weight="bold" style={{ fontSize: 13 }} numberOfLines={1}>
                      {i.name}
                    </Text>
                    <Text style={{ color: INK.muted, fontSize: 11 }} numberOfLines={1}>
                      {[
                        t('sale.stockLeft', { count: stock }),
                        // Purchase price — only sent to members with inventory.cost.read.
                        i.purchasePrice != null
                          ? t('items.cost', { amount: money(i.purchasePrice) })
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                  <Text weight="bold" style={{ color: teal.b, fontSize: 12 }}>
                    {money(i.salePrice)}
                  </Text>
                  <Text weight="bold" style={{ color: teal.b, fontSize: 18 }}>
                    +
                  </Text>
                </Pressable>
              );
            })}
            {sellable.isFetchingNextPage ? (
              <View style={{ height: PICK_ROW / 2, justifyContent: 'center' }}>
                <ActivityIndicator size="small" color={teal.b} testID="sale-pick-more" />
              </View>
            ) : null}
            {!sellable.isLoading && results.length === 0 ? (
              <Text style={{ color: INK.muted, fontSize: 12 }}>{t('sale.noItems')}</Text>
            ) : null}
          </ScrollView>
        </View>

        <PaperFrame theme={paperTheme}>
          <PaperHeader org={paperOrg} />
          <Row gap="sm" style={{ flexWrap: 'wrap' }}>
            <PaperMeta label={t('sale.receiptNo')}>{t('sale.receiptNoAuto')}</PaperMeta>
            <PaperMeta label={t('sale.date')}>
              <TextInput
                value={date}
                onChangeText={setDate}
                keyboardType="numbers-and-punctuation"
                style={{ color: PAPER.ink, fontSize: 13, padding: 0, fontWeight: '700' }}
                testID="sale-date"
                accessibilityLabel={t('sale.date')}
              />
            </PaperMeta>
            <PaperMeta label={t('sale.customer')} wide>
              <ClientPicker
                organizationId={orgId}
                isClinic={isClinic}
                value={client}
                onChange={setClient}
              />
            </PaperMeta>
          </Row>

          <Row>
            <DesignButton
              tone="teal"
              variant="soft"
              icon="add"
              label={t('sale.manual')}
              onPress={() => setManual({ name: '', qty: '1', price: '' })}
              testID="sale-manual"
            />
          </Row>
          {manual ? (
            <View
              style={{
                rowGap: 8,
                borderWidth: 1,
                borderColor: PAPER.rule,
                borderRadius: 10,
                padding: 10,
                backgroundColor: '#fff',
              }}
            >
              <Input
                label={t('sale.manualName')}
                value={manual.name}
                onChangeText={(v) => setManual({ ...manual, name: v })}
                maxLength={160}
                testID="manual-name"
                fieldStyle={small}
              />
              <Row gap="sm">
                <View style={{ flex: 1 }}>
                  <Input
                    label={t('sale.colQty')}
                    value={manual.qty}
                    onChangeText={(v) => setManual({ ...manual, qty: v })}
                    keyboardType="number-pad"
                    testID="manual-qty"
                    fieldStyle={small}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Input
                    label={t('sale.colPrice')}
                    value={manual.price}
                    onChangeText={(v) => setManual({ ...manual, price: v })}
                    keyboardType="number-pad"
                    testID="manual-price"
                    fieldStyle={small}
                  />
                </View>
              </Row>
              <Row gap="sm">
                <DesignButton
                  tone="teal"
                  icon="checkmark"
                  label={t('sale.manualAdd')}
                  disabled={
                    !manual.name.trim() ||
                    parseQty(manual.qty) == null ||
                    normalizePrice(manual.price) == null
                  }
                  onPress={() => {
                    setLines((prev) => [...prev, { key: nextKey(), kind: 'manual', ...manual }]);
                    setManual(null);
                  }}
                  testID="manual-add"
                />
                <IconButton
                  icon="close"
                  size="sm"
                  accessibilityLabel={t('sale.removeLine')}
                  onPress={() => setManual(null)}
                />
              </Row>
            </View>
          ) : null}

          <View
            style={{ borderWidth: 1, borderColor: PAPER.rule, borderRadius: 8, overflow: 'hidden' }}
          >
            {lines.length === 0 ? (
              <Text style={{ color: INK.muted, fontSize: 12, padding: 14, textAlign: 'center' }}>
                {t('sale.emptyLines')}
              </Text>
            ) : (
              lines.map((l) => {
                const err = lineErrors[l.key];
                return (
                  <View
                    key={l.key}
                    testID={`sale-line-${l.kind === 'stock' ? l.itemId : 'manual'}`}
                    style={{
                      padding: 9,
                      rowGap: 6,
                      borderBottomWidth: 1,
                      borderBottomColor: PAPER.rule,
                    }}
                  >
                    <Row gap="sm" style={{ alignItems: 'center' }}>
                      <Text
                        weight="bold"
                        style={{ flex: 1, color: PAPER.ink, fontSize: 13 }}
                        numberOfLines={2}
                      >
                        {l.name}
                      </Text>
                      <Text weight="bold" style={{ color: PAPER.accent, fontSize: 13 }}>
                        {groupDigits(
                          lineTotal(normalizePrice(l.price) ?? '0', parseQty(l.qty) ?? 0),
                        )}
                      </Text>
                      <IconButton
                        icon="trash-outline"
                        size="sm"
                        accessibilityLabel={t('sale.removeLine')}
                        onPress={() => remove(l.key)}
                      />
                    </Row>
                    {l.kind === 'stock' && l.batches.length > 1 ? (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        <Row gap="sm">
                          {l.batches.map((b) => (
                            <Pressable
                              key={b.id}
                              accessibilityRole="button"
                              accessibilityState={{ selected: b.id === l.batchId }}
                              onPress={() => update(l.key, { batchId: b.id })}
                              style={{
                                borderRadius: 999,
                                borderWidth: 1,
                                borderColor: b.id === l.batchId ? PAPER.accent : PAPER.rule,
                                backgroundColor: b.id === l.batchId ? PAPER.soft : '#fff',
                                paddingHorizontal: 9,
                                paddingVertical: 4,
                              }}
                            >
                              <Text style={{ fontSize: 11, color: PAPER.ink }}>
                                {[
                                  b.batchNo,
                                  b.expiryDate ? formatDate(b.expiryDate) : null,
                                  `(${b.quantity})`,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </Text>
                            </Pressable>
                          ))}
                        </Row>
                      </ScrollView>
                    ) : l.kind === 'stock' ? (
                      <Text style={{ color: INK.muted, fontSize: 11 }}>
                        {[
                          l.batches[0]?.batchNo,
                          l.batches[0]?.expiryDate ? formatDate(l.batches[0].expiryDate) : null,
                          t('sale.stockLeft', { count: l.batches[0]?.quantity ?? 0 }),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    ) : null}
                    <Row gap="sm" style={{ alignItems: 'center' }}>
                      <IconButton
                        icon="remove"
                        size="sm"
                        accessibilityLabel="-"
                        onPress={() => step(l.key, -1)}
                      />
                      <TextInput
                        value={l.qty}
                        onChangeText={(v) => update(l.key, { qty: v })}
                        keyboardType="number-pad"
                        accessibilityLabel={t('sale.colQty')}
                        testID={`sale-qty-${l.key}`}
                        style={{
                          width: 52,
                          textAlign: 'center',
                          borderWidth: 1,
                          borderColor: PAPER.rule,
                          borderRadius: 8,
                          paddingVertical: 4,
                          color: PAPER.ink,
                          backgroundColor: '#fff',
                        }}
                      />
                      <IconButton
                        icon="add"
                        size="sm"
                        accessibilityLabel="+"
                        onPress={() => step(l.key, 1)}
                      />
                      <Text style={{ color: INK.muted, fontSize: 11 }}>×</Text>
                      <TextInput
                        value={l.price}
                        onChangeText={(v) => update(l.key, { price: v })}
                        keyboardType="number-pad"
                        accessibilityLabel={t('sale.colPrice')}
                        testID={`sale-price-${l.key}`}
                        style={{
                          flex: 1,
                          textAlign: 'center',
                          borderWidth: 1,
                          borderColor: PAPER.rule,
                          borderRadius: 8,
                          paddingVertical: 4,
                          color: PAPER.ink,
                          backgroundColor: '#fff',
                        }}
                      />
                    </Row>
                    {err ? (
                      <Text style={{ color: theme.colors.danger, fontSize: 11 }}>{err}</Text>
                    ) : null}
                  </View>
                );
              })
            )}
          </View>

          <PaperTotal amount={total} testID="sale-total" />
          <Row gap="sm">
            {methodBtn('CASH', t('sale.cash'))}
            {methodBtn('PARTIAL', t('sale.partial'))}
            {methodBtn('CREDIT', t('sale.credit'))}
          </Row>
          <Row gap="sm" style={{ flexWrap: 'wrap' }}>
            <PaperBalance
              label={t('sale.paid')}
              value={
                method === 'PARTIAL' ? (
                  <TextInput
                    value={paid}
                    onChangeText={setPaid}
                    keyboardType="number-pad"
                    placeholder="0"
                    accessibilityLabel={t('sale.paid')}
                    testID="sale-paid"
                    style={{ color: PAPER.ink, fontSize: 14, fontWeight: '700', padding: 0 }}
                  />
                ) : (
                  groupDigits(paidAmount || '0')
                )
              }
            />
            <PaperBalance
              label={t('sale.remaining')}
              value={groupDigits(remaining)}
              danger={hasDebt}
              testID="sale-remaining"
            />
            {hasDebt ? (
              <View style={{ flexBasis: '100%' }}>
                <PaperBalance
                  label={t('sale.dueDate')}
                  value={
                    <TextInput
                      value={due}
                      onChangeText={setDue}
                      placeholder="2026-12-30"
                      keyboardType="numbers-and-punctuation"
                      accessibilityLabel={t('sale.dueDate')}
                      testID="sale-due"
                      style={{ color: PAPER.ink, fontSize: 14, fontWeight: '700', padding: 0 }}
                    />
                  }
                />
              </View>
            ) : null}
          </Row>
          <PaperMeta label={t('sale.note')} wide>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder={t('sale.optional')}
              maxLength={500}
              accessibilityLabel={t('sale.note')}
              style={{ color: PAPER.ink, fontSize: 13, padding: 0 }}
            />
          </PaperMeta>
          <PaperSign />
        </PaperFrame>
        {submitted && formError ? <Notice text={formError} /> : null}
        <DesignButton
          tone="teal"
          icon="checkmark"
          label={t('sale.save')}
          onPress={submit}
          loading={createReceipt.isPending}
          testID="sale-save"
          style={{ alignSelf: 'stretch' }}
        />
      </ScrollView>
      <BarcodeScannerModal
        visible={scanning}
        onClose={() => setScanning(false)}
        onScanned={onScanned}
      />
    </>
  );
}
