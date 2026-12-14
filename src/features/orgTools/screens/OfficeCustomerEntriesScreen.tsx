import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import { IconButton } from '@/components/actions';
import {
  DesignButton,
  EmptyBox,
  RecordCard,
  SectionHero,
  SectionTitle,
} from '@/components/designKit';
import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  Loading,
  useToast,
} from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Text } from '@/components/typography';
import { useOfficeCustomer } from '@/features/officeCustomers/hooks';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { EntryFormSheet } from '../components/EntryFormSheet';
import { orgToolsErrorMessage } from '../errors';
import { useOfficeEntries, useOfficeEntryMutations } from '../hooks';
import type { OfficeEntry, OfficeEntryKind } from '../types';
import { useOrgToolsCaps } from '../useOrgToolsCaps';

/**
 * Route `/org-tools/[organizationId]/customer-entries?clientId=&kind=` — a
 * V47 customer's "المواعيد والتذكيرات" (DATE) or "الملاحظات" (NOTE)
 * (`customerSection` → `extraRecords`): add (full / quick), edit, delete.
 * An archived customer keeps its records, but no new appointment and no
 * editing of appointments ("استعد الزبون قبل تسجيل موعد جديد").
 */
export default function OfficeCustomerEntriesScreen() {
  const theme = useTheme();
  const { t } = useTranslation('orgTools');
  const { t: tc } = useTranslation('common');
  const toast = useToast();
  const params = useLocalSearchParams<{
    organizationId: string;
    clientId: string;
    kind?: string;
  }>();
  const orgId = params.organizationId ?? '';
  const clientId = params.clientId ?? '';
  const kind: OfficeEntryKind = params.kind === 'NOTE' ? 'NOTE' : 'DATE';
  const caps = useOrgToolsCaps(orgId);
  const customer = useOfficeCustomer(orgId, clientId);
  const list = useOfficeEntries(orgId, clientId, kind, caps.canViewDates);
  const m = useOfficeEntryMutations(orgId, clientId);
  const [form, setForm] = useState<{ quick: boolean; entry: OfficeEntry | null } | null>(null);
  const [removing, setRemoving] = useState<OfficeEntry | null>(null);
  const heading = t(`entries.${kind}`);

  if (caps.ready && !caps.canViewDates) {
    return (
      <SafeAreaScreen>
        <AppHeader title={heading} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }

  const name = customer.data?.displayName ?? '';
  const archived = Boolean(customer.data?.archivedAt);
  const canAdd = caps.canManageDates && !(archived && kind === 'DATE');
  const canEdit = caps.canManageDates && !(archived && kind === 'DATE');
  const tone = kind === 'NOTE' ? 'teal' : 'indigo';

  return (
    <SafeAreaScreen>
      <AppHeader title={heading} showBack />
      <FlatList
        data={list.data ?? []}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 10,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} />
        }
        ListHeaderComponent={
          <View style={{ rowGap: 10 }}>
            <SectionHero
              tone={tone}
              icon={kind === 'NOTE' ? 'document-text-outline' : 'calendar-outline'}
              title={kind === 'NOTE' ? t('entries.heroNote') : t('entries.heroDate')}
              subtitle={name}
            />
            {canAdd ? (
              <Row gap="sm">
                <DesignButton
                  tone={tone}
                  icon="add"
                  label={t(`entries.add.${kind}`)}
                  onPress={() => setForm({ quick: false, entry: null })}
                  testID="entry-add"
                />
                <DesignButton
                  tone={tone}
                  variant="soft"
                  icon="flash-outline"
                  label={t('entries.quick')}
                  onPress={() => setForm({ quick: true, entry: null })}
                  testID="entry-add-quick"
                />
              </Row>
            ) : archived && kind === 'DATE' && caps.canManageDates ? (
              <EmptyBox icon="archive-outline" text={t('entries.archived')} />
            ) : null}
            <SectionTitle>{t('entries.records')}</SectionTitle>
            {list.isLoading || !caps.ready ? <Loading /> : null}
            {list.error ? (
              <ErrorState error={list.error} onRetry={() => void list.refetch()} />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !list.isLoading && !list.error && caps.ready ? (
            <EmptyBox
              icon={kind === 'NOTE' ? 'document-text-outline' : 'calendar-outline'}
              text={t('entries.empty')}
            />
          ) : null
        }
        renderItem={({ item }) => (
          <RecordCard
            testID={`entry-${item.id}`}
            tone={tone}
            icon={kind === 'NOTE' ? 'document-text-outline' : 'calendar-outline'}
            title={item.title}
            caption={[formatDate(item.date), item.time].filter(Boolean).join(' ')}
            tag={{
              label: item.quick ? t('entries.tagQuick') : t('entries.tagFull'),
              tone: item.quick ? 'orange' : 'blue',
            }}
            footer={
              <View style={{ rowGap: 6 }}>
                {item.details ? <RecordText text={item.details} /> : null}
                {item.reminderDate ? (
                  <RecordText
                    muted
                    text={t('entries.reminderLine', { date: formatDate(item.reminderDate) })}
                  />
                ) : null}
                {canEdit ? (
                  <Row gap="sm" style={{ justifyContent: 'flex-end' }}>
                    <IconButton
                      icon="create-outline"
                      size="sm"
                      accessibilityLabel={t('entries.edit')}
                      onPress={() => setForm({ quick: item.quick, entry: item })}
                      testID={`entry-edit-${item.id}`}
                    />
                    <IconButton
                      icon="trash-outline"
                      size="sm"
                      accessibilityLabel={t('entries.delete')}
                      onPress={() => setRemoving(item)}
                      testID={`entry-delete-${item.id}`}
                    />
                  </Row>
                ) : null}
              </View>
            }
          />
        )}
      />
      <EntryFormSheet
        visible={form != null}
        onClose={() => setForm(null)}
        organizationId={orgId}
        clientId={clientId}
        clientName={name}
        kind={kind}
        quick={form?.quick ?? false}
        entry={form?.entry ?? null}
      />
      <ConfirmationDialog
        visible={removing != null}
        title={t('entries.confirmTitle')}
        message={t('entries.confirmBody')}
        confirmLabel={t('entries.delete')}
        cancelLabel={tc('actions.cancel')}
        destructive
        loading={m.remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() =>
          removing &&
          m.remove.mutate(removing.id, {
            onSuccess: () => {
              setRemoving(null);
              toast.show({ tone: 'success', message: t('entries.deleted') });
            },
            onError: (e) => {
              setRemoving(null);
              toast.show({ tone: 'danger', message: orgToolsErrorMessage(e) });
            },
          })
        }
      />
    </SafeAreaScreen>
  );
}

function RecordText({ text, muted }: { text: string; muted?: boolean }) {
  const theme = useTheme();
  return (
    <Text
      style={{
        color: muted ? theme.colors.textMuted : theme.colors.textPrimary,
        fontSize: 12,
        lineHeight: 19,
      }}
    >
      {text}
    </Text>
  );
}
