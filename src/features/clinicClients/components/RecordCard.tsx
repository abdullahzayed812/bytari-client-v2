import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button, IconButton } from '@/components/actions';
import { Icon } from '@/components/content';
import { Row } from '@/components/layout';
import { Caption, Text } from '@/components/typography';
import { useTheme } from '@/theme';

import { CARD_HIDDEN_KEYS, FINISHED_STATUSES, SECTION_DESIGN } from '../recordDesign';
import type { ClinicRecordSection, RecordAttachment, SectionData } from '../types';

/** The fields a card renders — the clinic record and the client's view both map to it. */
export interface RecordView {
  id: string;
  section: ClinicRecordSection;
  entryMode: 'FULL' | 'QUICK';
  title: string;
  details: string | null;
  date: string;
  time: string | null;
  reminderDate: string | null;
  status: string | null;
  headCount: number | null;
  animalLabel: string | null;
  data: SectionData;
  attachment: RecordAttachment | null;
  createdByName: string;
  /** Clinic side only ("مشترك" / "خاص بالعيادة"). */
  shared?: boolean;
  resultWithheld?: boolean;
}

/**
 * One record ("v27-record"): title + quick tag + status / priority chip (+
 * clinic edit / delete), "date • shared", the section's extra fields as a
 * detail list, the text, the follow-up date, the file row, the "تم / إلغاء"
 * buttons of appointments / reminders, and "أضيف بواسطة".
 */
export function RecordCard({
  record: r,
  onEdit,
  onDelete,
  onStatus,
  onOpenFile,
  busy,
}: {
  record: RecordView;
  onEdit?: () => void;
  onDelete?: () => void;
  onStatus?: (status: string) => void;
  onOpenFile?: () => void;
  busy?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const tr = t as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const design = SECTION_DESIGN[r.section];
  const schedule = Boolean(design.schedule);
  const priority = typeof r.data.priority === 'string' ? r.data.priority : null;
  const chip = r.status
    ? tr(`records.statuses.${r.section}.${r.status}`)
    : priority
      ? tr(`records.choices.notes.priority.${priority}`)
      : null;

  const extras: { key: string; label: string; value: string }[] = [];
  for (const field of design.fields) {
    if (CARD_HIDDEN_KEYS.has(field.key)) continue;
    let value: string | null = null;
    if (field.key === 'animal') value = r.animalLabel;
    else if (field.key === 'headCount') value = r.headCount != null ? String(r.headCount) : null;
    else if (field.key === 'time') value = r.time;
    else {
      const v = r.data[field.key];
      if (v === undefined || v === null || v === '') continue;
      value =
        field.kind === 'select'
          ? tr(`records.choices.${r.section}.${field.key}.${String(v)}`)
          : String(v);
    }
    if (!value) continue;
    extras.push({
      key: field.key,
      label: tr(`records.fields.${r.section}.${field.key}`),
      value,
    });
  }

  const showStatusActions =
    Boolean(onStatus) && design.statusActions && !(r.status && FINISHED_STATUSES.has(r.status));

  return (
    <View
      testID={`record-${r.id}`}
      style={{
        backgroundColor: theme.colors.surface,
        borderRadius: theme.radius.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderStartWidth: 4,
        borderStartColor: design.color,
        padding: theme.spacing.md,
        flexDirection: 'row',
        columnGap: theme.spacing.md,
      }}
    >
      {schedule ? (
        <View
          style={{
            width: 56,
            borderRadius: theme.radius.md,
            backgroundColor: design.soft,
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: theme.spacing.sm,
            alignSelf: 'flex-start',
          }}
        >
          <Text variant="title" weight="bold" style={{ color: design.color }}>
            {r.date.slice(8) || '—'}
          </Text>
          <Caption style={{ color: design.color }}>{r.date.slice(0, 7)}</Caption>
        </View>
      ) : null}
      <View style={{ flex: 1, rowGap: theme.spacing.xs }}>
        <Row gap="sm" align="center">
          <Text variant="bodyMedium" weight="bold" style={{ flex: 1 }}>
            {r.title}
          </Text>
          {r.entryMode === 'QUICK' ? (
            <View
              style={{
                paddingHorizontal: theme.spacing.sm,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.dashboardAmberSurface,
              }}
            >
              <Caption>{t('records.quickTag')}</Caption>
            </View>
          ) : null}
          {chip ? (
            <View
              style={{
                paddingHorizontal: theme.spacing.sm,
                borderRadius: theme.radius.pill,
                backgroundColor: design.soft,
              }}
            >
              <Caption style={{ color: design.color }}>{chip}</Caption>
            </View>
          ) : null}
          {onEdit ? (
            <IconButton
              icon="create-outline"
              size="sm"
              variant="soft"
              accessibilityLabel={t('records.edit')}
              onPress={onEdit}
              disabled={busy}
            />
          ) : null}
          {onDelete ? (
            <IconButton
              icon="trash-outline"
              size="sm"
              variant="soft"
              color="danger"
              accessibilityLabel={t('records.delete')}
              onPress={onDelete}
              disabled={busy}
            />
          ) : null}
        </Row>
        <Caption>
          {r.date || '—'}
          {r.shared !== undefined
            ? ` • ${r.shared ? t('records.shared') : t('records.private')}`
            : ''}
        </Caption>
        {extras.length > 0 ? (
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              columnGap: theme.spacing.sm,
              rowGap: theme.spacing.xs,
            }}
          >
            {extras.map((x) => (
              <View
                key={x.key}
                style={{
                  minWidth: '45%',
                  flexGrow: 1,
                  backgroundColor: theme.colors.surfaceMuted,
                  borderRadius: theme.radius.md,
                  paddingHorizontal: theme.spacing.sm,
                  paddingVertical: theme.spacing.xs,
                }}
              >
                <Caption>{x.label}</Caption>
                <Text variant="body">{x.value}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {r.resultWithheld ? (
          <Row gap="xs">
            <Icon name="time-outline" size={16} color="textMuted" />
            <Caption>{t('records.withheld')}</Caption>
          </Row>
        ) : null}
        {r.details ? <Text variant="body">{r.details}</Text> : null}
        {r.reminderDate ? (
          <Row gap="xs">
            <Icon name="notifications-outline" size={16} color="warning" />
            <Caption>{t('records.followUp', { date: r.reminderDate })}</Caption>
          </Row>
        ) : null}
        {r.attachment ? (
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
              {r.attachment.name ?? t('records.attachment')}
            </Caption>
            {onOpenFile ? (
              <Pressable
                accessibilityRole="button"
                onPress={onOpenFile}
                style={{
                  borderWidth: 1,
                  borderColor: design.color,
                  borderRadius: theme.radius.md,
                  paddingHorizontal: theme.spacing.sm,
                  paddingVertical: 2,
                }}
              >
                <Caption style={{ color: design.color }}>{t('records.open')}</Caption>
              </Pressable>
            ) : null}
          </Row>
        ) : null}
        {showStatusActions ? (
          <Row gap="sm">
            <Button
              label={t('records.done')}
              variant="outline"
              size="sm"
              leftIcon="checkmark"
              disabled={busy}
              onPress={() => onStatus?.(r.section === 'appoint' ? 'COMPLETED' : 'DONE')}
            />
            <Button
              label={t('records.cancel')}
              variant="outline"
              size="sm"
              disabled={busy}
              onPress={() => onStatus?.('CANCELLED')}
            />
          </Row>
        ) : null}
        <Row gap="xs">
          <Icon name="medkit-outline" size={14} color="textMuted" />
          <Caption>{t('records.addedBy', { name: r.createdByName })}</Caption>
        </Row>
      </View>
    </View>
  );
}
