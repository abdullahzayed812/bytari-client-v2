import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useToast } from '@/components/feedback';
import { Input, SearchInput } from '@/components/forms';
import { FormScrollView, Row } from '@/components/layout';
import { BottomSheet } from '@/components/overlays';
import { Text } from '@/components/typography';
import { DateFieldInput, isValidIsoDate } from '@/features/farmShared';
import { fieldErrors } from '@/lib';
import { businessToday } from '@/lib/businessDate';
import { useTheme } from '@/theme';
import { newRequestId } from '@/utils/requestId';

import { DesignButton, INK, Notice, useFieldStyle, useTone } from '../design';
import { clientAccountErrorMessage } from '../errors';
import { useAccountMutations, useDebtors } from '../hooks';
import { compareAmounts, isZero, normalizeAmount } from '../money';
import type { AccountEntry, Debtor } from '../types';

import { useMoney } from './AccountCards';

/** `2026-12-1` and `2026-12-01` both work; the server re-validates (no future date). */
function dateError(value: string, t: (k: string) => string): string | undefined {
  if (!value.trim()) return t('form.required');
  if (!isValidIsoDate(value.trim())) return t('form.badDate');
  return undefined;
}

/** `YYYY-M-D` → comparable `YYYY-MM-DD` (inputs are validated first). */
function padIso(v: string): string {
  const [y, m, d] = v.trim().split('-');
  return `${y}-${(m ?? '').padStart(2, '0')}-${(d ?? '').padStart(2, '0')}`;
}

/**
 * One idempotency key per opened form: a retry of the same submission (timeout,
 * double tap) replays the entry the server already posted, never a second one.
 */
function useRequestId(visible: boolean): string {
  const [id, setId] = useState(newRequestId);
  useEffect(() => {
    if (visible) setId(newRequestId());
  }, [visible]);
  return id;
}

/** `.sheet .formintro` — the tinted strip naming the client a form posts to. */
function FormIntro({ title, subtitle }: { title: string; subtitle?: string | null }) {
  const t = useTone('orange');
  return (
    <View
      style={{
        backgroundColor: t.soft,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: t.soft,
        borderStartWidth: 4,
        borderStartColor: t.b,
        padding: 12,
        rowGap: 2,
      }}
    >
      <Text weight="bold" style={{ color: t.b, fontSize: 14 }}>
        {title}
      </Text>
      {subtitle ? <Text style={{ color: t.text, fontSize: 12 }}>{subtitle}</Text> : null}
    </View>
  );
}

/**
 * "تسجيل تسديد دين" — the design's `paymentForm`: client (pre-selected from a
 * client page, or searched among the debtors by name / phone / ID), amount,
 * date, notes. "أدخل مبلغاً موجباً لا يتجاوز الدين الحالي".
 */
export function PaymentSheet({
  visible,
  onClose,
  organizationId,
  client,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  /** Pre-selected client and their current balance (from the account page). */
  client?: { id: string; displayName: string; balance: string } | null;
  onSaved?: (entry: AccountEntry) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const tt = t as unknown as (k: string) => string;
  const money = useMoney();
  const toast = useToast();
  const field = useFieldStyle('orange');
  const tone = useTone('orange');
  const { pay } = useAccountMutations(organizationId);
  const requestId = useRequestId(visible);

  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<Debtor | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const debtors = useDebtors(organizationId, search, visible && !client);

  useEffect(() => {
    if (!visible) return;
    setSearch('');
    setPicked(null);
    setAmount('');
    setDate(businessToday());
    setNote('');
    setSubmitted(false);
    setServerErrors({});
  }, [visible]);

  const target = client ?? (picked ? { ...picked, id: picked.clientId } : null);
  const normalized = normalizeAmount(amount);
  const amountInvalid =
    !normalized || (target != null && compareAmounts(normalized, target.balance) > 0);
  const amountError = submitted && amountInvalid ? t('form.amountWithinDebt') : serverErrors.amount;
  const dErr = submitted ? dateError(date, tt) : undefined;

  const submit = () => {
    setSubmitted(true);
    if (!target || amountInvalid || dateError(date, tt) || !normalized) return;
    pay.mutate(
      {
        clientId: target.id,
        input: {
          amount: normalized,
          entryDate: date.trim(),
          description: null,
          internalNote: note.trim() || null,
          requestId,
        },
      },
      {
        onSuccess: (entry) => {
          toast.show({ tone: 'success', message: t('payment.saved') });
          onSaved?.(entry);
          onClose();
        },
        onError: (e) => {
          setServerErrors(fieldErrors(e));
          toast.show({ tone: 'danger', message: clientAccountErrorMessage(e) });
        },
      },
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('payment.title')}
      titleColor={field.titleColor}
    >
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        {client ? (
          <FormIntro
            title={client.displayName}
            subtitle={t('payment.currentDebt', { amount: money(client.balance) })}
          />
        ) : (
          <View style={{ rowGap: theme.spacing.xs }}>
            <Text weight="bold" style={{ color: field.labelColor, fontSize: 12 }}>
              {t('payment.client')}
            </Text>
            {picked ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={picked.displayName}
                onPress={() => setPicked(null)}
              >
                <FormIntro
                  title={picked.displayName}
                  subtitle={t('payment.currentDebt', { amount: money(picked.balance) })}
                />
              </Pressable>
            ) : (
              <>
                <SearchInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder={t('debts.search')}
                  fieldStyle={field.fieldStyle}
                />
                <View style={{ rowGap: theme.spacing.xs }}>
                  {debtors.debtors.slice(0, 8).map((d) => (
                    <Pressable
                      key={d.clientId}
                      testID={`pick-${d.clientId}`}
                      accessibilityRole="button"
                      accessibilityLabel={d.displayName}
                      onPress={() => setPicked(d)}
                      style={({ pressed }) => ({
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        borderWidth: 1,
                        borderColor: tone.fieldBorder,
                        borderRadius: 12,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        backgroundColor: pressed ? tone.soft : theme.colors.surface,
                      })}
                    >
                      <Text style={{ fontSize: 13, flex: 1 }} numberOfLines={1}>
                        {d.displayName}
                      </Text>
                      <Text weight="bold" style={{ fontSize: 13, color: INK.red }}>
                        {money(d.balance)}
                      </Text>
                    </Pressable>
                  ))}
                  {debtors.data && debtors.debtors.length === 0 ? (
                    <Text style={{ fontSize: 12, color: INK.muted }}>{t('payment.noDebtors')}</Text>
                  ) : null}
                </View>
              </>
            )}
            {submitted && !target ? (
              <Text style={{ fontSize: 12, color: theme.colors.danger }}>
                {t('payment.pickClient')}
              </Text>
            ) : null}
          </View>
        )}
        {target && isZero(target.balance) ? <Notice text={t('payment.noDebt')} /> : null}
        <Input
          label={t('payment.amount')}
          required
          keyboardType="number-pad"
          value={amount}
          onChangeText={setAmount}
          error={amountError}
          maxLength={14}
          testID="payment-amount"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <DateFieldInput
          label={t('form.date')}
          value={date}
          onChangeText={setDate}
          required
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        {dErr ? <Text style={{ fontSize: 12, color: theme.colors.danger }}>{dErr}</Text> : null}
        <Input
          label={t('form.notes')}
          hint={t('form.internalHint')}
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={500}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Row>
          <DesignButton
            tone="orange"
            icon="checkmark"
            label={t('payment.save')}
            loading={pay.isPending}
            disabled={pay.isPending || (target != null && isZero(target.balance))}
            onPress={submit}
            testID="payment-save"
          />
        </Row>
      </FormScrollView>
    </BottomSheet>
  );
}

/**
 * "دين جديد" — a manual debt (stands in for the design's "بيع بالدين" until
 * sales receipts exist): title, amount, date, optional "موعد التسديد", note.
 * The title is what the client sees; the note stays internal.
 */
export function ChargeSheet({
  visible,
  onClose,
  organizationId,
  clientId,
  clientName,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  clientId: string;
  clientName: string;
  onSaved?: (entry: AccountEntry) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const tt = t as unknown as (k: string) => string;
  const toast = useToast();
  const field = useFieldStyle('orange');
  const { charge } = useAccountMutations(organizationId);
  const requestId = useRequestId(visible);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [due, setDue] = useState('');
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!visible) return;
    setTitle('');
    setAmount('');
    setDate(businessToday());
    setDue('');
    setNote('');
    setSubmitted(false);
    setServerErrors({});
  }, [visible]);

  const normalized = normalizeAmount(amount);
  // An unreadable due date is flagged by the field itself; this is the ordering rule.
  const dueInvalid = due.trim() !== '' && !isValidIsoDate(due.trim());
  const dueBefore =
    due.trim() !== '' && !dueInvalid && isValidIsoDate(date.trim()) && padIso(due) < padIso(date);
  const submit = () => {
    setSubmitted(true);
    if (!title.trim() || !normalized || dateError(date, tt) || dueInvalid || dueBefore) return;
    charge.mutate(
      {
        clientId,
        input: {
          amount: normalized,
          entryDate: date.trim(),
          dueDate: due.trim() || null,
          description: title.trim(),
          internalNote: note.trim() || null,
          requestId,
        },
      },
      {
        onSuccess: (entry) => {
          toast.show({ tone: 'success', message: t('charge.saved') });
          onSaved?.(entry);
          onClose();
        },
        onError: (e) => {
          setServerErrors(fieldErrors(e));
          toast.show({ tone: 'danger', message: clientAccountErrorMessage(e) });
        },
      },
    );
  };
  const dErr = submitted ? dateError(date, tt) : undefined;
  const dueErr = dueBefore ? t('due.beforeDate') : serverErrors.dueDate;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('charge.title')}
      titleColor={field.titleColor}
    >
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        <FormIntro title={clientName} />
        <Input
          label={t('charge.description')}
          required
          placeholder={t('charge.descriptionPlaceholder')}
          value={title}
          onChangeText={setTitle}
          error={submitted && !title.trim() ? t('form.required') : serverErrors.description}
          maxLength={200}
          testID="charge-description"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Input
          label={t('charge.amount')}
          required
          keyboardType="number-pad"
          value={amount}
          onChangeText={setAmount}
          error={submitted && !normalized ? t('form.amountPositive') : serverErrors.amount}
          maxLength={14}
          testID="charge-amount"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <DateFieldInput
          label={t('form.date')}
          value={date}
          onChangeText={setDate}
          required
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        {dErr ? <Text style={{ fontSize: 12, color: theme.colors.danger }}>{dErr}</Text> : null}
        <DateFieldInput
          label={t('due.field')}
          value={due}
          onChangeText={setDue}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
          testID="charge-due"
        />
        {dueErr ? (
          <Text style={{ fontSize: 12, color: theme.colors.danger }}>{dueErr}</Text>
        ) : (
          <Text style={{ fontSize: 11, color: INK.muted }}>{t('due.fieldHint')}</Text>
        )}
        <Input
          label={t('form.notes')}
          hint={t('form.internalHint')}
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={500}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Row>
          <DesignButton
            tone="orange"
            icon="checkmark"
            label={t('charge.save')}
            loading={charge.isPending}
            disabled={charge.isPending}
            onPress={submit}
            testID="charge-save"
          />
        </Row>
      </FormScrollView>
    </BottomSheet>
  );
}

/**
 * "خصم / تسوية" — lowers the debt without money (discount / write-off).
 * Owner / explicit grant only (server: `client.account.reverse`); bounded by
 * the current debt; the reason is required and stays internal.
 */
export function AdjustmentSheet({
  visible,
  onClose,
  organizationId,
  client,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  client: { id: string; displayName: string; balance: string };
}) {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const tt = t as unknown as (k: string) => string;
  const money = useMoney();
  const toast = useToast();
  const field = useFieldStyle('orange');
  const { adjust } = useAccountMutations(organizationId);
  const requestId = useRequestId(visible);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [label, setLabel] = useState('');
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!visible) return;
    setAmount('');
    setDate(businessToday());
    setLabel('');
    setReason('');
    setSubmitted(false);
    setServerErrors({});
  }, [visible]);

  const normalized = normalizeAmount(amount);
  const amountInvalid = !normalized || compareAmounts(normalized, client.balance) > 0;
  const submit = () => {
    setSubmitted(true);
    if (amountInvalid || !normalized || dateError(date, tt) || !reason.trim()) return;
    adjust.mutate(
      {
        clientId: client.id,
        input: {
          amount: normalized,
          entryDate: date.trim(),
          description: label.trim() || null,
          reason: reason.trim(),
          requestId,
        },
      },
      {
        onSuccess: () => {
          toast.show({ tone: 'success', message: t('adjust.saved') });
          onClose();
        },
        onError: (e) => {
          setServerErrors(fieldErrors(e));
          toast.show({ tone: 'danger', message: clientAccountErrorMessage(e) });
        },
      },
    );
  };
  const dErr = submitted ? dateError(date, tt) : undefined;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('adjust.title')}
      titleColor={field.titleColor}
    >
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        <FormIntro
          title={client.displayName}
          subtitle={t('payment.currentDebt', { amount: money(client.balance) })}
        />
        <Notice text={t('adjust.body')} icon="information-circle-outline" />
        <Input
          label={t('adjust.amount')}
          required
          keyboardType="number-pad"
          value={amount}
          onChangeText={setAmount}
          error={submitted && amountInvalid ? t('form.amountWithinDebt') : serverErrors.amount}
          maxLength={14}
          testID="adjust-amount"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <DateFieldInput
          label={t('form.date')}
          value={date}
          onChangeText={setDate}
          required
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        {dErr ? <Text style={{ fontSize: 12, color: theme.colors.danger }}>{dErr}</Text> : null}
        <Input
          label={t('adjust.description')}
          placeholder={t('adjust.descriptionPlaceholder')}
          value={label}
          onChangeText={setLabel}
          maxLength={200}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Input
          label={t('adjust.reason')}
          hint={t('adjust.reasonHint')}
          required
          value={reason}
          onChangeText={setReason}
          error={submitted && !reason.trim() ? t('form.required') : serverErrors.reason}
          multiline
          maxLength={500}
          testID="adjust-reason"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Row>
          <DesignButton
            tone="orange"
            icon="checkmark"
            label={t('adjust.save')}
            loading={adjust.isPending}
            disabled={adjust.isPending}
            onPress={submit}
            testID="adjust-save"
          />
        </Row>
      </FormScrollView>
    </BottomSheet>
  );
}

/**
 * "عكس القيد" — corrections never edit or delete: a reversing entry with a
 * required reason is posted and the original stays in the history.
 */
export function ReverseSheet({
  visible,
  onClose,
  organizationId,
  clientId,
  entry,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  clientId: string;
  entry: AccountEntry | null;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const money = useMoney();
  const toast = useToast();
  const field = useFieldStyle('pink');
  const { reverse } = useAccountMutations(organizationId);
  const requestId = useRequestId(visible);
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    if (visible) {
      setReason('');
      setSubmitted(false);
    }
  }, [visible]);
  if (!entry) return null;
  const submit = () => {
    setSubmitted(true);
    if (!reason.trim()) return;
    reverse.mutate(
      { clientId, entryId: entry.id, input: { reason: reason.trim(), requestId } },
      {
        onSuccess: () => {
          toast.show({ tone: 'success', message: t('reverse.saved') });
          onClose();
        },
        onError: (e) => toast.show({ tone: 'danger', message: clientAccountErrorMessage(e) }),
      },
    );
  };
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('reverse.title')}
      titleColor={field.titleColor}
    >
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        <Notice text={t('reverse.body', { amount: money(entry.amount) })} />
        <Input
          label={t('reverse.reason')}
          required
          value={reason}
          onChangeText={setReason}
          error={submitted && !reason.trim() ? t('form.required') : undefined}
          maxLength={500}
          multiline
          testID="reverse-reason"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Row>
          <DesignButton
            tone="pink"
            icon="return-up-back-outline"
            label={t('reverse.confirm')}
            loading={reverse.isPending}
            disabled={reverse.isPending}
            onPress={submit}
            testID="reverse-confirm"
          />
        </Row>
      </FormScrollView>
    </BottomSheet>
  );
}
