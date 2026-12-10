import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import { EmptyState, ErrorState, Loading, useToast } from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Label } from '@/components/typography';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import { myClinicRecordsApi } from '../api';
import { RecordCard, RecordSectionHero, type RecordView } from '../components';
import { SECTION_META } from '../constants';
import {
  openRecordFile,
  useMarkSectionRead,
  useMyClinicRelation,
  useViewerRecords,
} from '../hooks';
import { isRecordSection } from '../recordAccess';
import { SECTION_DESIGN } from '../recordDesign';
import type { ClinicClientSectionKey, ClinicRecordSection, ViewerRecord } from '../types';

function toView(r: ViewerRecord): RecordView {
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
    animalLabel: r.animalLabel,
    data: r.data,
    attachment: r.attachment,
    createdByName: r.createdByName,
    resultWithheld: r.resultWithheld,
  };
}

/**
 * Route `/my-clinics/records?relationId&section` — the breeder's ("عياداتي")
 * or field owner's ("عيادات الحقل") read-only view of one shared section
 * (V18 / V12): only the records the clinic shared, no actions but opening a
 * shared file. A former client (left / archived) gets the "not shared" state —
 * the server answers 404 for every old id.
 */
export default function ViewerRecordsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const tr = t as unknown as (key: string) => string;
  const toast = useToast();
  const params = useLocalSearchParams<{ relationId: string; section: string }>();
  const relationId = params.relationId ?? '';
  const key = (params.section ?? '') as ClinicClientSectionKey;
  const valid = isRecordSection(key) && key !== 'notes';
  const section = (valid ? key : 'exam') as ClinicRecordSection;
  const relation = useMyClinicRelation(relationId);
  const list = useViewerRecords(relationId, section);
  const markRead = useMarkSectionRead(relationId);
  const { mutate: mark } = markRead;

  useEffect(() => {
    if (valid && list.isSuccess) mark(section);
  }, [valid, list.isSuccess, section, mark]);

  const sectionName = tr(`sections.${section}`);
  const locked =
    !valid || (list.error instanceof ApiError && [403, 404].includes(list.error.status));
  if (locked) {
    return (
      <SafeAreaScreen>
        <AppHeader title={sectionName} showBack />
        <EmptyState icon="lock-closed-outline" title={t('records.sectionLocked')} />
      </SafeAreaScreen>
    );
  }
  if (list.isLoading || list.error) {
    return (
      <SafeAreaScreen>
        <AppHeader title={sectionName} showBack />
        {list.error ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : (
          <Loading fill />
        )}
      </SafeAreaScreen>
    );
  }

  const design = SECTION_DESIGN[section];
  const name = relation.data?.farm?.name ?? relation.data?.clinic.name ?? '';

  return (
    <SafeAreaScreen>
      <AppHeader title={sectionName} showBack />
      <FlatList
        data={list.items}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ padding: theme.screenPadding, paddingBottom: theme.spacing.huge }}
        ListHeaderComponent={
          <View style={{ rowGap: theme.spacing.md, marginBottom: theme.spacing.md }}>
            <RecordSectionHero section={section} clientName={name} stats={list.stats} />
            <Row gap="sm">
              <Label style={{ flex: 1, color: design.color }}>
                {tr(`records.heads.${section}`)}
              </Label>
              <Caption>{t('records.count', { count: list.total })}</Caption>
            </Row>
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: theme.spacing.sm }} />}
        renderItem={({ item }) => (
          <RecordCard
            record={toView(item)}
            onOpenFile={
              item.attachment
                ? () =>
                    void openRecordFile(() =>
                      myClinicRecordsApi.attachment(relationId, item.id),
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
            message={t('records.viewerEmptyHint')}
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
            onRefresh={() => void list.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      />
    </SafeAreaScreen>
  );
}
