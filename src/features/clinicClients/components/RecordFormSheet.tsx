import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/actions';
import { Chip, Icon } from '@/components/content';
import { Alert, useToast } from '@/components/feedback';
import { Checkbox, Input } from '@/components/forms';
import { FormScrollView, Row } from '@/components/layout';
import { BottomSheet } from '@/components/overlays';
import { Caption, Label } from '@/components/typography';
import { DateFieldInput, isValidIsoDate } from '@/features/farmShared';
import { businessToday } from '@/lib/businessDate';
import { ApiError } from '@/services/api';
import type { LocalFile } from '@/services/files';
import { pickDocument } from '@/services/media';
import { useTheme } from '@/theme';

import { clinicClientErrorMessage } from '../errors';
import { newRequestId, useClientAnimals, useClinicRecordMutations } from '../hooks';
import {
  RECORD_FILE_MAX_BYTES,
  RECORD_FILE_MIME,
  SECTION_DESIGN,
  type FieldSpec,
} from '../recordDesign';
import type { ClinicRecord, ClinicRecordSection, RecordWriteInput } from '../types';

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * The design's record forms: the full per-section form ("addRecord" with the
 * section's `sectionDesigns` fields) and the quick entry ("إدخال سريع": title,
 * details, date, optional file, reminder date, share). Both are also the edit
 * forms of an existing record (re-sent with its version).
 */
export function RecordFormSheet({
  visible,
  onClose,
  organizationId,
  clientId,
  clientName,
  section,
  mode,
  record,
  defaultShared,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  clientId: string;
  clientName: string;
  section: ClinicRecordSection;
  mode: 'FULL' | 'QUICK';
  record?: ClinicRecord | null;
  /** The section's share setting (design default of the checkbox). */
  defaultShared: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const tr = t as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const toast = useToast();
  const m = useClinicRecordMutations(organizationId, clientId);
  const design = SECTION_DESIGN[section];
  const quick = mode === 'QUICK';
  const fields = useMemo<FieldSpec[]>(
    () =>
      quick
        ? [
            { key: 'title', kind: 'text', col: 'title', required: true },
            { key: 'details', kind: 'textarea', col: 'details' },
            { key: 'date', kind: 'date', col: 'date', required: true, initial: 'today' },
            { key: 'file', kind: 'file', col: 'file' },
            { key: 'reminderDate', kind: 'date', col: 'reminderDate' },
          ]
        : design.fields,
    [quick, design.fields],
  );
  const hasAnimal = fields.some((f) => f.kind === 'animal');
  const animals = useClientAnimals(organizationId, clientId, visible && hasAnimal);

  const [values, setValues] = useState<Record<string, string>>({});
  const [animalId, setAnimalId] = useState<string | null>(null);
  const [shared, setShared] = useState(defaultShared);
  const [file, setFile] = useState<LocalFile | null | undefined>(undefined);
  const [submitted, setSubmitted] = useState(false);
  const [requestId, setRequestId] = useState(newRequestId);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    const next: Record<string, string> = {};
    for (const f of fields) {
      if (record) {
        const v =
          f.col === 'title'
            ? record.title
            : f.col === 'details'
              ? record.details
              : f.col === 'date'
                ? record.date
                : f.col === 'time'
                  ? record.time
                  : f.col === 'reminderDate'
                    ? record.reminderDate
                    : f.col === 'status'
                      ? record.status
                      : f.col === 'headCount'
                        ? record.headCount
                        : f.col === 'animal'
                          ? record.animal?.label
                          : f.col
                            ? null
                            : record.data[f.key];
        next[f.key] = v === null || v === undefined ? '' : String(v);
      } else {
        next[f.key] = f.initial === 'today' ? businessToday() : (f.initial ?? '');
      }
    }
    setValues(next);
    setAnimalId(record?.animal?.recordId ?? null);
    setShared(record ? record.shared : defaultShared);
    setFile(undefined);
    setSubmitted(false);
    setFormError(null);
    setRequestId(newRequestId());
  }, [visible, record, fields, defaultShared]);

  const set = (key: string) => (v: string) => setValues((s) => ({ ...s, [key]: v }));
  const label = (f: FieldSpec): string =>
    quick
      ? f.key === 'title'
        ? t('records.quickRecordTitle')
        : f.key === 'details'
          ? t('records.quickDetails')
          : f.key === 'file'
            ? t('records.quickFile')
            : f.key === 'reminderDate'
              ? t('records.quickReminder')
              : t('records.date')
      : tr(`records.fields.${section}.${f.key}`);

  const currentFileName = file
    ? file.name
    : file === null
      ? null
      : (record?.attachment?.name ?? (record?.attachment ? t('records.attachment') : null));

  // `force` = validating on submit (the `submitted` state is not yet updated
  // on the first press).
  const errorFor = (f: FieldSpec, force = false): string | undefined => {
    const v = (values[f.key] ?? '').trim();
    const check = submitted || force;
    if (f.kind === 'file') {
      return check && f.required && !currentFileName ? t('records.required') : undefined;
    }
    if (check && f.required && !v) return t('records.required');
    if (!v) return undefined;
    if ((f.kind === 'number' || f.kind === 'int') && !numberOk(v, f.kind === 'int')) {
      return t('records.numberError');
    }
    if (f.kind === 'time' && !TIME_RE.test(v)) return t('records.timeError');
    return undefined;
  };

  const pickFile = async (): Promise<void> => {
    const [picked] = await pickDocument({ types: RECORD_FILE_MIME });
    if (!picked) return;
    if (!RECORD_FILE_MIME.includes(picked.mimeType)) {
      toast.show({ tone: 'danger', message: t('records.fileTypeError') });
      return;
    }
    if (picked.size && picked.size > RECORD_FILE_MAX_BYTES) {
      toast.show({ tone: 'danger', message: t('records.fileTooLarge') });
      return;
    }
    setFile(picked);
  };

  const build = (): RecordWriteInput | null => {
    for (const f of fields) {
      if (errorFor(f, true)) return null;
      if (f.kind === 'date' && values[f.key] && !isValidIsoDate(values[f.key] ?? '')) return null;
    }
    const v = (k: string): string | null => {
      const x = (values[k] ?? '').trim();
      return x === '' ? null : x;
    };
    const input: RecordWriteInput = { title: v('title') ?? '', shared };
    const data: Record<string, string | number | null> = {};
    for (const f of fields) {
      switch (f.col) {
        case 'title':
        case 'file':
          break;
        case 'details':
          input.details = v('details');
          break;
        case 'date':
          input.date = v('date') ?? businessToday();
          break;
        case 'time':
          input.time = v('time');
          break;
        case 'reminderDate':
          input.reminderDate = v('reminderDate');
          break;
        case 'status':
          input.status = v('status');
          break;
        case 'headCount':
          input.headCount = v('headCount') ? Number(v('headCount')) : null;
          break;
        case 'animal':
          if (animalId) input.animalRecordId = animalId;
          else {
            input.animalRecordId = null;
            input.animalLabel = v('animal');
          }
          break;
        default: {
          const raw = v(f.key);
          data[f.key] =
            raw !== null && (f.kind === 'number' || f.kind === 'int') ? Number(raw) : raw;
        }
      }
    }
    if (!quick) input.data = data;
    return input;
  };

  const busy = m.create.isPending || m.update.isPending;
  const submit = (): void => {
    setSubmitted(true);
    setFormError(null);
    const input = build();
    if (!input) {
      setFormError(t('records.required'));
      return;
    }
    const onError = (e: unknown): void => {
      if (e instanceof ApiError && String(e.code) === 'CLINIC_RECORD_VERSION_CONFLICT') {
        toast.show({ tone: 'warning', message: t('records.conflict') });
        onClose();
        return;
      }
      setFormError(clinicClientErrorMessage(e));
    };
    if (record) {
      m.update.mutate(
        { record, input, file },
        {
          onSuccess: () => {
            toast.show({ tone: 'success', message: t('records.updated') });
            onClose();
          },
          onError,
        },
      );
    } else {
      m.create.mutate(
        {
          ...input,
          section,
          entryMode: mode,
          clientRequestId: requestId,
          title: input.title ?? '',
          date: input.date ?? businessToday(),
          shared,
          file: file ?? undefined,
        },
        {
          onSuccess: () => {
            toast.show({ tone: 'success', message: t('records.saved') });
            onClose();
          },
          onError,
        },
      );
    }
  };

  const sectionName = tr(`sections.${section}`);
  const title = quick
    ? record
      ? t('records.quickEditTitle', { section: sectionName })
      : t('records.quickTitle', { section: sectionName })
    : record
      ? t('records.editTitle', { section: sectionName })
      : tr(`records.add.${section}`);

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md, paddingBottom: theme.spacing.xl }}
      >
        <Row
          gap="sm"
          style={{
            backgroundColor: design.soft,
            borderRadius: theme.radius.lg,
            padding: theme.spacing.sm,
          }}
        >
          <Icon name={quick ? 'flash-outline' : 'create-outline'} size={20} color="textPrimary" />
          <View style={{ flex: 1 }}>
            <Label style={{ color: design.color }}>{sectionName}</Label>
            <Caption>{clientName}</Caption>
          </View>
        </Row>

        {fields.map((f) => {
          const err = errorFor(f);
          switch (f.kind) {
            case 'date':
              return (
                <DateFieldInput
                  key={f.key}
                  label={label(f)}
                  value={values[f.key] ?? ''}
                  onChangeText={set(f.key)}
                  required={f.required}
                />
              );
            case 'select':
              return (
                <View key={f.key} style={{ rowGap: theme.spacing.xs }}>
                  <Label>{label(f)}</Label>
                  <Row gap="sm" wrap>
                    {(f.options ?? []).map((o) => (
                      <Chip
                        key={o}
                        label={
                          f.key === 'status'
                            ? tr(`records.statuses.${section}.${o}`)
                            : tr(`records.choices.${section}.${f.key}.${o}`)
                        }
                        selected={values[f.key] === o}
                        onPress={() => set(f.key)(o)}
                      />
                    ))}
                  </Row>
                </View>
              );
            case 'animal':
              return (
                <View key={f.key} style={{ rowGap: theme.spacing.xs }}>
                  <Label>{label(f)}</Label>
                  {(animals.data ?? []).length > 0 ? (
                    <>
                      <Caption>{t('records.animalPick')}</Caption>
                      <Row gap="sm" wrap>
                        {(animals.data ?? []).map((a) => (
                          <Chip
                            key={a.id}
                            label={a.headCount ? `${a.title} (${a.headCount})` : a.title}
                            selected={animalId === a.id}
                            onPress={() => {
                              setAnimalId(animalId === a.id ? null : a.id);
                              set('animal')(animalId === a.id ? '' : a.title);
                            }}
                          />
                        ))}
                      </Row>
                    </>
                  ) : null}
                  <Input
                    placeholder={t('records.animalPlaceholder')}
                    value={values.animal ?? ''}
                    editable={!animalId}
                    onChangeText={set('animal')}
                  />
                </View>
              );
            case 'file':
              return (
                <View key={f.key} style={{ rowGap: theme.spacing.xs }}>
                  <Label>
                    {label(f)}
                    {f.required ? ' *' : ''}
                  </Label>
                  <Caption>{t('records.fileHint')}</Caption>
                  {currentFileName ? (
                    <Row
                      gap="sm"
                      style={{
                        backgroundColor: theme.colors.surfaceMuted,
                        borderRadius: theme.radius.md,
                        padding: theme.spacing.sm,
                      }}
                    >
                      <Icon name="folder-outline" size={18} color="textSecondary" />
                      <Caption style={{ flex: 1 }} numberOfLines={1}>
                        {t('records.currentFile', { name: currentFileName })}
                      </Caption>
                      {!f.required ? (
                        <Button
                          label={t('records.removeFile')}
                          variant="ghost"
                          size="sm"
                          onPress={() => setFile(null)}
                        />
                      ) : null}
                    </Row>
                  ) : null}
                  <Button
                    label={t('records.pickFile')}
                    variant="outline"
                    leftIcon="attach-outline"
                    onPress={() => void pickFile()}
                  />
                  {err ? <Caption color="danger">{err}</Caption> : null}
                </View>
              );
            default:
              return (
                <Input
                  key={f.key}
                  label={label(f)}
                  accessibilityLabel={label(f)}
                  required={f.required}
                  value={values[f.key] ?? ''}
                  onChangeText={set(f.key)}
                  error={err}
                  multiline={f.kind === 'textarea'}
                  numberOfLines={f.kind === 'textarea' ? 3 : undefined}
                  keyboardType={
                    f.kind === 'number'
                      ? 'decimal-pad'
                      : f.kind === 'int'
                        ? 'number-pad'
                        : f.kind === 'time'
                          ? 'numbers-and-punctuation'
                          : 'default'
                  }
                  placeholder={
                    f.kind === 'time'
                      ? t('records.timePlaceholder')
                      : f.key === 'medications'
                        ? t('records.medicationsPlaceholder')
                        : undefined
                  }
                />
              );
          }
        })}

        {section !== 'notes' ? (
          <Checkbox label={t('records.share')} checked={shared} onChange={setShared} />
        ) : null}
        {formError ? <Alert tone="danger" message={formError} /> : null}
        <Button
          label={record ? t('records.saveEdit') : t('records.save')}
          leftIcon="checkmark"
          loading={busy}
          onPress={submit}
          testID="record-save"
        />
      </FormScrollView>
    </BottomSheet>
  );
}

function numberOk(v: string, int: boolean): boolean {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return false;
  return !int || Number.isInteger(n);
}
