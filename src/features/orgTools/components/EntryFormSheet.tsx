import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DesignButton, Notice, SectionHero, useFieldStyle } from '@/components/designKit';
import { useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { FormScrollView } from '@/components/layout';
import { BottomSheet } from '@/components/overlays';
import { DateFieldInput } from '@/features/farmShared';
import { businessToday } from '@/lib/businessDate';
import { useTheme } from '@/theme';
import { normalizeIsoDate } from '@/utils/localDate';

import { orgToolsErrorMessage } from '../errors';
import { useOfficeEntryMutations } from '../hooks';
import type { OfficeEntry, OfficeEntryKind } from '../types';

const TIME = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

/** `"9:5"` / `"09:05"` → `"09:05"`; anything else unchanged (then refused). */
export function normalizeTime(v: string): string {
  const m = /^(\d{1,2}):(\d{1,2})$/.exec(v.trim());
  return m ? `${m[1]!.padStart(2, '0')}:${m[2]!.padStart(2, '0')}` : v.trim();
}

/**
 * V47 `extraForm` — "موعد" / "ملاحظة" for one customer: title, details and
 * date; the full form adds the time and the reminder date ("إدخال سريع" is
 * title + details + date only). The reminder may not be after the date.
 */
export function EntryFormSheet({
  visible,
  onClose,
  organizationId,
  clientId,
  clientName,
  kind,
  quick,
  entry,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  clientId: string;
  clientName: string;
  kind: OfficeEntryKind;
  quick: boolean;
  /** Editing this entry (its own quick / full shape is kept). */
  entry?: OfficeEntry | null;
}) {
  const theme = useTheme();
  const { t } = useTranslation('orgTools');
  const toast = useToast();
  const tone = kind === 'NOTE' ? 'teal' : 'indigo';
  const field = useFieldStyle(tone);
  const m = useOfficeEntryMutations(organizationId, clientId);
  const isQuick = entry ? entry.quick : quick;
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [date, setDate] = useState(businessToday);
  const [time, setTime] = useState('');
  const [reminder, setReminder] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setTitle(entry?.title ?? '');
    setDetails(entry?.details ?? '');
    setDate(entry?.date ?? businessToday());
    setTime(entry?.time ?? '');
    setReminder(entry?.reminderDate ?? '');
    setError(null);
  }, [visible, entry]);

  const submit = () => {
    const day = normalizeIsoDate(date.trim());
    const remind = reminder.trim() ? normalizeIsoDate(reminder.trim()) : null;
    const hhmm = time.trim() ? normalizeTime(time) : null;
    if (!title.trim() || !day) return setError(t('entries.required'));
    if (!isQuick && hhmm && !TIME.test(hhmm)) return setError(t('entries.badTime'));
    if (!isQuick && reminder.trim() && !remind) return setError(t('entries.required'));
    if (kind === 'DATE' && remind && remind > day) return setError(t('entries.reminderAfter'));
    setError(null);
    const input = {
      title: title.trim(),
      details: details.trim() || null,
      date: day,
      time: isQuick ? null : hhmm,
      reminderDate: isQuick ? null : remind,
    };
    const done = {
      onSuccess: () => {
        toast.show({ tone: 'success', message: t('entries.saved') });
        onClose();
      },
      onError: (e: unknown) => toast.show({ tone: 'danger', message: orgToolsErrorMessage(e) }),
    } as const;
    if (entry) m.update.mutate({ entryId: entry.id, input }, done);
    else m.create.mutate({ ...input, kind, quick: isQuick }, done);
  };

  const heading = t(`entries.formTitle.${kind}`);
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={isQuick ? t('entries.quickPrefix', { title: heading }) : heading}
      titleColor={field.titleColor}
    >
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        <SectionHero
          tone={tone}
          icon={kind === 'NOTE' ? 'document-text-outline' : 'calendar-outline'}
          title={t(`entries.${kind}`)}
          subtitle={clientName}
        />
        <Input
          label={t('entries.title')}
          required
          value={title}
          onChangeText={setTitle}
          maxLength={200}
          testID="entry-title"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <Input
          label={t('entries.details')}
          value={details}
          onChangeText={setDetails}
          multiline
          maxLength={2000}
          testID="entry-details"
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        <DateFieldInput
          label={t('entries.date')}
          value={date}
          onChangeText={setDate}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
        {!isQuick ? (
          <>
            <Input
              label={t('entries.time')}
              value={time}
              onChangeText={setTime}
              placeholder={t('entries.timePh')}
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              testID="entry-time"
              fieldStyle={field.fieldStyle}
              labelColor={field.labelColor}
            />
            <DateFieldInput
              label={t('entries.reminder')}
              value={reminder}
              onChangeText={setReminder}
              fieldStyle={field.fieldStyle}
              labelColor={field.labelColor}
            />
          </>
        ) : null}
        {error ? <Notice icon="alert-circle-outline" text={error} /> : null}
        <DesignButton
          tone={tone}
          icon="checkmark"
          label={t('entries.save')}
          onPress={submit}
          loading={m.create.isPending || m.update.isPending}
          testID="entry-save"
          style={{ alignSelf: 'stretch' }}
        />
      </FormScrollView>
    </BottomSheet>
  );
}
