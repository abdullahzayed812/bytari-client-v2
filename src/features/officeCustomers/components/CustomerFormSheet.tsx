import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/actions';
import { Chip } from '@/components/content';
import { Alert, useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { BottomSheet } from '@/components/overlays';
import { Caption } from '@/components/typography';
import { clinicClientErrorMessage } from '@/features/clinicClients/errors';
import {
  OFFICE_CUSTOMER_TYPES,
  type ClinicClient,
  type OfficeCustomerType,
} from '@/features/clinicClients/types';
import { fieldErrors } from '@/lib';
import { useTheme } from '@/theme';

import { useOfficeCustomerMutations } from '../hooks';

/**
 * "إضافة زبون" / "تعديل بيانات الزبون" — V47 `customerForm`: name, user type,
 * phone, address (+ an internal note). A LINKED customer's name comes from
 * their account and is not editable here.
 */
export function CustomerFormSheet({
  visible,
  onClose,
  organizationId,
  customer,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  customer?: ClinicClient | null;
  onSaved?: (c: ClinicClient) => void;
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

  useEffect(() => {
    if (!visible) return;
    setName(customer?.displayName ?? '');
    setType(customer?.customerType ?? 'BREEDER');
    setPhone(customer?.phone ?? '');
    setAddress(customer?.address ?? '');
    setNote(customer?.clinicNote ?? '');
    setSubmitted(false);
    setServerErrors({});
  }, [visible, customer]);

  const linked = customer?.linkStatus === 'LINKED';
  const busy = m.create.isPending || m.update.isPending;
  const submit = () => {
    setSubmitted(true);
    if (!linked && name.trim().length < 2) return;
    const onSuccess = (saved: ClinicClient) => {
      toast.show({ tone: 'success', message: t('customers.form.saved') });
      onSaved?.(saved);
      onClose();
    };
    const onError = (e: unknown) => {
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
      m.create.mutate(
        { ...common, displayName: name.trim(), customerType: type },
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
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        {linked ? (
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
            <View style={{ rowGap: theme.spacing.xs }}>
              <Caption>{t('customers.form.type')}</Caption>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}>
                {OFFICE_CUSTOMER_TYPES.map((k) => (
                  <Chip
                    key={k}
                    label={t(`customers.types.${k}`)}
                    selected={type === k}
                    onPress={() => setType(k)}
                  />
                ))}
              </View>
            </View>
          </>
        )}
        <Input
          label={t('customers.form.phone')}
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
          error={serverErrors.phone}
          maxLength={32}
        />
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
          onPress={submit}
          testID="customer-save"
        />
      </ScrollView>
    </BottomSheet>
  );
}
