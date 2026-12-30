import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';

import { DesignButton, INK, Notice, useFieldStyle } from '@/components/designKit';
import { useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { FormScrollView, Row } from '@/components/layout';
import { BottomSheet } from '@/components/overlays';
import { Text } from '@/components/typography';
import { DateFieldInput } from '@/features/farmShared';
import { businessToday } from '@/lib/businessDate';
import { useTheme } from '@/theme';
import { normalizeIsoDate } from '@/utils/localDate';
import { newRequestId } from '@/utils/requestId';

import { financeErrorMessage } from '../errors';
import { useFinanceMutations } from '../hooks';
import { useFinanceMoney } from '../money';
import type { Purchase } from '../types';

/**
 * "تسجيل مرتجع شراء" (`returnForm25('purchase')`): per-line quantity ≤ what
 * is still returnable, the reason and a date between the purchase date and
 * today. The server takes the stock out of the same batch, lowers what is owed
 * to the supplier first and records the rest as refunded.
 */
export function PurchaseReturnSheet({
  visible,
  onClose,
  organizationId,
  purchase,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  purchase: Purchase;
}) {
  const theme = useTheme();
  const { t } = useTranslation('finance');
  const money = useFinanceMoney();
  const toast = useToast();
  const field = useFieldStyle('pink');
  const { createPurchaseReturn } = useFinanceMutations(organizationId);
  const [requestId, setRequestId] = useState(newRequestId);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [date, setDate] = useState(businessToday);
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setRequestId(newRequestId());
    setQty({});
    setDate(businessToday());
    setReason('');
    setSubmitted(false);
  }, [visible]);

  const returnable = purchase.lines.filter((l) => l.returnableQuantity > 0 && l.batchId);
  const chosen = returnable
    .map((l) => ({ line: l, q: Number(qty[l.id] || 0) }))
    .filter((x) => Number.isInteger(x.q) && x.q > 0);
  const tooMuch = returnable.some((l) => Number(qty[l.id] || 0) > l.returnableQuantity);
  const day = normalizeIsoDate(date.trim());
  const error =
    chosen.length === 0
      ? t('returnForm.needQty')
      : tooMuch
        ? t('errors.PURCHASE_RETURN_EXCEEDS')
        : !reason.trim()
          ? t('form.required')
          : !day || day > businessToday() || day < purchase.purchaseDate
            ? t('returnForm.badDate')
            : null;

  const submit = () => {
    setSubmitted(true);
    if (error || !day) return;
    createPurchaseReturn.mutate(
      {
        purchaseId: purchase.id,
        input: {
          requestId,
          returnDate: day,
          reason: reason.trim(),
          lines: chosen.map((x) => ({ lineId: x.line.id, quantity: x.q })),
        },
      },
      {
        onSuccess: () => {
          toast.show({ tone: 'success', message: t('returnForm.saved') });
          onClose();
        },
        onError: (e) => toast.show({ tone: 'danger', message: financeErrorMessage(e) }),
      },
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('returnForm.title')}
      titleColor={field.titleColor}
    >
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        <Notice text={t('returnForm.intro')} />
        {returnable.length === 0 ? (
          <Text style={{ color: INK.muted }}>{t('returnForm.nothing')}</Text>
        ) : (
          returnable.map((l) => (
            <View
              key={l.id}
              style={{
                borderWidth: 1,
                borderColor: theme.colors.border,
                borderRadius: 12,
                padding: 10,
              }}
            >
              <Row gap="sm" style={{ alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text weight="bold" style={{ fontSize: 13 }}>
                    {l.name}
                  </Text>
                  <Text style={{ color: INK.muted, fontSize: 11 }}>
                    {t('returnForm.returnable', { count: l.returnableQuantity })} ·{' '}
                    {money(l.unitCost)}
                  </Text>
                </View>
                <TextInput
                  value={qty[l.id] ?? ''}
                  onChangeText={(v) => setQty((p) => ({ ...p, [l.id]: v.replace(/[^\d]/g, '') }))}
                  keyboardType="number-pad"
                  placeholder="0"
                  accessibilityLabel={l.name}
                  testID={`preturn-qty-${l.id}`}
                  style={{
                    width: 60,
                    textAlign: 'center',
                    borderWidth: 1,
                    borderColor: field.fieldStyle.borderColor,
                    backgroundColor: field.fieldStyle.backgroundColor,
                    borderRadius: 10,
                    paddingVertical: 6,
                    color: theme.colors.textPrimary,
                  }}
                />
              </Row>
            </View>
          ))
        )}
        <DateFieldInput
          label={t('returnForm.date')}
          value={date}
          onChangeText={setDate}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Input
          label={t('returnForm.reason')}
          required
          value={reason}
          onChangeText={setReason}
          maxLength={300}
          testID="preturn-reason"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        {submitted && error ? <Notice text={error} /> : null}
        <DesignButton
          tone="pink"
          icon="return-down-back-outline"
          label={t('returnForm.save')}
          onPress={submit}
          loading={createPurchaseReturn.isPending}
          disabled={returnable.length === 0}
          testID="preturn-save"
          style={{ alignSelf: 'stretch' }}
        />
      </FormScrollView>
    </BottomSheet>
  );
}
