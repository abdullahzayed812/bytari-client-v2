import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/actions';
import { Chip } from '@/components/content';
import { Alert, useToast } from '@/components/feedback';
import { Input, SearchInput } from '@/components/forms';
import { BottomSheet } from '@/components/overlays';
import { Caption, Text } from '@/components/typography';
import { DateFieldInput, isValidIsoDate } from '@/features/farmShared';
import { fieldErrors } from '@/lib';
import { businessToday } from '@/lib/businessDate';
import { useTheme } from '@/theme';
import { newRequestId } from '@/utils/requestId';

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

/**
 * "تسجيل تسديد دين" — the design's `paymentForm`: client (pre-selected from a
 * client page, or searched among the debtors), amount, date, notes.
 * "أدخل مبلغاً موجباً لا يتجاوز الدين الحالي".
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
    <BottomSheet visible={visible} onClose={onClose} title={t('payment.title')}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        {client ? (
          <View style={{ rowGap: 2 }}>
            <Caption>{t('payment.client')}</Caption>
            <Text variant="bodyStrong">{client.displayName}</Text>
            <Caption>{t('payment.currentDebt', { amount: money(client.balance) })}</Caption>
          </View>
        ) : (
          <View style={{ rowGap: theme.spacing.xs }}>
            <Caption>{t('payment.client')}</Caption>
            <SearchInput
              value={search}
              onChangeText={setSearch}
              placeholder={t('payment.searchPlaceholder')}
            />
            {picked ? (
              <Chip
                label={`${picked.displayName} • ${money(picked.balance)}`}
                selected
                onPress={() => setPicked(null)}
              />
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}>
                {debtors.debtors.slice(0, 8).map((d) => (
                  <Chip
                    key={d.clientId}
                    label={`${d.displayName} • ${money(d.balance)}`}
                    onPress={() => setPicked(d)}
                  />
                ))}
                {debtors.data && debtors.debtors.length === 0 ? (
                  <Caption>{t('payment.noDebtors')}</Caption>
                ) : null}
              </View>
            )}
            {submitted && !target ? (
              <Caption style={{ color: theme.colors.danger }}>{t('payment.pickClient')}</Caption>
            ) : null}
          </View>
        )}
        {target && isZero(target.balance) ? (
          <Alert tone="info" message={t('payment.noDebt')} />
        ) : null}
        <Input
          label={t('payment.amount')}
          required
          keyboardType="number-pad"
          value={amount}
          onChangeText={setAmount}
          error={amountError}
          maxLength={14}
          testID="payment-amount"
        />
        <DateFieldInput label={t('form.date')} value={date} onChangeText={setDate} required />
        {dErr ? <Caption style={{ color: theme.colors.danger }}>{dErr}</Caption> : null}
        <Input
          label={t('form.notes')}
          hint={t('form.internalHint')}
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={500}
        />
        <Button
          label={t('payment.save')}
          leftIcon="checkmark"
          loading={pay.isPending}
          disabled={pay.isPending || (target != null && isZero(target.balance))}
          onPress={submit}
          testID="payment-save"
        />
      </ScrollView>
    </BottomSheet>
  );
}

/**
 * "دين جديد" — a manual debt (the V36 breeder `debt` form: title, amount,
 * date, note). The title is what the client sees; the note stays internal.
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
  const { charge } = useAccountMutations(organizationId);
  const requestId = useRequestId(visible);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!visible) return;
    setTitle('');
    setAmount('');
    setDate(businessToday());
    setNote('');
    setSubmitted(false);
    setServerErrors({});
  }, [visible]);

  const normalized = normalizeAmount(amount);
  const submit = () => {
    setSubmitted(true);
    if (!title.trim() || !normalized || dateError(date, tt)) return;
    charge.mutate(
      {
        clientId,
        input: {
          amount: normalized,
          entryDate: date.trim(),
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

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('charge.title')}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        <Caption>{clientName}</Caption>
        <Input
          label={t('charge.description')}
          required
          placeholder={t('charge.descriptionPlaceholder')}
          value={title}
          onChangeText={setTitle}
          error={submitted && !title.trim() ? t('form.required') : serverErrors.description}
          maxLength={200}
          testID="charge-description"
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
        />
        <DateFieldInput label={t('form.date')} value={date} onChangeText={setDate} required />
        {dErr ? <Caption style={{ color: theme.colors.danger }}>{dErr}</Caption> : null}
        <Input
          label={t('form.notes')}
          hint={t('form.internalHint')}
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={500}
        />
        <Button
          label={t('charge.save')}
          leftIcon="checkmark"
          loading={charge.isPending}
          disabled={charge.isPending}
          onPress={submit}
          testID="charge-save"
        />
      </ScrollView>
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
    <BottomSheet visible={visible} onClose={onClose} title={t('reverse.title')}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        <Alert tone="warning" message={t('reverse.body', { amount: money(entry.amount) })} />
        <Input
          label={t('reverse.reason')}
          required
          value={reason}
          onChangeText={setReason}
          error={submitted && !reason.trim() ? t('form.required') : undefined}
          maxLength={500}
          multiline
        />
        <Button
          label={t('reverse.confirm')}
          variant="danger"
          loading={reverse.isPending}
          disabled={reverse.isPending}
          onPress={submit}
        />
      </ScrollView>
    </BottomSheet>
  );
}
