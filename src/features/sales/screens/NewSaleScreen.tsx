import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentProps, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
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

import { DesignButton, INK, Notice } from '@/components/designKit';
import { EmptyState, ErrorState, Loading, useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { FormScrollView, Row, SafeAreaScreen } from '@/components/layout';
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
  PAPER_COLUMNS,
  PAPER_FIXED,
  PaperBalance,
  PaperBalances,
  PaperCell,
  PaperField,
  PaperFrame,
  PaperHeader,
  PaperMeta,
  PaperMetaBox,
  PaperSign,
  PaperTableFrame,
  PaperTotal,
  PaperTr,
  usePaper,
} from '../components/Paper';
import { salesErrorMessage } from '../errors';
import { useInventoryItem, useReceipt, useSalesMutations, useSellableItems } from '../hooks';
import {
  compareAmounts,
  groupDigits,
  lineTotal,
  minusFloor,
  normalizePrice,
  parseQty,
  sumAmounts,
  useAmountLabels,
  useSalesMoney,
} from '../money';
import type {
  Batch,
  PaymentMethod,
  Receipt,
  ReceiptCurrency,
  SaleLineInput,
  SellableItem,
} from '../types';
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
      /** Prefilled from the receipt being edited: its stock comes back first, the server checks. */
      fromEdit?: boolean;
    }
  | { key: string; kind: 'manual'; name: string; qty: string; price: string };

let seq = 0;
const nextKey = () => `l${++seq}`;

/** A batch can be sold when it has stock and is not past its expiry (the server re-checks). */
const sellableBatches = (batches: Batch[]) => batches.filter((b) => b.quantity > 0 && !b.expired);

/** The V36 `showPos` sheet colours that do not follow the receipt template. */
const POS = {
  purple: '#7540b7',
  purpleSoft: '#f1e8ff',
  purpleBorder: '#e3d9f1',
  heading: '#16342f',
  green: '#087861',
  greenSoft: '#e4f4eb',
  greenBorder: '#a9d6be',
  sub: '#526e68',
  line: '#dbe5e6',
  thumbBorder: '#d8e5e0',
  thumbBg: '#eff7f3',
  minusBg: '#f8f1f1',
  minus: '#bd2946',
  plusBg: '#e4f3ed',
};

/**
 * Route `/org-sales/[organizationId]/new` — "وصل جديد" (V36 / V47 `showPos`),
 * clinic and office alike: the paper receipt itself is the form. The purple
 * search (name / barcode / camera scan) lists the sellable materials with
 * their stock, batch, expiry and (for cost holders) purchase price, and a
 * − / count / + stepper; a pick adds a line on the earliest-expiring batch.
 * The table rows are edited in place (count, price; "إدخال يدوي" rows also
 * their name). The customer is searched by name / phone / ID (or scanned), or
 * left "بدون اسم" with an optional typed name (cash only). Payment: نقدي كامل
 * / دفع جزئي / آجل, the remaining amount and a due date. "حفظ وإصدار الوصل"
 * posts once (one request id per open form).
 *
 * `?editReceiptId=` — "تعديل الوصل" (`sale.edit`): the form opens with that
 * receipt and saves a corrected receipt that replaces it (the server voids the
 * original in the same transaction).
 */
export default function NewSaleScreen() {
  const { t } = useTranslation('sales');
  const params = useLocalSearchParams<{
    organizationId: string;
    clientId?: string;
    itemId?: string;
    editReceiptId?: string;
  }>();
  const orgId = params.organizationId ?? '';
  const caps = useSalesCaps(orgId);
  const editing = Boolean(params.editReceiptId);
  const original = useReceipt(
    orgId,
    editing && caps.canEditSale ? params.editReceiptId : undefined,
  );
  const allowed = editing ? caps.canEditSale : caps.canSell;
  const title = editing
    ? t('sale.editTitle', { no: original.data?.receiptNo ?? '' })
    : t('sale.title');

  if (caps.ready && !allowed) {
    return (
      <SafeAreaScreen>
        <AppHeader title={title} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  let body: ReactNode;
  if (!caps.ready || (editing && original.isLoading)) body = <Loading fill />;
  else if (editing && (original.error || !original.data)) {
    body = <ErrorState error={original.error} onRetry={() => void original.refetch()} />;
  } else if (editing && original.data?.voided) {
    body = <EmptyState icon="close-circle-outline" title={t('errors.SALE_RECEIPT_VOIDED')} />;
  } else if (editing && (original.data?.returns.length ?? 0) > 0) {
    body = <EmptyState icon="return-down-back-outline" title={t('receipt.editBlockedReturns')} />;
  } else {
    body = (
      <SaleForm
        key={original.data?.id ?? 'new'}
        orgId={orgId}
        isClinic={caps.isClinic}
        canAddItem={caps.canManageItems}
        canViewItems={caps.canViewItems}
        presetClientId={editing ? undefined : params.clientId}
        presetItemId={editing ? undefined : params.itemId}
        edit={editing ? original.data : undefined}
      />
    );
  }
  return (
    <SafeAreaScreen>
      <AppHeader title={title} showBack />
      {body}
    </SafeAreaScreen>
  );
}

function methodOf(r: Receipt): PaymentMethod {
  if (compareAmounts(r.paidAmount, r.total) >= 0) return 'CASH';
  return compareAmounts(r.paidAmount, '0') === 0 ? 'CREDIT' : 'PARTIAL';
}

function linesOf(r: Receipt): DraftLine[] {
  return r.lines.map((l) =>
    l.manual || !l.itemId || !l.batchId
      ? {
          key: nextKey(),
          kind: 'manual' as const,
          name: l.name,
          qty: String(l.quantity),
          price: l.unitPrice,
        }
      : {
          key: nextKey(),
          kind: 'stock' as const,
          itemId: l.itemId,
          name: l.name,
          unit: l.unit ?? '',
          batches: [
            {
              id: l.batchId,
              batchNo: l.batchNo,
              expiryDate: l.expiryDate,
              quantity: l.quantity,
              expired: false,
              expiringSoon: false,
            },
          ],
          batchId: l.batchId,
          qty: String(l.quantity),
          price: l.unitPrice,
          fromEdit: true,
        },
  );
}

function SaleForm({
  orgId,
  isClinic,
  canAddItem,
  canViewItems,
  presetClientId,
  presetItemId,
  edit,
}: {
  orgId: string;
  isClinic: boolean;
  canAddItem: boolean;
  canViewItems: boolean;
  presetClientId?: string;
  presetItemId?: string;
  edit?: Receipt;
}) {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const toast = useToast();
  const paperOrg = usePaperOrg(orgId);
  const paperTheme = usePaperTheme(orgId);
  // A correction keeps the original's currency; a new receipt takes the setting.
  const currency: ReceiptCurrency = edit?.currency ?? paperTheme?.currency ?? 'IQD';
  const money = useSalesMoney(currency);
  const amounts = useAmountLabels(currency);
  const { createReceipt, reissueReceipt } = useSalesMutations(orgId);
  const saving = createReceipt.isPending || reissueReceipt.isPending;
  const [requestId] = useState(newRequestId);

  const [query, setQuery] = useState('');
  const search = useDebouncedValue(query, 250);
  const sellable = useSellableItems(orgId, search);
  const [scanning, setScanning] = useState(false);

  const [date, setDate] = useState(() => edit?.saleDate ?? businessToday());
  const [client, setClient] = useState<PickedClient | null>(() =>
    edit?.clientId ? { id: edit.clientId, name: edit.customerName ?? '' } : null,
  );
  const [customerName, setCustomerName] = useState(() =>
    edit && !edit.clientId ? (edit.customerName ?? '') : '',
  );
  const [customerSearch, setCustomerSearch] = useState('');
  const [lines, setLines] = useState<DraftLine[]>(() => (edit ? linesOf(edit) : []));
  const [method, setMethod] = useState<PaymentMethod>(() => (edit ? methodOf(edit) : 'CASH'));
  const [paid, setPaid] = useState(() =>
    edit && methodOf(edit) === 'PARTIAL' ? edit.paidAmount : '',
  );
  const [due, setDue] = useState(() => edit?.dueDate ?? '');
  const [note, setNote] = useState(() => edit?.note ?? '');
  const [reason, setReason] = useState('');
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
      const same = prev.find((l) => l.kind === 'stock' && l.itemId === item.id);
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
  /** The picker's "−": one less of that material (the line goes at zero). */
  function takeItem(itemId: string) {
    setLines((prev) =>
      prev.flatMap((l) => {
        if (l.kind !== 'stock' || l.itemId !== itemId) return [l];
        const q = (parseQty(l.qty) ?? 1) - 1;
        return q > 0 ? [{ ...l, qty: String(q) }] : [];
      }),
    );
  }
  const countOf = (itemId: string) =>
    lines.reduce(
      (a, l) => (l.kind === 'stock' && l.itemId === itemId ? a + (parseQty(l.qty) ?? 0) : a),
      0,
    );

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
  /** A stock line with several batches: the next batch on each tap. */
  const nextBatch = (key: string) =>
    setLines((prev) =>
      prev.map((l) => {
        if (l.key !== key || l.kind !== 'stock' || l.batches.length < 2) return l;
        const i = l.batches.findIndex((b) => b.id === l.batchId);
        return { ...l, batchId: l.batches[(i + 1) % l.batches.length]!.id };
      }),
    );

  const lineErrors = useMemo(
    () =>
      Object.fromEntries(
        lines.map((l) => {
          const q = parseQty(l.qty);
          const p = normalizePrice(l.price);
          let e: string | null = null;
          if (q == null || p == null) e = t('form.badNumber');
          else if (l.kind === 'stock' && !l.fromEdit) {
            const b = l.batches.find((x) => x.id === l.batchId);
            if (b && q > b.quantity) e = t('sale.stockLeft', { count: b.quantity });
          } else if (l.kind === 'manual' && !l.name.trim()) e = t('form.required');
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
    if (!client && customerSearch.trim()) return t('sale.pickFromResults');
    if (method === 'PARTIAL' && paidAmount === '') return t('form.badNumber');
    if (compareAmounts(paidAmount || '0', total) > 0) return t('sale.paidTooMuch');
    if (hasDebt && !client) return t('sale.needCustomer');
    if (hasDebt && due.trim() && !isValidIsoDate(due.trim())) return t('form.badDate');
    if (edit && !reason.trim()) return t('sale.needReason');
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
    const input = {
      requestId,
      clientId: client?.id ?? null,
      ...(!client && customerName.trim() ? { customerName: customerName.trim() } : {}),
      saleDate: date.trim(),
      lines: body,
      paidAmount: paidAmount || '0',
      dueDate: hasDebt && due.trim() ? due.trim() : null,
      note: note.trim() || null,
    };
    const onError = (e: unknown) => toast.show({ tone: 'danger', message: salesErrorMessage(e) });
    if (edit) {
      reissueReceipt.mutate(
        { receiptId: edit.id, input: { ...input, reason: reason.trim() } },
        {
          onSuccess: (r) => {
            toast.show({ tone: 'success', message: t('sale.edited', { no: r.receiptNo }) });
            router.replace(Routes.orgReceipt(orgId, r.id) as never);
          },
          onError,
        },
      );
      return;
    }
    createReceipt.mutate(input, {
      onSuccess: (r) => {
        toast.show({ tone: 'success', message: t('sale.saved', { no: r.receiptNo }) });
        router.replace(Routes.orgReceipt(orgId, r.id) as never);
      },
      onError,
    });
  };

  // The picker shows at most three rows in a fixed-height box that scrolls on
  // its own (clinic and office alike), so the receipt and its actions stay in
  // reach however many items match. Rows have a fixed height so three always
  // fit. The list is not capped: the next page loads as the box nears its end.
  const results = sellable.items;
  // Three text lines in Cairo (with its glyph padding) need ~76px; when purchase
  // prices are shown, the price has a line of its own, never sharing the batch's.
  const PICK_ROW = results.some((i) => i.purchasePrice != null)
    ? POS_PICK_ROW + POS_PICK_LINE
    : POS_PICK_ROW;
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

  return (
    <>
      <FormScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 12,
          paddingBottom: theme.spacing.huge,
        }}
      >
        {presetClosed ? <Notice text={t('sell.closed')} /> : null}
        {presetError ? <Notice text={t('sell.notFound')} /> : null}
        {edit ? (
          <Notice icon="create-outline" text={t('sale.editIntro', { no: edit.receiptNo })} />
        ) : null}

        {/* `.v3search` — the purple item search with the camera-scan button. */}
        <Row gap="sm" style={pos.search}>
          <Ionicons name="search-outline" size={18} color={POS.purple} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('sale.searchItems')}
            placeholderTextColor="#8f7aae"
            returnKeyType="search"
            autoCorrect={false}
            onSubmitEditing={onSubmitSearch}
            accessibilityLabel={t('sale.searchItems')}
            testID="sale-item-search"
            style={{ flex: 1, fontSize: 13, color: POS.heading, paddingVertical: 0 }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('form.scan')}
            onPress={() => setScanning(true)}
            testID="sale-item-scan"
            style={pos.searchScan}
          >
            <Ionicons name="barcode-outline" size={19} color={POS.purple} />
          </Pressable>
        </Row>
        <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Text weight="bold" style={{ fontSize: 14, color: POS.heading, flex: 1 }}>
            {t('sale.pickItems')}
          </Text>
          {canAddItem ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(Routes.orgItemNew(orgId) as never)}
              testID="sale-new-item"
              hitSlop={6}
            >
              <Text weight="bold" style={{ color: POS.green, fontSize: 12 }}>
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
            borderRadius: 13,
            borderWidth: 1,
            borderColor: POS.line,
            backgroundColor: '#fff',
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
          >
            {results.map((i) => {
              const ok = sellableBatches(i.batches);
              const stock = ok.reduce((a, b) => a + b.quantity, 0);
              const first = ok[0];
              const count = countOf(i.id);
              return (
                <Pressable
                  key={i.id}
                  testID={`sale-pick-${i.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={i.name}
                  onPress={() => addItem(i)}
                  style={[pos.product, { height: PICK_ROW }]}
                >
                  {/* The material's image (or its type icon). */}
                  <View style={pos.thumb}>
                    {i.imageUrl ? (
                      <Image
                        source={{ uri: i.imageUrl }}
                        style={{ width: '100%', height: '100%' }}
                        contentFit="cover"
                        accessibilityIgnoresInvertColors
                      />
                    ) : (
                      <Ionicons name="cube-outline" size={20} color={POS.green} />
                    )}
                  </View>
                  <View style={{ flex: 1, rowGap: 0, justifyContent: 'center' }}>
                    <Text weight="bold" style={{ fontSize: 13 }} numberOfLines={1}>
                      {i.name}
                    </Text>
                    <Text style={{ color: POS.sub, fontSize: 11 }} numberOfLines={1}>
                      {`${t('items.available', { count: stock })} · ${money(i.salePrice)}`}
                    </Text>
                    {first ? (
                      <Text
                        testID={`sale-pick-batch-${i.id}`}
                        style={{ color: POS.sub, fontSize: 11 }}
                        numberOfLines={1}
                      >
                        {t('sale.batchSub', {
                          batch: first.batchNo ?? '—',
                          expiry: first.expiryDate ? formatDate(first.expiryDate) : '—',
                        })}
                      </Text>
                    ) : null}
                    {/* Purchase price — only sent to members with inventory.cost.read. */}
                    {i.purchasePrice != null ? (
                      <Text
                        testID={`sale-pick-cost-${i.id}`}
                        style={{ color: POS.sub, fontSize: 11 }}
                        numberOfLines={1}
                      >
                        {t('items.cost', { amount: money(i.purchasePrice) })}
                      </Text>
                    ) : null}
                  </View>
                  <Row gap="xs" style={{ alignItems: 'center' }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`− ${i.name}`}
                      disabled={count === 0}
                      onPress={() => takeItem(i.id)}
                      testID={`sale-pick-minus-${i.id}`}
                      style={[pos.step, { backgroundColor: POS.minusBg, opacity: count ? 1 : 0.5 }]}
                    >
                      <Text weight="bold" style={{ color: POS.minus, fontSize: 18 }}>
                        −
                      </Text>
                    </Pressable>
                    <Text
                      testID={`sale-pick-count-${i.id}`}
                      style={{ minWidth: 20, textAlign: 'center', fontSize: 14, fontWeight: '800' }}
                    >
                      {count}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`+ ${i.name}`}
                      onPress={() => addItem(i)}
                      testID={`sale-pick-plus-${i.id}`}
                      style={[pos.step, { backgroundColor: POS.plusBg }]}
                    >
                      <Text weight="bold" style={{ color: POS.green, fontSize: 18 }}>
                        +
                      </Text>
                    </Pressable>
                  </Row>
                </Pressable>
              );
            })}
            {sellable.isFetchingNextPage ? (
              <View style={{ height: PICK_ROW / 2, justifyContent: 'center' }}>
                <ActivityIndicator size="small" color={POS.green} testID="sale-pick-more" />
              </View>
            ) : null}
            {!sellable.isLoading && results.length === 0 ? (
              <Text style={{ color: INK.muted, fontSize: 12, padding: 12 }}>
                {t('sale.noItems')}
              </Text>
            ) : null}
          </ScrollView>
        </View>

        <PaperFrame theme={paperTheme}>
          <PaperHeader org={paperOrg} />
          <PaperMetaBox>
            <PaperMeta label={t('sale.receiptNo')}>{t('sale.receiptNoAuto')}</PaperMeta>
            <PaperMeta label={t('sale.date')}>
              <PaperField>
                <PaperInput
                  value={date}
                  onChangeText={setDate}
                  keyboardType="numbers-and-punctuation"
                  testID="sale-date"
                  accessibilityLabel={t('sale.date')}
                  bold
                />
              </PaperField>
            </PaperMeta>
            <PaperMeta label={t('sale.customer')} wide>
              <ClientPicker
                organizationId={orgId}
                isClinic={isClinic}
                value={client}
                onChange={setClient}
                customerName={customerName}
                onCustomerNameChange={setCustomerName}
                onSearchChange={setCustomerSearch}
              />
            </PaperMeta>
          </PaperMetaBox>

          <ManualButton
            label={t('sale.manual')}
            onPress={() =>
              setLines((prev) => [
                ...prev,
                { key: nextKey(), kind: 'manual', name: '', qty: '1', price: '' },
              ])
            }
          />

          <PaperTableFrame rows={lines.length} minRows={4}>
            {lines.map((l) => (
              <LineRow
                key={l.key}
                line={l}
                error={lineErrors[l.key] ?? null}
                onChange={(patch) => update(l.key, patch)}
                onRemove={() => remove(l.key)}
                onNextBatch={() => nextBatch(l.key)}
              />
            ))}
          </PaperTableFrame>
          {lines.length === 0 ? (
            <Text style={{ color: INK.muted, fontSize: 11, textAlign: 'center' }}>
              {t('sale.emptyLines')}
            </Text>
          ) : null}

          <PaperTotal amount={total} currency={currency} testID="sale-total" />
          <Row gap="sm">
            {(
              [
                ['CASH', t('sale.cash')],
                ['PARTIAL', t('sale.partial')],
                ['CREDIT', t('sale.credit')],
              ] as const
            ).map(([m, label]) => {
              const on = method === m;
              return (
                <Pressable
                  key={m}
                  testID={`sale-method-${m}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={label}
                  onPress={() => {
                    setMethod(m);
                    if (m === 'PARTIAL') setPaid('0');
                  }}
                  style={[
                    pos.pay,
                    on
                      ? { backgroundColor: POS.greenSoft, borderColor: POS.greenBorder }
                      : { backgroundColor: '#fff', borderColor: POS.line },
                  ]}
                >
                  <Text
                    weight={on ? 'bold' : 'regular'}
                    style={{ fontSize: 11, color: on ? POS.green : POS.heading }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </Row>
          {!client && method !== 'CASH' ? (
            <Text style={{ color: theme.colors.danger, fontSize: 11 }}>
              {t('sale.unnamedHint')}
            </Text>
          ) : null}
          <PaperBalances>
            <PaperBalance
              label={amounts.paid}
              value={
                <PaperField>
                  <PaperInput
                    value={method === 'PARTIAL' ? paid : groupDigits(paidAmount || '0')}
                    onChangeText={setPaid}
                    editable={method === 'PARTIAL'}
                    keyboardType="number-pad"
                    placeholder="0"
                    accessibilityLabel={amounts.paid}
                    testID="sale-paid"
                    bold
                  />
                </PaperField>
              }
            />
            <PaperBalance
              label={t('sale.remaining')}
              value={
                <View style={{ minHeight: 33, justifyContent: 'center' }}>
                  <Text
                    testID="sale-remaining"
                    weight="bold"
                    style={{ color: hasDebt ? theme.colors.danger : POS.heading, fontSize: 14 }}
                  >
                    {money(remaining)}
                  </Text>
                </View>
              }
            />
            <PaperBalance
              wide
              label={t('sale.dueDate')}
              value={
                <PaperField>
                  <PaperInput
                    value={due}
                    onChangeText={setDue}
                    editable={hasDebt}
                    placeholder={hasDebt ? '2026-12-30' : '—'}
                    keyboardType="numbers-and-punctuation"
                    accessibilityLabel={t('sale.dueDate')}
                    testID="sale-due"
                    bold
                  />
                </PaperField>
              }
            />
          </PaperBalances>
          <NoteField
            label={t('sale.note')}
            value={note}
            onChangeText={setNote}
            placeholder={t('sale.optional')}
          />
          <PaperSign />
        </PaperFrame>

        {edit ? (
          <Input
            label={t('sale.editReason')}
            value={reason}
            onChangeText={setReason}
            maxLength={500}
            multiline
            error={submitted && !reason.trim() ? t('form.required') : undefined}
            testID="sale-edit-reason"
          />
        ) : null}
        {submitted && formError ? <Notice text={formError} /> : null}
        <DesignButton
          tone="purple"
          icon="checkmark"
          label={edit ? t('sale.editSave') : t('sale.save')}
          onPress={submit}
          loading={saving}
          testID="sale-save"
          style={{ alignSelf: 'stretch', minHeight: 45, borderRadius: 14 }}
        />
      </FormScrollView>
      <BarcodeScannerModal
        visible={scanning}
        onClose={() => setScanning(false)}
        onScanned={onScanned}
      />
    </>
  );
}

/** A borderless input inside a paper field / cell, in the paper's ink. */
function PaperInput({
  bold,
  center,
  style,
  ...props
}: ComponentProps<typeof TextInput> & { bold?: boolean; center?: boolean }) {
  const { colors: P } = usePaper();
  return (
    <TextInput
      placeholderTextColor={INK.muted}
      {...props}
      style={[
        {
          color: P.ink,
          fontSize: 13,
          padding: 0,
          fontWeight: bold ? '700' : '400',
          textAlign: center ? 'center' : undefined,
          opacity: props.editable === false ? 0.85 : 1,
        },
        style,
      ]}
    />
  );
}

/** "إدخال يدوي" — the soft, template-coloured button that adds a free row. */
function ManualButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors: P } = usePaper();
  return (
    <Row>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        testID="sale-manual"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          columnGap: 5,
          backgroundColor: P.soft,
          borderWidth: 1,
          borderColor: P.accent,
          borderRadius: 8,
          paddingHorizontal: 11,
          paddingVertical: 7,
        }}
      >
        <Ionicons name="add" size={15} color={P.accent} />
        <Text weight="bold" style={{ color: P.accent, fontSize: 12 }}>
          {label}
        </Text>
      </Pressable>
    </Row>
  );
}

/** "ملاحظات" — the label over a full-width field with the dotted underline. */
function NoteField({
  label,
  value,
  onChangeText,
  placeholder,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
}) {
  const { colors: P } = usePaper();
  return (
    <View style={{ rowGap: 4, borderTopWidth: 1, borderTopColor: P.accent, paddingTop: 8 }}>
      <Text weight="bold" style={{ color: P.ink, fontSize: 11 }}>
        {label}
      </Text>
      <View
        style={{
          borderBottomWidth: 1,
          borderStyle: 'dotted',
          borderColor: P.ink,
          backgroundColor: '#ffffff99',
          paddingHorizontal: 8,
          paddingVertical: 7,
        }}
      >
        <PaperInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          maxLength={500}
          accessibilityLabel={label}
          testID="sale-note"
        />
      </View>
    </View>
  );
}

/** One editable table row: total | name (+ batch, "🗑 حذف") | count | price. */
function LineRow({
  line: l,
  error,
  onChange,
  onRemove,
  onNextBatch,
}: {
  line: DraftLine;
  error: string | null;
  onChange: (patch: Partial<DraftLine>) => void;
  onRemove: () => void;
  onNextBatch: () => void;
}) {
  const { t } = useTranslation('sales');
  const theme = useTheme();
  const { colors: P } = usePaper();
  const batch = l.kind === 'stock' ? l.batches.find((b) => b.id === l.batchId) : undefined;
  const cellInput = {
    backgroundColor: PAPER_FIXED.cellInput,
    borderWidth: 1,
    borderColor: PAPER_FIXED.cellInputBorder,
    borderRadius: 5,
    paddingVertical: 4,
    paddingHorizontal: 2,
    fontSize: 12,
  };
  return (
    <View testID={`sale-line-${l.kind === 'stock' ? l.itemId : 'manual'}`}>
      <PaperTr>
        <PaperCell w={PAPER_COLUMNS[0]} first bold>
          {groupDigits(lineTotal(normalizePrice(l.price) ?? '0', parseQty(l.qty) ?? 0))}
        </PaperCell>
        <PaperCell w={PAPER_COLUMNS[1]}>
          <View style={{ rowGap: 2 }}>
            {l.kind === 'manual' ? (
              <PaperInput
                value={l.name}
                onChangeText={(v) => onChange({ name: v })}
                placeholder={t('sale.manualPlaceholder')}
                maxLength={160}
                accessibilityLabel={t('sale.manualName')}
                testID={`sale-name-${l.key}`}
                style={[cellInput, { textAlign: 'center' }]}
              />
            ) : (
              <Text
                weight="bold"
                style={{ color: P.ink, fontSize: 12, textAlign: 'center' }}
                numberOfLines={2}
              >
                {l.name}
              </Text>
            )}
            {l.kind === 'stock' && batch ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('sale.batchPick')}
                disabled={l.batches.length < 2}
                onPress={onNextBatch}
                testID={`sale-batch-${l.key}`}
              >
                <Text style={{ color: P.muted, fontSize: 10, textAlign: 'center' }}>
                  {[batch.batchNo, batch.expiryDate ? formatDate(batch.expiryDate) : null]
                    .filter(Boolean)
                    .join(' · ')}
                  {l.batches.length > 1 ? ' ▾' : ''}
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('sale.removeLine')}
              onPress={onRemove}
              hitSlop={6}
              testID={`sale-remove-${l.key}`}
            >
              <Text style={{ color: PAPER_FIXED.danger, fontSize: 10, textAlign: 'center' }}>
                🗑 {t('sale.deleteLine')}
              </Text>
            </Pressable>
          </View>
        </PaperCell>
        <PaperCell w={PAPER_COLUMNS[2]}>
          <PaperInput
            value={l.qty}
            onChangeText={(v) => onChange({ qty: v })}
            keyboardType="number-pad"
            accessibilityLabel={t('sale.colQty')}
            testID={`sale-qty-${l.key}`}
            center
            style={cellInput}
          />
        </PaperCell>
        <PaperCell w={PAPER_COLUMNS[3]}>
          <PaperInput
            value={l.price}
            onChangeText={(v) => onChange({ price: v })}
            keyboardType="number-pad"
            accessibilityLabel={t('sale.colPrice')}
            testID={`sale-price-${l.key}`}
            center
            style={cellInput}
          />
        </PaperCell>
      </PaperTr>
      {error ? (
        <Text
          style={{
            color: theme.colors.danger,
            fontSize: 11,
            paddingHorizontal: 6,
            paddingVertical: 3,
          }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const POS_PICK_ROW = 84;
/** One more text line in a picker row. */
const POS_PICK_LINE = 26;

const pos = {
  search: {
    alignItems: 'center' as const,
    backgroundColor: POS.purpleSoft,
    borderWidth: 1,
    borderColor: POS.purpleBorder,
    borderRadius: 14,
    paddingVertical: 9,
    paddingHorizontal: 12,
    minHeight: 55,
  },
  searchScan: {
    width: 35,
    height: 35,
    borderRadius: 9,
    backgroundColor: POS.purpleSoft,
    borderWidth: 1,
    borderColor: POS.purpleBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  product: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    columnGap: 9,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: POS.line,
  },
  thumb: {
    width: 42,
    height: 42,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: POS.thumbBorder,
    backgroundColor: POS.thumbBg,
    overflow: 'hidden' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  step: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  pay: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 9,
    alignItems: 'center' as const,
  },
};
