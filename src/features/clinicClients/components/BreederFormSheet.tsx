import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/actions';
import { Chip } from '@/components/content';
import { Alert, useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { FormScrollView } from '@/components/layout';
import { LocalImageUploader } from '@/components/media';
import { BottomSheet } from '@/components/overlays';
import { Caption } from '@/components/typography';
import { fieldErrors } from '@/lib';
import type { LocalFile } from '@/services/files';
import { useTheme } from '@/theme';

import { clinicClientErrorMessage } from '../errors';
import { useClinicClientMutations } from '../hooks';
import type { ClinicClient } from '../types';

const TYPE_KEYS = ['sheep', 'cattle', 'poultry', 'goats', 'other'] as const;

/**
 * "إضافة مربي جديد" / "تعديل بيانات المربي" — the manual breeder form. For a
 * FIELD only the clinic's private note is editable (the rest is the farm's).
 */
export function BreederFormSheet({
  visible,
  onClose,
  organizationId,
  client,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  /** Edit mode when given. */
  client?: ClinicClient | null;
  onSaved?: (client: ClinicClient) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const toast = useToast();
  const m = useClinicClientMutations(organizationId);
  const isField = client?.kind === 'FIELD';

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [types, setTypes] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<LocalFile | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!visible) return;
    setName(client?.displayName ?? '');
    setPhone(client?.phone ?? '');
    setAddress(client?.address ?? '');
    setTypes(client?.animalTypes ?? '');
    setNote(client?.clinicNote ?? '');
    setPhoto(null);
    setSubmitted(false);
    setServerErrors({});
  }, [visible, client]);

  // A linked breeder's phone comes live from their account — not editable here.
  const phoneLocked = Boolean(
    client && client.kind === 'BREEDER' && client.linkStatus === 'LINKED' && !client.phone,
  );
  const required = (v: string) => (submitted && !v.trim() ? t('form.required') : undefined);
  const busy = m.createBreeder.isPending || m.update.isPending;

  const toggleType = (label: string) => {
    const parts = types
      .split(/[،,]/)
      .map((x) => x.trim())
      .filter(Boolean);
    const next = parts.includes(label) ? parts.filter((x) => x !== label) : [...parts, label];
    setTypes(next.join('، '));
  };

  const submit = () => {
    setSubmitted(true);
    const onError = (e: unknown) => {
      setServerErrors(fieldErrors(e));
      toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) });
    };
    const onSuccess = (saved: ClinicClient) => {
      toast.show({ tone: 'success', message: t('form.saved') });
      onSaved?.(saved);
      onClose();
    };
    if (isField && client) {
      m.update.mutate(
        { clientId: client.id, input: { clinicNote: note.trim() || null } },
        { onSuccess, onError },
      );
      return;
    }
    if (!name.trim() || !address.trim() || !types.trim() || (!phoneLocked && !phone.trim())) return;
    const input = {
      displayName: name.trim(),
      address: address.trim(),
      animalTypes: types.trim(),
      clinicNote: note.trim() || null,
      ...(phoneLocked ? {} : { phone: phone.trim() }),
    };
    if (client) {
      m.update.mutate({ clientId: client.id, input, photo }, { onSuccess, onError });
    } else {
      m.createBreeder.mutate(
        { input: { ...input, phone: phone.trim() }, photo },
        { onSuccess, onError },
      );
    }
  };

  const title = isField
    ? t('form.editFieldTitle')
    : client
      ? t('form.editTitle')
      : t('form.createTitle');

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        {!isField ? (
          <>
            <View style={{ alignItems: 'center' }}>
              <LocalImageUploader
                value={photo}
                onChange={setPhoto}
                shape="circle"
                size={88}
                label={t('form.photo')}
              />
            </View>
            <Input
              label={t('form.name')}
              required
              placeholder={t('form.namePlaceholder')}
              value={name}
              onChangeText={setName}
              error={required(name) ?? serverErrors.displayName}
              maxLength={120}
            />
            <Input
              label={t('form.address')}
              required
              placeholder={t('form.addressPlaceholder')}
              value={address}
              onChangeText={setAddress}
              error={required(address) ?? serverErrors.address}
              maxLength={250}
            />
            <Input
              label={t('form.types')}
              required
              placeholder={t('form.typesPlaceholder')}
              value={types}
              onChangeText={setTypes}
              error={required(types) ?? serverErrors.animalTypes}
              maxLength={200}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}>
              {TYPE_KEYS.map((k) => {
                const label = t(`form.typeChoices.${k}`);
                return (
                  <Chip
                    key={k}
                    label={label}
                    selected={types
                      .split(/[،,]/)
                      .map((x) => x.trim())
                      .includes(label)}
                    onPress={() => toggleType(label)}
                  />
                );
              })}
            </View>
            {!phoneLocked ? (
              <Input
                label={t('form.phone')}
                required
                placeholder={t('form.phonePlaceholder')}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
                error={required(phone) ?? serverErrors.phone}
                maxLength={20}
              />
            ) : null}
          </>
        ) : null}
        <Input
          label={t('form.note')}
          placeholder={t('form.notePlaceholder')}
          hint={t('form.noteHint')}
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={500}
          error={serverErrors.clinicNote}
        />
        {!client ? <Alert tone="info" message={t('form.manualNotice')} /> : null}
        {submitted && Object.keys(serverErrors).length > 0 ? (
          <Caption color="danger">{Object.values(serverErrors)[0]}</Caption>
        ) : null}
        <Button label={t('form.save')} loading={busy} onPress={submit} />
      </FormScrollView>
    </BottomSheet>
  );
}
