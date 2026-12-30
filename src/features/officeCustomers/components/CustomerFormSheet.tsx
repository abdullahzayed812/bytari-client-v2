import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/actions';
import { Chip } from '@/components/content';
import { Alert, useToast } from '@/components/feedback';
import { Input, SegmentedControl } from '@/components/forms';
import { FormScrollView, Row } from '@/components/layout';
import { BottomSheet } from '@/components/overlays';
import { Caption } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { AccountLinkFinder } from '@/features/clinicClients/components/AccountLinkFinder';
import { clinicClientErrorMessage } from '@/features/clinicClients/errors';
import {
  OFFICE_CUSTOMER_TYPES,
  type ClinicClient,
  type OfficeCustomerType,
} from '@/features/clinicClients/types';
import { fieldErrors } from '@/lib';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import { officeCustomersApi } from '../api';
import { useOfficeCustomerMutations } from '../hooks';

type AddMode = 'registered' | 'virtual';

/** A 409 from "add customer" naming the file that already has this phone. */
function duplicatePhoneOf(e: unknown): { id: string; archived: boolean } | null {
  if (!(e instanceof ApiError) || String(e.code) !== 'CLINIC_CLIENT_ALREADY_EXISTS') return null;
  const d = e.details?.find((x) => x.path === 'phone');
  if (!d || (d.rule !== 'duplicatePhone' && d.rule !== 'archivedPhone')) return null;
  return { id: d.message, archived: d.rule === 'archivedPhone' };
}

/**
 * "إضافة زبون" / "تعديل بيانات الزبون" — V47 `customerForm`.
 *
 * Adding offers both customer kinds:
 *  - a REGISTERED customer — found by app ID / QR / email / phone (the same
 *    server lookup as the dashboard search and "ربط بالتطبيق") and linked at
 *    once as a new file of the chosen type; an account that already has a
 *    file here opens that file instead (never a second one);
 *  - a VIRTUAL customer — name, type, phone, address (+ an internal note);
 *    a phone already on another file is flagged (open it, or add anyway).
 *
 * Editing: a LINKED customer's name comes from their account.
 */
export function CustomerFormSheet({
  visible,
  onClose,
  organizationId,
  customer,
  onSaved,
  initialMode = 'registered',
  initialQuery,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  customer?: ClinicClient | null;
  onSaved?: (c: ClinicClient) => void;
  /** Which kind of customer the add flow starts on. */
  initialMode?: AddMode;
  /** An ID to look up at once (from the dashboard search / a scan). */
  initialQuery?: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const { t: tc } = useTranslation('common');
  const toast = useToast();
  const m = useOfficeCustomerMutations(organizationId);
  const [name, setName] = useState('');
  const [type, setType] = useState<OfficeCustomerType>('OTHER');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [mode, setMode] = useState<AddMode>(initialMode);
  const [duplicate, setDuplicate] = useState<{ id: string; archived: boolean } | null>(null);

  useEffect(() => {
    if (!visible) return;
    setMode(initialMode);
    setDuplicate(null);
    setName(customer?.displayName ?? '');
    setType(customer?.customerType ?? 'BREEDER');
    setPhone(customer?.phone ?? '');
    setAddress(customer?.address ?? '');
    setNote(customer?.clinicNote ?? '');
    setSubmitted(false);
    setServerErrors({});
  }, [visible, customer, initialMode]);

  const openFile = (clientId: string) => {
    onClose();
    router.push(Routes.officeCustomerDetail(organizationId, clientId) as never);
  };

  const linked = customer?.linkStatus === 'LINKED';
  const busy = m.create.isPending || m.update.isPending;
  const adding = !customer;
  const submit = (allowDuplicatePhone = false) => {
    setSubmitted(true);
    if (!linked && name.trim().length < 2) return;
    const onSuccess = (saved: ClinicClient) => {
      toast.show({ tone: 'success', message: t('customers.form.saved') });
      onSaved?.(saved);
      onClose();
    };
    const onError = (e: unknown) => {
      const dup = duplicatePhoneOf(e);
      if (dup) {
        setDuplicate(dup);
        return;
      }
      setServerErrors(fieldErrors(e));
      toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) });
    };
    const common = {
      phone: phone.trim() || null,
      address: address.trim() || null,
      clinicNote: note.trim() || null,
    };
    if (customer) {
      m.update.mutate(
        {
          clientId: customer.id,
          input: linked ? common : { ...common, displayName: name.trim(), customerType: type },
        },
        { onSuccess, onError },
      );
    } else {
      setDuplicate(null);
      m.create.mutate(
        {
          ...common,
          displayName: name.trim(),
          customerType: type,
          ...(allowDuplicatePhone ? { allowDuplicatePhone: true } : {}),
        },
        { onSuccess, onError },
      );
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={customer ? t('customers.form.editTitle') : t('customers.form.createTitle')}
    >
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        {adding ? (
          <SegmentedControl
            value={mode}
            onChange={setMode}
            options={[
              { value: 'registered', label: t('customers.addFlow.registered') },
              { value: 'virtual', label: t('customers.addFlow.virtual') },
            ]}
          />
        ) : null}
        {adding && mode === 'registered' ? (
          <>
            <Caption color="textMuted">{t('customers.addFlow.registeredHint')}</Caption>
            <AccountLinkFinder
              visible={visible && mode === 'registered'}
              initialQuery={initialQuery}
              lookup={(q) => officeCustomersApi.lookupAccount(organizationId, q)}
              sending={m.requestLink.isPending}
              sendLabel={t('customers.addFlow.addCta')}
              alreadyText={t('customers.addFlow.alreadyHere')}
              onOpenExisting={openFile}
              onSend={(account) =>
                m.requestLink.mutate(
                  { userId: account.id, customerType: type },
                  {
                    onSuccess: (c) => {
                      toast.show({ tone: 'success', message: t('customers.addFlow.added') });
                      onSaved?.(c);
                      onClose();
                    },
                    onError: (e) =>
                      toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) }),
                  },
                )
              }
            >
              <TypeChips value={type} onChange={setType} />
            </AccountLinkFinder>
          </>
        ) : linked ? (
          <Alert tone="info" message={t('customers.form.nameLocked')} />
        ) : (
          <>
            <Input
              label={t('customers.form.name')}
              required
              value={name}
              onChangeText={setName}
              error={
                submitted && name.trim().length < 2 ? t('form.required') : serverErrors.displayName
              }
              maxLength={120}
              testID="customer-name"
            />
            <TypeChips value={type} onChange={setType} />
          </>
        )}
        {adding && mode === 'registered' ? null : (
          <>
            <Input
              label={t('customers.form.phone')}
              keyboardType="phone-pad"
              value={phone}
              error={serverErrors.phone}
              maxLength={32}
              testID="customer-phone"
              onChangeText={(v) => {
                setPhone(v);
                setDuplicate(null);
              }}
            />
            {duplicate ? (
              <View style={{ rowGap: theme.spacing.sm }} testID="customer-duplicate-phone">
                <Alert
                  tone="warning"
                  title={t('customers.addFlow.duplicatePhoneTitle')}
                  message={
                    duplicate.archived
                      ? t('customers.addFlow.duplicateArchivedBody')
                      : t('customers.addFlow.duplicatePhoneBody')
                  }
                />
                <Row gap="sm">
                  <View style={{ flex: 1 }}>
                    <Button
                      label={t('link.openExisting')}
                      variant="outline"
                      onPress={() => openFile(duplicate.id)}
                      testID="customer-duplicate-open"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button
                      label={t('customers.addFlow.addAnyway')}
                      variant="ghost"
                      loading={busy}
                      onPress={() => submit(true)}
                      testID="customer-duplicate-add"
                    />
                  </View>
                </Row>
              </View>
            ) : null}
            <Input
              label={t('customers.form.address')}
              value={address}
              onChangeText={setAddress}
              error={serverErrors.address}
              maxLength={200}
            />
            <Input
              label={t('customers.form.note')}
              hint={t('form.internalHint')}
              value={note}
              onChangeText={setNote}
              multiline
              maxLength={1000}
            />
            <Button
              label={tc('actions.save')}
              leftIcon="checkmark"
              loading={busy}
              disabled={busy}
              onPress={() => submit()}
              testID="customer-save"
            />
          </>
        )}
      </FormScrollView>
    </BottomSheet>
  );
}

/** The V47 "نوع المستخدم" chips. */
function TypeChips({
  value,
  onChange,
}: {
  value: OfficeCustomerType;
  onChange: (v: OfficeCustomerType) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  return (
    <View style={{ rowGap: theme.spacing.xs }}>
      <Caption>{t('customers.form.type')}</Caption>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}>
        {OFFICE_CUSTOMER_TYPES.map((k) => (
          <Chip
            key={k}
            label={t(`customers.types.${k}`)}
            selected={value === k}
            onPress={() => onChange(k)}
          />
        ))}
      </View>
    </View>
  );
}
