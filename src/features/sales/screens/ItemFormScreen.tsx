import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { IconButton } from '@/components/actions';
import {
  DesignButton,
  FilterChip,
  INK,
  Notice,
  SectionHero,
  useFieldStyle,
} from '@/components/designKit';
import { EmptyState, ErrorState, Loading, useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { FormScrollView, Row, SafeAreaScreen } from '@/components/layout';
import { LocalImageUploader } from '@/components/media';
import { AppHeader } from '@/components/navigation';
import { Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { isDoseItemType } from '@/features/doseCalculator/dose';
import { DateFieldInput, isValidIsoDate } from '@/features/farmShared';
import {
  DoseProfileEditor,
  doseConcInvalid,
  doseDraftOf,
  type DoseDraft,
} from '@/features/orgTools/components/DoseProfileEditor';
import { fieldErrors } from '@/lib';
import type { LocalFile, PresignProvider } from '@/services/files/types';
import { useMediaUpload } from '@/services/media';
import { useTheme } from '@/theme';
import { newRequestId } from '@/utils/requestId';

import { salesApi } from '../api';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { salesErrorMessage } from '../errors';
import { useInventoryItem, useSalesMutations } from '../hooks';
import { normalizePrice, parseCount } from '../money';
import { ITEM_TYPES, type InventoryItemDetail, type ItemInput, type ItemType } from '../types';
import { useSalesCaps } from '../useSalesCaps';

/**
 * Routes `/org-sales/[organizationId]/items/new` and `…/items/edit?itemId=` —
 * "إضافة مادة" / "تعديل المادة". The type is required (chips); name, unit,
 * sale price and — on create — the opening batch (quantity, batch no.,
 * expiry). Pharma details, barcode (typed or scanned) and a photo are
 * optional. The purchase price field exists only for `inventory.cost.read`.
 */
export default function ItemFormScreen() {
  const { t } = useTranslation('sales');
  const params = useLocalSearchParams<{ organizationId: string; itemId?: string }>();
  const orgId = params.organizationId ?? '';
  const caps = useSalesCaps(orgId);
  const editing = Boolean(params.itemId);
  const item = useInventoryItem(orgId, params.itemId);
  const title = editing ? t('form.editTitle') : t('form.newTitle');

  if (caps.ready && !caps.canManageItems) {
    return (
      <SafeAreaScreen>
        <AppHeader title={title} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  if (editing && !item.data) {
    return (
      <SafeAreaScreen>
        <AppHeader title={title} showBack />
        {item.error ? (
          <ErrorState error={item.error} onRetry={() => void item.refetch()} />
        ) : (
          <Loading fill />
        )}
      </SafeAreaScreen>
    );
  }
  return (
    <SafeAreaScreen>
      <AppHeader title={title} showBack />
      <ItemForm
        orgId={orgId}
        item={item.data ?? null}
        canSeeCost={caps.canSeeCost}
        isClinic={caps.isClinic}
      />
    </SafeAreaScreen>
  );
}

const s = (v: string): string | null => (v.trim() ? v.trim() : null);

function ItemForm({
  orgId,
  item,
  canSeeCost,
  isClinic,
}: {
  orgId: string;
  item: InventoryItemDetail | null;
  canSeeCost: boolean;
  /** Slice C: clinics record dose regimens (V36); V47 offices have no calculator. */
  isClinic: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const { t: tc } = useTranslation('common');
  const toast = useToast();
  const field = useFieldStyle('blue');
  const m = useSalesMutations(orgId);
  const [requestId] = useState(newRequestId);

  const [itemType, setItemType] = useState<ItemType | null>(item?.itemType ?? null);
  const [name, setName] = useState(item?.name ?? '');
  const [unit, setUnit] = useState(item?.unit ?? '');
  const [barcode, setBarcode] = useState(item?.barcode ?? '');
  const [salePrice, setSalePrice] = useState(item?.salePrice ?? '');
  const [purchasePrice, setPurchasePrice] = useState(item?.purchasePrice ?? '');
  const [threshold, setThreshold] = useState(
    item?.lowStockThreshold != null ? String(item.lowStockThreshold) : '',
  );
  const [quantity, setQuantity] = useState('');
  const [batchNo, setBatchNo] = useState('');
  const [expiry, setExpiry] = useState('');
  const [activeIngredient, setActiveIngredient] = useState(item?.activeIngredient ?? '');
  const [company, setCompany] = useState(item?.company ?? '');
  const [concentration, setConcentration] = useState(item?.concentration ?? '');
  const [packageSize, setPackageSize] = useState(item?.packageSize ?? '');
  const [notes, setNotes] = useState(item?.notes ?? '');
  const [more, setMore] = useState(
    Boolean(
      item &&
      (item.activeIngredient ||
        item.company ||
        item.concentration ||
        item.packageSize ||
        item.notes),
    ),
  );
  const [dose, setDose] = useState<DoseDraft>(() => doseDraftOf(item?.dose));
  /** `undefined` = unchanged; `null` = removed; a key = a new upload. */
  const [imageKey, setImageKey] = useState<string | null | undefined>(undefined);
  const [preview, setPreview] = useState<string | null>(item?.imageUrl ?? null);
  const [scanning, setScanning] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

  const provider = useMemo<PresignProvider>(
    () => ({
      requestUpload: (file) =>
        salesApi.imageUpload(orgId, {
          filename: file.name,
          mimeType: file.mimeType,
          size: file.size || 1,
        }),
    }),
    [orgId],
  );
  const upload = useMediaUpload(provider);
  useEffect(() => {
    if (upload.status === 'error')
      toast.show({ tone: 'danger', message: salesErrorMessage(upload.error) });
  }, [upload.status, upload.error, toast]);

  const price = normalizePrice(salePrice);
  const cost = purchasePrice.trim() ? normalizePrice(purchasePrice) : null;
  const qty = quantity.trim() ? parseCount(quantity) : 0;
  const thr = threshold.trim() ? parseCount(threshold) : null;
  const errors = {
    itemType: !itemType ? t('form.pickType') : undefined,
    name: !name.trim() ? t('form.required') : undefined,
    unit: !unit.trim() ? t('form.required') : undefined,
    salePrice: price == null ? t('form.badNumber') : undefined,
    purchasePrice: purchasePrice.trim() && cost == null ? t('form.badNumber') : undefined,
    threshold: threshold.trim() && thr == null ? t('form.badNumber') : undefined,
    quantity: !item && qty == null ? t('form.badNumber') : undefined,
    expiry:
      !item && expiry.trim() && !isValidIsoDate(expiry.trim()) ? t('form.badDate') : undefined,
    doseConcentration: isClinic && doseConcInvalid(dose) ? t('form.badNumber') : undefined,
  };
  const err = (k: keyof typeof errors, server?: string) =>
    (submitted ? errors[k] : undefined) ?? (server ? serverErrors[server] : undefined);

  /**
   * The same camera / gallery picker as the pet-owner registration photo
   * (`LocalImageUploader`: tile → "التقاط صورة" / "اختيار من المعرض" sheet →
   * shared crop editor → preview with remove). The picked file is uploaded at
   * once; on failure the previous image comes back.
   */
  const changeImage = async (file: LocalFile | null) => {
    const before = preview;
    if (!file) {
      upload.reset();
      setPreview(null);
      setImageKey(null);
      return;
    }
    setPreview(file.uri);
    try {
      const res = await upload.upload(file);
      if (res) setImageKey(res.storageKey);
      else setPreview(before);
    } catch (e) {
      setPreview(before);
      toast.show({ tone: 'danger', message: salesErrorMessage(e) });
    }
  };

  const done = (saved: InventoryItemDetail) => {
    toast.show({ tone: 'success', message: t('form.saved') });
    if (item) router.back();
    else router.replace(Routes.orgItem(orgId, saved.id) as never);
  };
  const fail = (e: unknown) => {
    setServerErrors(fieldErrors(e));
    toast.show({ tone: 'danger', message: salesErrorMessage(e) });
  };

  const submit = () => {
    setSubmitted(true);
    if (Object.values(errors).some(Boolean) || !itemType || price == null) return;
    const base: ItemInput = {
      name: name.trim(),
      itemType,
      unit: unit.trim(),
      barcode: s(barcode),
      salePrice: price,
      lowStockThreshold: thr,
      activeIngredient: s(activeIngredient),
      company: s(company),
      concentration: s(concentration),
      packageSize: s(packageSize),
      notes: s(notes),
    };
    if (canSeeCost) base.purchasePrice = cost;
    if (imageKey !== undefined) base.imageKey = imageKey;
    // The profile is replaced as a whole; offices never send it (kept unchanged).
    if (isClinic) {
      base.dose = {
        concentration: s(dose.concentration),
        concUnit: dose.concUnit,
        rules: dose.rules,
      };
    }
    if (item) {
      m.updateItem.mutate(
        { itemId: item.id, input: { ...base, expectedVersion: item.version } },
        { onSuccess: done, onError: fail },
      );
    } else {
      m.createItem.mutate(
        {
          ...base,
          batch: { quantity: qty ?? 0, batchNo: s(batchNo), expiryDate: s(expiry) },
          clientRequestId: requestId,
        },
        { onSuccess: done, onError: fail },
      );
    }
  };

  const pending = m.createItem.isPending || m.updateItem.isPending || upload.status === 'uploading';
  const fieldProps = { fieldStyle: field.fieldStyle, labelColor: field.labelColor };

  return (
    <>
      <FormScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: theme.spacing.md,
          paddingBottom: theme.spacing.huge,
        }}
      >
        <SectionHero
          tone="blue"
          icon="cube-outline"
          title={item ? t('form.editTitle') : t('form.newTitle')}
          subtitle={t('form.intro')}
        />
        <View style={{ rowGap: 6 }}>
          <Text weight="bold" style={{ color: field.labelColor, fontSize: 12 }}>
            {t('form.type')} *
          </Text>
          <Row gap="sm" style={{ flexWrap: 'wrap', rowGap: 8 }}>
            {ITEM_TYPES.map((type) => (
              <FilterChip
                key={type}
                tone="blue"
                label={t(`itemTypes.${type}`)}
                selected={itemType === type}
                onPress={() => setItemType(type)}
                testID={`item-type-${type}`}
              />
            ))}
          </Row>
          {err('itemType') ? (
            <Text style={{ color: theme.colors.danger, fontSize: 12 }}>{err('itemType')}</Text>
          ) : null}
        </View>
        <Input
          label={t('form.name')}
          required
          value={name}
          onChangeText={setName}
          error={err('name', 'name')}
          maxLength={160}
          testID="item-name"
          {...fieldProps}
        />
        <Row gap="sm">
          <View style={{ flex: 1 }}>
            <Input
              label={t('form.unit')}
              required
              value={unit}
              onChangeText={setUnit}
              placeholder={t('form.unitPlaceholder')}
              error={err('unit', 'unit')}
              maxLength={40}
              testID="item-unit"
              {...fieldProps}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Input
              label={t('form.salePrice')}
              required
              value={salePrice}
              onChangeText={setSalePrice}
              keyboardType="number-pad"
              error={err('salePrice', 'salePrice')}
              testID="item-price"
              {...fieldProps}
            />
          </View>
        </Row>
        {canSeeCost ? (
          <Input
            label={t('form.purchasePrice')}
            value={purchasePrice}
            onChangeText={setPurchasePrice}
            keyboardType="number-pad"
            error={err('purchasePrice', 'purchasePrice')}
            testID="item-cost"
            {...fieldProps}
          />
        ) : null}
        {!item ? (
          <>
            <Row gap="sm">
              <View style={{ flex: 1 }}>
                <Input
                  label={t('form.quantity')}
                  value={quantity}
                  onChangeText={setQuantity}
                  keyboardType="number-pad"
                  placeholder="0"
                  error={err('quantity', 'batch.quantity')}
                  testID="item-qty"
                  {...fieldProps}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Input
                  label={t('form.batchNo')}
                  value={batchNo}
                  onChangeText={setBatchNo}
                  maxLength={64}
                  {...fieldProps}
                />
              </View>
            </Row>
            <DateFieldInput
              label={t('form.expiry')}
              value={expiry}
              onChangeText={setExpiry}
              {...fieldProps}
            />
          </>
        ) : null}
        <Input
          label={t('form.barcode')}
          value={barcode}
          onChangeText={setBarcode}
          autoCorrect={false}
          maxLength={64}
          error={serverErrors.barcode}
          rightSlot={
            <IconButton
              icon="barcode-outline"
              size="sm"
              accessibilityLabel={t('form.scan')}
              onPress={() => setScanning(true)}
            />
          }
          {...fieldProps}
        />
        <Input
          label={t('form.lowStockThreshold')}
          value={threshold}
          onChangeText={setThreshold}
          keyboardType="number-pad"
          placeholder="5"
          error={err('threshold', 'lowStockThreshold')}
          {...fieldProps}
        />
        <View style={{ rowGap: 6 }}>
          <Text weight="bold" style={{ color: field.labelColor, fontSize: 12 }}>
            {t('form.image')}
          </Text>
          <Row gap="md" style={{ alignItems: 'center' }}>
            <View testID="item-image">
              <LocalImageUploader
                shape="square"
                size={96}
                value={
                  preview ? { uri: preview, name: 'item-image', mimeType: 'image/jpeg' } : null
                }
                onChange={(file) => void changeImage(file)}
                disabled={upload.status === 'uploading'}
                edit={{ aspects: ['1:1', 'free'] }}
              />
            </View>
            {upload.status === 'uploading' ? (
              <Row gap="sm" style={{ alignItems: 'center' }}>
                <ActivityIndicator color={INK.muted} />
                <Text style={{ color: INK.muted, fontSize: 12 }}>{tc('media.uploading')}</Text>
              </Row>
            ) : null}
          </Row>
        </View>
        <Pressable accessibilityRole="button" onPress={() => setMore((v) => !v)}>
          <Text weight="bold" style={{ color: field.labelColor, fontSize: 13 }}>
            {more ? '▾ ' : '▸ '}
            {t('form.more')}
          </Text>
        </Pressable>
        {more ? (
          <View style={{ rowGap: theme.spacing.md }}>
            <Input
              label={t('form.activeIngredient')}
              value={activeIngredient}
              onChangeText={setActiveIngredient}
              maxLength={160}
              {...fieldProps}
            />
            <Input
              label={t('form.company')}
              value={company}
              onChangeText={setCompany}
              maxLength={160}
              {...fieldProps}
            />
            <Row gap="sm">
              <View style={{ flex: 1 }}>
                <Input
                  label={t('form.concentration')}
                  value={concentration}
                  onChangeText={setConcentration}
                  maxLength={80}
                  {...fieldProps}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Input
                  label={t('form.packageSize')}
                  value={packageSize}
                  onChangeText={setPackageSize}
                  maxLength={80}
                  {...fieldProps}
                />
              </View>
            </Row>
            <Input
              label={t('form.notes')}
              value={notes}
              onChangeText={setNotes}
              multiline
              maxLength={1000}
              {...fieldProps}
            />
          </View>
        ) : null}
        {isClinic && itemType && (isDoseItemType(itemType) || dose.rules.length > 0) ? (
          <DoseProfileEditor
            value={dose}
            onChange={setDose}
            itemType={itemType}
            activeIngredient={activeIngredient}
          />
        ) : null}
        {submitted && Object.values(errors).some(Boolean) ? (
          <Notice text={t('form.fixFields')} />
        ) : null}
        <DesignButton
          tone="blue"
          icon="checkmark"
          label={t('form.save')}
          onPress={submit}
          loading={pending}
          testID="item-save"
          style={{ alignSelf: 'stretch' }}
        />
      </FormScrollView>
      <BarcodeScannerModal
        visible={scanning}
        onClose={() => setScanning(false)}
        onScanned={(code) => {
          setScanning(false);
          setBarcode(code);
        }}
      />
    </>
  );
}
