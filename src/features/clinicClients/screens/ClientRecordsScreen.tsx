import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import { Button } from '@/components/actions';
import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  Loading,
  useToast,
} from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Label } from '@/components/typography';
import { useClinicDashboard } from '@/features/clinicDashboard/hooks';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import { clinicRecordsApi } from '../api';
import { RecordCard, RecordFormSheet, RecordSectionHero, type RecordView } from '../components';
import { SECTION_META } from '../constants';
import { clinicClientErrorMessage } from '../errors';
import {
  openRecordFile,
  useClinicClient,
  useClinicRecordMutations,
  useClinicRecords,
} from '../hooks';
import { recordAccess, isRecordSection } from '../recordAccess';
import { SECTION_DESIGN } from '../recordDesign';
import type { ClinicClientSectionKey, ClinicRecord, ClinicRecordSection } from '../types';

function toView(r: ClinicRecord): RecordView {
  return {
    id: r.id,
    section: r.section,
    entryMode: r.entryMode,
    title: r.title,
    details: r.details,
    date: r.date,
    time: r.time,
    reminderDate: r.reminderDate,
    status: r.status,
    headCount: r.headCount,
    animalLabel: r.animal?.label ?? null,
    data: r.data,
    attachment: r.attachment,
    createdByName: r.createdBy.name,
    shared: r.shared,
  };
}

/**
 * Route `/clinic-dashboard/[organizationId]/clients/records?clientId&section` —
 * one record section of a breeder / field (V36 "v27" section page): hero +
 * stats, "add" + "إدخال سريع", the records, edit / delete / status actions.
 * Every action is re-authorized by the server; buttons follow the caller's
 * `clinic.medical.*` permissions.
 */
export default function ClientRecordsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const { t: tc } = useTranslation('common');
  const tr = t as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const toast = useToast();
  const params = useLocalSearchParams<{
    organizationId: string;
    clientId: string;
    section: string;
  }>();
  const orgId = params.organizationId ?? '';
  const clientId = params.clientId ?? '';
  const sectionKey = (params.section ?? '') as ClinicClientSectionKey;
  const valid = isRecordSection(sectionKey);
  const section = (valid ? sectionKey : 'exam') as ClinicRecordSection;

  const client = useClinicClient(orgId, clientId);
  const perms = useClinicDashboard(orgId).data?.permissions;
  const access = recordAccess(perms, section);
  const list = useClinicRecords(orgId, clientId, section);
  const m = useClinicRecordMutations(orgId, clientId);

  const [form, setForm] = useState<{ mode: 'FULL' | 'QUICK'; record: ClinicRecord | null } | null>(
    null,
  );
  const [toDelete, setToDelete] = useState<ClinicRecord | null>(null);

  const c = client.data;
  const archived = Boolean(c?.archivedAt);
  const sectionName = tr(`sections.${section}`);
  const fail = (e: unknown): void => {
    if (e instanceof ApiError && String(e.code) === 'CLINIC_RECORD_VERSION_CONFLICT') {
      toast.show({ tone: 'warning', message: t('records.conflict') });
      return;
    }
    toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) });
  };
  const guard = (fn: () => void) => () => {
    if (archived) {
      toast.show({ tone: 'warning', message: t('records.archivedLocked') });
      return;
    }
    fn();
  };

  const denied =
    !valid ||
    (list.error instanceof ApiError && [400, 403, 404].includes(list.error.status)) ||
    (perms !== undefined && !access.read);
  if (denied) {
    return (
      <SafeAreaScreen>
        <AppHeader title={sectionName} showBack />
        <EmptyState icon="lock-closed-outline" title={t('records.noPermission')} />
      </SafeAreaScreen>
    );
  }
  if (!c || list.isLoading) {
    return (
      <SafeAreaScreen>
        <AppHeader title={sectionName} showBack />
        {client.error || list.error ? (
          <ErrorState
            error={client.error ?? list.error}
            onRetry={() => {
              void client.refetch();
              void list.refetch();
            }}
          />
        ) : (
          <Loading fill />
        )}
      </SafeAreaScreen>
    );
  }

  const design = SECTION_DESIGN[section];
  const sectionSetting = c.sections.find((s) => s.key === section);
  const defaultShared = Boolean(sectionSetting?.shared) && section !== 'notes';

  const header = (
    <View style={{ rowGap: theme.spacing.md, marginBottom: theme.spacing.md }}>
      <RecordSectionHero section={section} clientName={c.displayName} stats={list.stats} />
      {access.create ? (
        <Row gap="sm">
          <View style={{ flex: 1 }}>
            <Button
              testID="record-add"
              label={tr(`records.add.${section}`)}
              leftIcon="add"
              onPress={guard(() => setForm({ mode: 'FULL', record: null }))}
            />
          </View>
          <Button
            testID="record-quick"
            label={t('records.quickAdd')}
            variant="outline"
            leftIcon="flash-outline"
            onPress={guard(() => setForm({ mode: 'QUICK', record: null }))}
          />
        </Row>
      ) : null}
      <Row gap="sm">
        <Label style={{ flex: 1, color: design.color }}>{tr(`records.heads.${section}`)}</Label>
        <Caption>{t('records.count', { count: list.total })}</Caption>
      </Row>
    </View>
  );

  return (
    <SafeAreaScreen>
      <AppHeader title={sectionName} showBack />
      <FlatList
        data={list.items}
        keyExtractor={(r) => r.id}
        ListHeaderComponent={header}
        contentContainerStyle={{
          padding: theme.screenPadding,
          paddingBottom: theme.spacing.huge,
        }}
        ItemSeparatorComponent={() => <View style={{ height: theme.spacing.sm }} />}
        renderItem={({ item }) => (
          <RecordCard
            record={toView(item)}
            busy={m.setStatus.isPending || m.remove.isPending}
            onEdit={
              access.update
                ? guard(() => setForm({ mode: item.entryMode, record: item }))
                : undefined
            }
            onDelete={access.remove ? guard(() => setToDelete(item)) : undefined}
            onStatus={
              access.update
                ? (status) =>
                    guard(() =>
                      m.setStatus.mutate(
                        { record: item, status },
                        {
                          onSuccess: () =>
                            toast.show({ tone: 'success', message: t('records.statusUpdated') }),
                          onError: fail,
                        },
                      ),
                    )()
                : undefined
            }
            onOpenFile={
              item.attachment
                ? () =>
                    void openRecordFile(() =>
                      clinicRecordsApi.attachment(orgId, clientId, item.id),
                    ).catch(() =>
                      toast.show({ tone: 'danger', message: t('records.fileOpenError') }),
                    )
                : undefined
            }
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon={SECTION_META[section].icon}
            title={t('records.emptyTitle')}
            message={
              access.create
                ? t('records.emptyHint', { add: tr(`records.add.${section}`) })
                : undefined
            }
          />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
        }}
        ListFooterComponent={list.isFetchingNextPage ? <Loading /> : null}
        refreshControl={
          <RefreshControl
            refreshing={list.isRefetching && !list.isFetchingNextPage}
            onRefresh={() => {
              void list.refetch();
              void client.refetch();
            }}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      />
      {form ? (
        <RecordFormSheet
          visible
          onClose={() => setForm(null)}
          organizationId={orgId}
          clientId={clientId}
          clientName={c.displayName}
          section={section}
          mode={form.mode}
          record={form.record}
          defaultShared={defaultShared}
        />
      ) : null}
      <ConfirmationDialog
        visible={toDelete !== null}
        title={t('records.delete')}
        message={t('records.deleteConfirm')}
        confirmLabel={t('records.delete')}
        cancelLabel={tc('actions.cancel')}
        destructive
        loading={m.remove.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (!toDelete) return;
          m.remove.mutate(toDelete, {
            onSuccess: () => {
              setToDelete(null);
              toast.show({ tone: 'success', message: t('records.deleted') });
            },
            onError: (e) => {
              setToDelete(null);
              fail(e);
            },
          });
        }}
      />
    </SafeAreaScreen>
  );
}
