import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Button, IconButton } from '@/components/actions';
import { Icon } from '@/components/content';
import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  Loading,
  useToast,
} from '@/components/feedback';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { FieldClinicsFooter } from '@/features/clinicClients/components/FieldClinicsFooter';
import { FarmHeaderCard } from '@/features/farm';
import {
  useFarmProfile,
  useFarmSubscriptionRenewals,
  FarmSectionCard,
  FarmStaffRow,
  FarmStatusCard,
  useFarmMemberChat,
} from '@/features/farmShared';
import { CompletedWeeksSection } from '@/features/farmShared/components/CompletedWeeksSection';
import { DailyRecordWeekStrip } from '@/features/farmShared/components/DailyRecordWeekStrip';
import { FarmAddStaffSheet } from '@/features/farmShared/components/FarmAddStaffSheet';
import { orgCapabilities, useOrganization, useOrganizationMembers } from '@/features/organizations';
import { SubscriptionTrialCard } from '@/features/subscriptions';
import { useCapabilities } from '@/hooks';
import { businessToday } from '@/lib/businessDate';
import { useTheme } from '@/theme';

import {
  LivestockBatchRow,
  LivestockBatchSummaryCard,
  LivestockDailyRecordCard,
  LivestockWeeklySummaryCard,
} from '../components';
import {
  useCattleBatches,
  useCattleBatchSummary,
  useCattleDailyRecords,
  useCattleDailyRecordWeeks,
  useCattleWeeklySummary,
  useUpdateCattleBatch,
} from '../hooks';

/** Cattle Farm Details. Mirrors `SheepFarmDetailsScreen` exactly. */
export default function CattleFarmDetailsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('sheepCattleFarm');
  const { t: tClinics } = useTranslation('clinicClients');
  const toast = useToast();
  const { isAdmin } = useCapabilities();
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';

  const detail = useOrganization(orgId);
  const caps = orgCapabilities(detail.data?.myRole, isAdmin, detail.data?.myPermissions);
  const chatHandlerFor = useFarmMemberChat(orgId, detail.data?.ownerUserId, detail.data?.myRole);
  // "Add daily record" (the batch card + the week strip) needs exactly that permission.
  const canManage = caps.canCreateFarmDailyRecords;
  const [addStaffOpen, setAddStaffOpen] = useState(false);
  const isApproved = detail.data?.status === 'ACTIVE';
  const canOperateFarm = isApproved && detail.data?.details?.subscriptionStatus === 'ACTIVE';

  const profile = useFarmProfile(orgId, { enabled: Boolean(orgId) });
  // Each section follows the member's own permission (owner-selected for a
  // supervisor) — nothing is fetched or shown that the member may not read.
  const canSeeBatches = canOperateFarm && caps.canViewFarmPoultry;
  const canSeeDaily = caps.canViewFarmDailyRecords;
  const activeBatches = useCattleBatches(orgId, {
    status: 'ACTIVE',
    pageSize: 1,
    enabled: canSeeBatches,
  });
  const batch = activeBatches.batches[0];
  const closedBatches = useCattleBatches(orgId, {
    status: 'CLOSED',
    pageSize: 20,
    enabled: canSeeBatches,
  });
  const summary = useCattleBatchSummary(orgId, batch?.id, { enabled: Boolean(batch) });
  // Daily data runs in weekly cycles: the strip shows the CURRENT week, older
  // weeks live in "الأسابيع السابقة" below it.
  const weeks = useCattleDailyRecordWeeks(orgId, batch?.id, {
    enabled: Boolean(batch) && canSeeDaily,
  });
  const currentWeek = weeks.data?.currentWeek;
  const daily = useCattleDailyRecords(orgId, batch?.id, {
    pageSize: 7,
    week: currentWeek,
    enabled: Boolean(batch) && canSeeDaily && currentWeek != null,
  });
  const weekly = useCattleWeeklySummary(orgId, batch?.id, undefined, { enabled: Boolean(batch) });
  const members = useOrganizationMembers(orgId, {
    status: 'ACTIVE',
    enabled: caps.canViewMembers && isApproved,
  });
  const renewals = useFarmSubscriptionRenewals(orgId, { enabled: isApproved });
  const sellBatch = useUpdateCattleBatch(orgId);
  const [confirmSell, setConfirmSell] = useState(false);

  const sectionCards = useMemo(
    () =>
      [
        {
          key: 'treatments' as const,
          icon: 'medkit-outline' as const,
          allowed: caps.canViewFarmHealthEvents,
        },
        { key: 'cases' as const, icon: 'pulse-outline' as const, allowed: caps.canViewFarmCases },
        {
          key: 'appointments' as const,
          icon: 'calendar-outline' as const,
          allowed: caps.canViewFarmAppointments,
        },
        {
          key: 'expenses' as const,
          icon: 'wallet-outline' as const,
          allowed: caps.canViewFarmExpenses,
        },
      ]
        .filter((s) => s.allowed)
        .map((s) => ({ ...s, label: t(`sections.${s.key}`) })),
    [
      t,
      caps.canViewFarmHealthEvents,
      caps.canViewFarmCases,
      caps.canViewFarmAppointments,
      caps.canViewFarmExpenses,
    ],
  );

  const refreshing =
    (detail.isRefetching || profile.isRefetching || activeBatches.isRefetching) &&
    !detail.isLoading;
  const onRefresh = (): void => {
    void detail.refetch();
    void profile.refetch();
    void activeBatches.refetch();
    void summary.refetch();
    void daily.refetch();
    void weekly.refetch();
    void members.refetch();
  };

  const onSell = (): void => {
    if (!batch) return;
    sellBatch.mutate(
      { batchId: batch.id, body: { status: 'CLOSED' } },
      {
        onSuccess: () => {
          toast.show({ tone: 'success', message: t('batch.sellSuccess') });
          setConfirmSell(false);
          void activeBatches.refetch();
        },
        onError: () => toast.show({ tone: 'danger', message: t('common.error') }),
      },
    );
  };

  const name = detail.data?.name ?? t('details.cattleTitle');
  const location = detail.data?.description ?? null;

  if (detail.isLoading) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('details.cattleTitle')} showBack />
        <Loading label={t('common.loading')} />
      </SafeAreaScreen>
    );
  }
  if (detail.isError) {
    const status = (detail.error as { status?: number } | null)?.status;
    return (
      <SafeAreaScreen>
        <AppHeader title={t('details.cattleTitle')} showBack />
        <View style={{ padding: theme.screenPadding }}>
          {status === 403 || status === 404 ? (
            <EmptyState
              icon="lock-closed-outline"
              title={t('details.notAllowedTitle')}
              message={t('details.notAllowedBody')}
            />
          ) : (
            <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
          )}
        </View>
      </SafeAreaScreen>
    );
  }

  return (
    <SafeAreaScreen>
      <AppHeader
        title={t('details.cattleTitle')}
        showBack
        right={
          caps.canEditOrganization ? (
            <IconButton
              icon="settings-outline"
              variant="soft"
              accessibilityLabel={t('settings.a11y')}
              onPress={() => router.push(Routes.farmSettings(orgId))}
            />
          ) : undefined
        }
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          padding: theme.screenPadding,
          paddingBottom: theme.spacing.huge,
          rowGap: theme.spacing.lg,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      >
        <FarmHeaderCard
          name={name}
          location={location}
          profile={profile.data ?? null}
          icon="paw-outline"
        />

        <FarmStatusCard
          approvalStatus={detail.data?.status ?? 'PENDING'}
          decisionReason={detail.data?.decisionReason}
          subscriptionStatus={detail.data?.details?.subscriptionStatus}
          subscriptionEndDate={detail.data?.details?.subscriptionEndDate}
          hasPendingRenewal={renewals.hasPendingRenewal}
          onRequestRenewal={
            caps.isOwner ? () => router.push(Routes.farmSubscriptionRenewal(orgId)) : undefined
          }
        />

        {caps.isOwner ? (
          <SubscriptionTrialCard
            subject="CATTLE_FARM"
            organizationId={orgId}
            freeTrialEnded={detail.data?.details?.freeTrialEnded ?? !detail.data}
          />
        ) : null}

        {canSeeBatches ? (
          <>
            {activeBatches.isLoading ? (
              <Loading label={t('common.loading')} />
            ) : !batch ? (
              <EmptyBatch canManage={caps.canCreateFarmBatch} orgId={orgId} />
            ) : summary.isLoading || !summary.data ? (
              <Loading label={t('common.loading')} />
            ) : (
              <>
                <LivestockBatchSummaryCard
                  summary={summary.data}
                  canManage={canManage}
                  canSell={caps.canSellFarmBatch}
                  selling={sellBatch.isPending}
                  onAddDaily={() => router.push(Routes.cattleFarmSection(orgId, 'daily'))}
                  onWeeklyReport={() => router.push(Routes.cattleFarmSection(orgId, 'weekly'))}
                  onSell={() => setConfirmSell(true)}
                />

                {canSeeDaily ? (
                  <View style={{ rowGap: theme.spacing.sm }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        columnGap: theme.spacing.sm,
                      }}
                    >
                      <Icon name="clipboard-outline" size="iconSm" color="primary" />
                      <Text variant="subtitle" weight="bold">
                        {t('daily.title')}
                      </Text>
                    </View>
                    {daily.isLoading || weeks.isLoading ? (
                      <Loading label={t('common.loading')} />
                    ) : (
                      <DailyRecordWeekStrip
                        records={daily.data?.items ?? []}
                        weekNumber={currentWeek}
                        todayRecorded={(daily.data?.items ?? []).some(
                          (r) => r.recordDate === businessToday(),
                        )}
                        onAddPress={
                          canManage
                            ? () => router.push(Routes.cattleFarmSection(orgId, 'daily'))
                            : undefined
                        }
                        renderRecord={(r, day) => (
                          <LivestockDailyRecordCard record={r} dayIndex={day} />
                        )}
                      />
                    )}
                  </View>
                ) : null}

                {canSeeDaily && weeks.data && batch ? (
                  <CompletedWeeksSection
                    weeks={weeks.data.weeks}
                    currentWeek={weeks.data.currentWeek}
                    formatWeight={(kg) => `${Number(kg).toLocaleString()} kg`}
                    renderWeekRecords={(week) => (
                      <CattleWeekRecords orgId={orgId} batchId={batch.id} week={week} />
                    )}
                  />
                ) : null}

                {weekly.data ? <LivestockWeeklySummaryCard summary={weekly.data} /> : null}
              </>
            )}

            {closedBatches.batches.length > 0 ? (
              <View style={{ rowGap: theme.spacing.sm }}>
                <Text variant="subtitle" weight="bold">
                  {t('batch.previousTitle')}
                </Text>
                <View style={{ rowGap: theme.spacing.sm }}>
                  {closedBatches.batches.map((b) => (
                    <LivestockBatchRow
                      key={b.id}
                      batch={b}
                      headCountLabel={`${b.headCount} ${t('batch.headUnit')}`}
                      statusLabel={t('batch.statusClosed')}
                      onPress={() => router.push(Routes.cattleBatchDetail(orgId, b.id))}
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </>
        ) : null}

        {canOperateFarm && sectionCards.length > 0 ? (
          <View style={{ rowGap: theme.spacing.sm }}>
            <Text variant="subtitle" weight="bold">
              {t('sections.title')}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
              {sectionCards.map((s) => (
                <FarmSectionCard
                  key={s.key}
                  icon={s.icon}
                  label={s.label}
                  onPress={() => router.push(Routes.cattleFarmSection(orgId, s.key))}
                />
              ))}
              {/* V12 "عيادات الحقل" — owner only (the server re-checks ownership). */}
              {caps.isOwner ? (
                <FarmSectionCard
                  icon="medkit-outline"
                  label={tClinics('viewer.fieldTitle')}
                  onPress={() => router.push(Routes.myClinics('FIELD', orgId) as never)}
                />
              ) : null}
            </View>
          </View>
        ) : null}

        {isApproved && caps.canViewMembers ? (
          <View style={{ rowGap: theme.spacing.xs }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text variant="subtitle" weight="bold">
                {t('details.staffTitle')}
              </Text>
              {caps.canAddMembers ? (
                <Button
                  label={t('details.staffAdd')}
                  variant="ghost"
                  size="sm"
                  leftIcon="add"
                  onPress={() => setAddStaffOpen(true)}
                />
              ) : null}
            </View>
            {members.isLoading ? (
              <Loading label={t('common.loading')} />
            ) : members.members.length === 0 ? (
              <Caption>{t('details.staffEmpty')}</Caption>
            ) : (
              members.members.map((m) => (
                <FarmStaffRow
                  key={m.id}
                  member={m}
                  // Team chats are read-only while the subscription is not active.
                  onChat={canOperateFarm ? chatHandlerFor(m) : undefined}
                />
              ))
            )}
          </View>
        ) : null}
        {/* After the doctors & workers: the field ID + its linked clinics (owner only). */}
        {isApproved && caps.isOwner ? <FieldClinicsFooter farmId={orgId} /> : null}
      </ScrollView>

      <ConfirmationDialog
        visible={confirmSell}
        title={t('batch.sellConfirmTitle')}
        message={t('batch.sellConfirmBody')}
        confirmLabel={t('batch.sellConfirmCta')}
        destructive
        onConfirm={onSell}
        onCancel={() => setConfirmSell(false)}
      />
      <FarmAddStaffSheet
        visible={addStaffOpen}
        onClose={() => setAddStaffOpen(false)}
        organizationId={orgId}
        organizationName={detail.data?.name ?? ''}
      />
    </SafeAreaScreen>
  );
}

function EmptyBatch({ canManage, orgId }: { canManage: boolean; orgId: string }) {
  const theme = useTheme();
  const { t } = useTranslation('sheepCattleFarm');
  return (
    <View
      style={{
        borderRadius: theme.radius.xl,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.lg,
        rowGap: theme.spacing.md,
        ...theme.shadows.card,
      }}
    >
      <EmptyState
        icon="paw-outline"
        title={t('batch.emptyTitle')}
        message={t('batch.emptyBody')}
        actionLabel={canManage ? t('batch.addBatch') : undefined}
        onAction={canManage ? () => router.push(Routes.cattleBatchCreate(orgId)) : undefined}
      />
    </View>
  );
}

/** One finished week's daily records, fetched when its card is expanded. */
export function CattleWeekRecords({
  orgId,
  batchId,
  week,
}: {
  orgId: string;
  batchId: string;
  week: number;
}) {
  const { t } = useTranslation('sheepCattleFarm');
  const q = useCattleDailyRecords(orgId, batchId, { pageSize: 7, week });
  if (q.isLoading) return <Loading label={t('common.loading')} />;
  return (
    <>
      {[...(q.data?.items ?? [])]
        .sort((a, b) => (a.dayNumber ?? 0) - (b.dayNumber ?? 0))
        .map((r, i) => (
          <LivestockDailyRecordCard key={r.id} record={r} dayIndex={r.dayNumber ?? i + 1} />
        ))}
    </>
  );
}
