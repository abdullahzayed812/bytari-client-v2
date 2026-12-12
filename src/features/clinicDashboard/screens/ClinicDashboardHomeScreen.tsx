import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { Button } from '@/components/actions';
import { Card, Icon, type IconName } from '@/components/content';
import { Alert, EmptyState, ErrorState, Loading } from '@/components/feedback';
import { Row, SafeAreaScreen, Section } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Heading, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { animalSpeciesIcon } from '@/features/animals/constants';
import { useOrganizationAnimals } from '@/features/animals/hooks';
import type { ClinicPet } from '@/features/animals/types';
import { useConversationUnreadSummary } from '@/features/chat';
import { useOrganization } from '@/features/organizations';
import { useIncomingOrgStoreOrdersSummary } from '@/features/organizationStore/hooks';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import { ClinicPetSearch, DashboardTile, type DashboardTone } from '../components';
import { useClinicDashboard } from '../hooks';

const RECENT_ANIMALS_COUNT = 5;
const RECENT_CARD_WIDTH = 132;

type Tone = DashboardTone;
const TONES = {
  blue: { surface: 'dashboardBlueSurface', accent: 'dashboardBlueAccent' },
  mint: { surface: 'dashboardMintSurface', accent: 'dashboardMintAccent' },
  amber: { surface: 'dashboardAmberSurface', accent: 'dashboardAmberAccent' },
  rose: { surface: 'dashboardRoseSurface', accent: 'dashboardRoseAccent' },
  violet: { surface: 'dashboardVioletSurface', accent: 'dashboardVioletAccent' },
} as const satisfies Record<string, Tone>;

/**
 * Route `/clinic-dashboard/[organizationId]` — "لوحة العيادة", the CLINIC card's
 * destination from `MyVeterinaryOrganizationsScreen`.
 *
 * Migrated from the legacy `bytari` `app/clinic-dashboard.tsx`, rebuilt on the
 * v2 contracts: the header + stats come from `GET /organizations/:id` and the
 * new `GET /organizations/:id/clinic-dashboard/summary` (clinic-scoped counts +
 * the caller's real RBAC permissions — the legacy screen trusted a client-sent
 * `userId`). Every tile links to an existing v2 screen (animals, open-by-ID,
 * appointments, conversations, broadcast, members, supervisors, profile) and is
 * shown only when the backend says the caller may use it.
 */
export default function ClinicDashboardHomeScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicDashboard');
  const { t: tStore } = useTranslation('organizationStore');
  const { t: tAcc } = useTranslation('clientAccounts');
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';

  const org = useOrganization(orgId);
  const summary = useClinicDashboard(orgId);
  const perms = summary.data?.permissions;
  const isActive = org.data?.status === 'ACTIVE';
  // An expired subscription locks every member (the operational gate shows
  // the expired screen); kept here for a cached profile that just expired.
  const isExpired = org.data?.details.subscriptionStatus === 'EXPIRED';
  // The Admin turned this clinic's store off: its store entry points are hidden
  // (products + orders are kept server-side and come back when it is re-enabled).
  const storeOn = org.data?.details.storeEnabled !== false;
  const recent = useOrganizationAnimals(orgId, { enabled: Boolean(perms?.canViewAnimals) });
  const unread = useConversationUnreadSummary(orgId, { enabled: Boolean(orgId) && isActive });
  // Clinic Store — the incoming-orders badge (`store.order.read` only).
  const orderSummary = useIncomingOrgStoreOrdersSummary(orgId, {
    enabled: Boolean(perms?.canViewStoreOrders) && isActive && !isExpired && storeOn,
  });
  const newOrders = orderSummary.data?.newCount ?? 0;
  const unreadMessages = unread.data?.unreadMessages ?? 0;

  const error = org.error ?? summary.error;
  // 404/403 → not a member (or no such org); 400 → not a CLINIC. Never echo server detail.
  const denied = error instanceof ApiError && [400, 403, 404].includes(error.status);

  if (denied) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('title')} showBack />
        <EmptyState
          icon="lock-closed-outline"
          title={t('notAvailableTitle')}
          message={t('notAvailableBody')}
          actionLabel={t('backToList')}
          onAction={() => router.back()}
        />
      </SafeAreaScreen>
    );
  }

  const refreshing = org.isRefetching || summary.isRefetching;
  const onRefresh = () => {
    void org.refetch();
    void summary.refetch();
    if (perms?.canViewAnimals) void recent.refetch();
  };

  const go = (path: string) => router.push(path as never);
  const recentAnimals = recent.animals.slice(0, RECENT_ANIMALS_COUNT);
  const pending = summary.data?.appointments?.pendingCount ?? 0;

  return (
    <SafeAreaScreen>
      <AppHeader title={t('title')} showBack />

      {org.isLoading || summary.isLoading ? (
        <Loading fill label={t('loading')} />
      ) : !org.data || !summary.data ? (
        <Section spacing="xl">
          <ErrorState error={error} onRetry={onRefresh} />
        </Section>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: theme.spacing.huge }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.primary}
              colors={[theme.colors.primary]}
            />
          }
        >
          {/* --- Clinic info card + headline stats --------------------- */}
          <View
            style={{
              margin: theme.screenPadding,
              padding: theme.spacing.lg,
              borderRadius: theme.radius.xl,
              backgroundColor: theme.colors.primarySoft,
            }}
          >
            <Row gap="md" align="center">
              <View
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: theme.radius.pill,
                  backgroundColor: theme.colors.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}
              >
                {(org.data.details.logoUrl ?? org.data.details.galleryUrls?.[0]) ? (
                  <Image
                    source={{
                      uri: (org.data.details.logoUrl ??
                        org.data.details.galleryUrls?.[0]) as string,
                    }}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="cover"
                  />
                ) : (
                  <Icon name="medkit" size="iconLg" color="primary" />
                )}
              </View>
              <View style={{ flex: 1, rowGap: 2 }}>
                <Heading level={3} numberOfLines={1}>
                  {org.data.name}
                </Heading>
                {org.data.details.address ? (
                  <Row gap="xs">
                    <Icon name="location-outline" size="iconXs" color="textMuted" />
                    <Caption numberOfLines={1}>{org.data.details.address}</Caption>
                  </Row>
                ) : null}
                {org.data.details.phone ? (
                  <Row gap="xs">
                    <Icon name="call-outline" size="iconXs" color="textMuted" />
                    <Caption numberOfLines={1}>{org.data.details.phone}</Caption>
                  </Row>
                ) : null}
              </View>
            </Row>

            <Row justify="space-around" style={{ marginTop: theme.spacing.lg }}>
              {summary.data.animals ? (
                <Stat
                  value={summary.data.animals.activeCount}
                  label={t('stats.activeAnimals')}
                  color="success"
                />
              ) : null}
              {summary.data.clients ? (
                <>
                  <Stat
                    value={summary.data.clients.breeders}
                    label={t('stats.breeders')}
                    color="info"
                    onPress={() => go(Routes.clinicClients(orgId, 'BREEDER'))}
                  />
                  <Stat
                    value={summary.data.clients.fields}
                    label={t('stats.fields')}
                    color="success"
                    onPress={() => go(Routes.clinicClients(orgId, 'FIELD'))}
                  />
                </>
              ) : null}
              <Stat value={summary.data.followersCount} label={t('stats.followers')} color="info" />
              <Stat
                value={summary.data.rating ?? '—'}
                label={t('stats.rating')}
                color="primary"
                onPress={() => go(Routes.organizationReviews(orgId))}
              />
            </Row>
          </View>

          {/* --- Owned-pet search + QR / ID lookup (the primary action) --- */}
          {perms?.canViewAnimals ? (
            <Section spacing="sm">
              <Text variant="bodyStrong" style={{ marginBottom: theme.spacing.sm }}>
                {t('search.title')}
              </Text>
              <ClinicPetSearch organizationId={orgId} canOpen={isActive && !isExpired} />
            </Section>
          ) : null}

          {!isActive ? (
            <Section spacing="sm">
              <Alert tone="warning" title={t('inactiveTitle')} message={t('inactiveBody')} />
            </Section>
          ) : null}
          {isExpired ? (
            <Section spacing="sm">
              <Alert tone="danger" title={t('expiredTitle')} message={t('expiredBody')} />
              {org.data.myRole === 'OWNER' ? (
                <View style={{ marginTop: theme.spacing.sm }}>
                  <Button
                    label={t('renewCta')}
                    variant="outline"
                    leftIcon="refresh-outline"
                    onPress={() => go(Routes.organizationSubscriptionRenewal(orgId))}
                  />
                </View>
              ) : null}
            </Section>
          ) : null}

          {/* --- Today's stats ------------------------------------- */}
          {summary.data.medical || summary.data.appointments ? (
            <Section spacing="lg">
              <Text variant="bodyStrong" style={{ marginBottom: theme.spacing.md }}>
                {t('today.title')}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
                {summary.data.medical ? (
                  <>
                    <TodayStat
                      icon="medkit-outline"
                      tone={TONES.mint}
                      value={summary.data.medical.medicalRecordsToday}
                      label={t('today.medicalRecords')}
                    />
                    {perms?.canViewVaccinations ? (
                      <TodayStat
                        icon="shield-checkmark-outline"
                        tone={TONES.blue}
                        value={summary.data.medical.vaccinationsDueToday}
                        label={t('today.vaccinationsDue')}
                        onPress={() => go(Routes.clinicVaccinations(orgId))}
                      />
                    ) : null}
                    <TodayStat
                      icon="notifications-outline"
                      tone={TONES.amber}
                      value={summary.data.medical.remindersToday}
                      label={t('today.reminders')}
                      onPress={() => go(Routes.clinicReminders(orgId))}
                    />
                    <TodayStat
                      icon="person-circle-outline"
                      tone={TONES.rose}
                      value={summary.data.medical.visitorsToday}
                      label={t('today.visitors')}
                    />
                  </>
                ) : null}
                {summary.data.appointments ? (
                  <>
                    <TodayStat
                      icon="calendar-outline"
                      tone={TONES.violet}
                      value={summary.data.appointments.todayCount}
                      label={t('today.appointments')}
                      onPress={() => go(Routes.clinicDashboardAppointments(orgId))}
                    />
                    <TodayStat
                      icon="hourglass-outline"
                      tone={TONES.amber}
                      value={summary.data.appointments.pendingCount}
                      label={t('today.pendingRequests')}
                      onPress={() => go(Routes.clinicDashboardAppointments(orgId))}
                    />
                  </>
                ) : null}
              </View>
            </Section>
          ) : null}

          {/* --- Recent animals ------------------------------------ */}
          {perms?.canViewAnimals ? (
            <Section spacing="lg">
              <Row justify="space-between" align="center">
                <Text variant="bodyStrong">{t('recent.title')}</Text>
                {recentAnimals.length > 0 ? (
                  <Text
                    variant="label"
                    color="primary"
                    onPress={() => go(Routes.organizationAnimals(orgId))}
                  >
                    {t('recent.viewAll')}
                  </Text>
                ) : null}
              </Row>
              {recent.isLoading ? (
                <Loading />
              ) : recentAnimals.length === 0 ? (
                <EmptyState
                  icon="paw-outline"
                  title={t('recent.empty')}
                  message={t('recent.emptyHint')}
                />
              ) : (
                <FlatList
                  data={recentAnimals}
                  keyExtractor={(p) => p.animalId}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginTop: theme.spacing.md }}
                  ItemSeparatorComponent={() => <View style={{ width: theme.spacing.md }} />}
                  renderItem={({ item }) => (
                    <RecentAnimalCard
                      pet={item}
                      onPress={() => go(Routes.organizationAnimalDetail(orgId, item.animalId))}
                    />
                  )}
                />
              )}
            </Section>
          ) : null}

          {/* --- الإدارة الطبية ------------------------------------ */}
          <TileGroup title={t('groups.medical')}>
            {perms?.canViewClients ? (
              <>
                <DashboardTile
                  testID="tile-breeders"
                  icon="people-outline"
                  tone={TONES.blue}
                  label={t('quick.breeders')}
                  count={summary.data.clients?.breeders}
                  onPress={() => go(Routes.clinicClients(orgId, 'BREEDER'))}
                />
                <DashboardTile
                  testID="tile-fields"
                  icon="leaf-outline"
                  tone={TONES.mint}
                  label={t('quick.fields')}
                  count={summary.data.clients?.fields}
                  onPress={() => go(Routes.clinicClients(orgId, 'FIELD'))}
                />
              </>
            ) : null}
            {perms?.canCreateMedicalRecords ? (
              <>
                <DashboardTile
                  icon="flash-outline"
                  tone={TONES.blue}
                  label={t('quick.quickReview')}
                  count={summary.data.medical?.medicalAnimals}
                  onPress={() => go(Routes.clinicQuickReview(orgId))}
                />
                <DashboardTile
                  icon="clipboard-outline"
                  tone={TONES.mint}
                  label={t('quick.fullExam')}
                  count={summary.data.medical?.medicalAnimals}
                  onPress={() => go(Routes.clinicFullExam(orgId))}
                />
              </>
            ) : null}
            {perms?.canViewVaccinations ? (
              <DashboardTile
                icon="shield-checkmark-outline"
                tone={TONES.mint}
                label={t('quick.vaccinations')}
                count={summary.data.medical?.vaccinationAnimals}
                badge={summary.data.medical?.vaccinationsDueToday}
                onPress={() => go(Routes.clinicVaccinations(orgId))}
              />
            ) : null}
            {perms?.canViewMedicalRecords ? (
              <DashboardTile
                icon="notifications-outline"
                tone={TONES.amber}
                label={t('quick.reminders')}
                count={summary.data.medical?.reminderAnimals}
                badge={summary.data.medical?.remindersToday}
                onPress={() => go(Routes.clinicReminders(orgId))}
              />
            ) : null}
            {perms?.canViewAnimals ? (
              <DashboardTile
                icon="paw-outline"
                tone={TONES.amber}
                label={t('quick.animals')}
                count={summary.data.animals?.activeCount}
                onPress={() => go(Routes.organizationAnimals(orgId))}
              />
            ) : null}
            {perms?.canViewAnimals && isActive ? (
              <DashboardTile
                icon="qr-code-outline"
                tone={TONES.mint}
                label={t('quick.openPet')}
                onPress={() => go(Routes.organizationAnimalsOpen(orgId))}
              />
            ) : null}
            {perms?.canViewAppointments ? (
              <DashboardTile
                icon="calendar-outline"
                tone={TONES.rose}
                label={t('quick.appointments')}
                badge={pending}
                badgeLabel={t('quick.pendingBadge', { count: pending })}
                onPress={() => go(Routes.clinicDashboardAppointments(orgId))}
              />
            ) : null}
            {perms?.canViewMedicalRecords ? (
              <DashboardTile
                icon="settings-outline"
                tone={TONES.violet}
                label={t('quick.quickReviewSettings')}
                onPress={() => go(Routes.clinicQuickReviewSettings(orgId))}
              />
            ) : null}
            {/* Part 2 — breeder / field labs (design "التحاليل") + their due items. */}
            {perms?.canViewClients && perms.canViewClientRecords ? (
              <>
                <DashboardTile
                  testID="tile-client-labs"
                  icon="flask-outline"
                  tone={TONES.blue}
                  label={t('quick.clientLabs')}
                  onPress={() => go(Routes.clinicClientLabs(orgId))}
                />
                <DashboardTile
                  testID="tile-medical-alerts"
                  icon="alarm-outline"
                  tone={TONES.amber}
                  label={t('quick.medicalAlerts')}
                  onPress={() => go(Routes.clinicMedicalAlerts(orgId))}
                />
              </>
            ) : null}
          </TileGroup>

          {/* --- الحسابات: breeder / field debts and payments -------- */}
          {perms?.canViewAccounts ? (
            <TileGroup title={tAcc('tiles.group')}>
              <DashboardTile
                testID="tile-debts"
                icon="wallet-outline"
                tone={TONES.amber}
                label={tAcc('tiles.debts')}
                onPress={() => go(Routes.orgDebts(orgId))}
              />
              {perms.canRecordPayments ? (
                <DashboardTile
                  testID="tile-pay-debt"
                  icon="cash-outline"
                  tone={TONES.mint}
                  label={tAcc('tiles.payDebt')}
                  onPress={() => go(Routes.orgDebtsPay(orgId))}
                />
              ) : null}
            </TileGroup>
          ) : null}

          {/* --- المتجر والطلبات (Clinic Store) ---------------------- */}
          {storeOn &&
          (perms?.canViewProducts || perms?.canViewStoreOrders || perms?.canAssignSupervisors) ? (
            <TileGroup title={t('groups.store')}>
              {perms?.canViewProducts ? (
                <DashboardTile
                  icon="cube-outline"
                  tone={TONES.violet}
                  label={tStore('dashboard.manageProducts')}
                  onPress={() => go(Routes.organizationOfficeProducts(orgId))}
                />
              ) : null}
              {perms?.canViewStoreOrders ? (
                <DashboardTile
                  icon="receipt-outline"
                  tone={TONES.amber}
                  label={tStore('dashboard.incomingOrders')}
                  badge={newOrders}
                  badgeLabel={tStore('incoming.newCount', { count: newOrders })}
                  onPress={() => go(Routes.orgStoreIncomingOrders(orgId))}
                />
              ) : null}
              {perms?.canAssignSupervisors ? (
                <DashboardTile
                  icon="shield-checkmark-outline"
                  tone={TONES.mint}
                  label={tStore('dashboard.storeSupervisors')}
                  onPress={() => go(Routes.orgStoreSupervisors(orgId))}
                />
              ) : null}
            </TileGroup>
          ) : null}

          {/* --- الخدمات والتواصل ---------------------------------- */}
          <TileGroup title={t('groups.services')}>
            <DashboardTile
              icon="chatbubbles-outline"
              tone={TONES.blue}
              label={t('quick.conversations')}
              badge={unreadMessages}
              badgeLabel={t('quick.unreadBadge', { count: unreadMessages })}
              onPress={() => go(Routes.clinicDashboardConversations(orgId))}
            />
            {perms?.canSendBroadcast && isActive && !isExpired ? (
              <>
                <DashboardTile
                  icon="paper-plane-outline"
                  tone={TONES.violet}
                  label={t('quick.broadcast')}
                  onPress={() => go(Routes.clinicDashboardBroadcast(orgId))}
                />
                <DashboardTile
                  icon="megaphone-outline"
                  tone={TONES.rose}
                  label={t('quick.broadcastVisitors')}
                  onPress={() =>
                    router.push({
                      pathname: Routes.clinicDashboardBroadcast(orgId) as never,
                      params: { audience: 'CLINIC_VISITORS' },
                    })
                  }
                />
              </>
            ) : null}
            {/* Followers sits beside "إرسال رسالة للمراجعين" (same gate as the Followers page). */}
            {perms?.canSendBroadcast ? (
              <DashboardTile
                icon="heart-outline"
                tone={TONES.rose}
                label={t('quick.followers')}
                onPress={() => go(Routes.organizationFollowers(orgId))}
              />
            ) : null}
          </TileGroup>

          {/* --- Quick settings (management) ----------------------- */}
          <Section spacing="lg">
            <Text variant="bodyStrong" style={{ marginBottom: theme.spacing.md }}>
              {t('groups.management')}
            </Text>
            <View style={{ rowGap: theme.spacing.sm }}>
              {/* One Employees page for staff, veterinarians and supervisors. */}
              {perms?.canViewMembers ? (
                <SettingRow
                  icon="people-outline"
                  label={t('settings.employees')}
                  onPress={() => go(Routes.organizationEmployees(orgId))}
                />
              ) : null}
              {/* Followers: a quick-access tile beside the visitors broadcast. */}
              {perms?.canEditOrganization ? (
                <SettingRow
                  icon="settings-outline"
                  label={t('settings.editProfile')}
                  onPress={() => go(Routes.organizationEdit(orgId))}
                />
              ) : null}
              <SettingRow
                icon="star-outline"
                label={t('settings.reviews')}
                onPress={() => go(Routes.organizationReviews(orgId))}
              />
              <SettingRow
                icon="business-outline"
                label={t('settings.profile')}
                onPress={() => go(Routes.organizationDetail(orgId))}
              />
            </View>
          </Section>
        </ScrollView>
      )}
    </SafeAreaScreen>
  );
}

function TileGroup({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <Section spacing="lg">
      <Text variant="bodyStrong" style={{ marginBottom: theme.spacing.md }}>
        {title}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md }}>
        {children}
      </View>
    </Section>
  );
}

function Stat({
  value,
  label,
  color,
  onPress,
}: {
  value: string | number;
  label: string;
  color: 'primary' | 'success' | 'info';
  onPress?: () => void;
}) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={{ alignItems: 'center', rowGap: 2 }}
    >
      <Text variant="heading" color={color}>
        {value}
      </Text>
      <Caption>{label}</Caption>
    </Pressable>
  );
}

function TodayStat({
  icon,
  tone,
  value,
  label,
  onPress,
}: {
  icon: IconName;
  tone: Tone;
  value: number;
  label: string;
  onPress?: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${label}: ${value}`}
      style={({ pressed }) => [
        {
          flexGrow: 1,
          minWidth: '30%',
          alignItems: 'center',
          rowGap: 4,
          paddingVertical: theme.spacing.md,
          borderRadius: theme.radius.lg,
          backgroundColor: theme.colors[tone.surface],
        },
        pressed && { opacity: 0.85 },
      ]}
    >
      <Icon name={icon} size="iconMd" color={tone.accent} />
      <Text variant="title" weight="bold" style={{ color: theme.colors[tone.accent] }}>
        {value}
      </Text>
      <Caption style={{ textAlign: 'center' }}>{label}</Caption>
    </Pressable>
  );
}

function SettingRow({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Card variant="outlined" padding="md" onPress={onPress} accessibilityLabel={label}>
      <Row gap="md">
        <Icon name={icon} size="iconMd" color="primary" />
        <Text variant="bodyMedium" style={{ flex: 1 }}>
          {label}
        </Text>
        <Icon name="chevron-forward" directional size="iconSm" color="textMuted" />
      </Row>
    </Card>
  );
}

function RecentAnimalCard({ pet, onPress }: { pet: ClinicPet; onPress: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation('orgAnimals');
  return (
    <Card
      variant="outlined"
      padding="md"
      onPress={onPress}
      accessibilityLabel={t('card.open', { name: pet.animal.name })}
      style={{ width: RECENT_CARD_WIDTH }}
    >
      <View style={{ alignItems: 'center', rowGap: theme.spacing.xs }}>
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.surfaceAccent,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          {pet.animal.photoUrl ? (
            <Image
              source={{ uri: pet.animal.photoUrl }}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
            />
          ) : (
            <Icon name={animalSpeciesIcon(pet.animal.species)} size="iconMd" color="primary" />
          )}
        </View>
        <Text variant="bodyStrong" numberOfLines={1}>
          {pet.animal.name}
        </Text>
        <Caption numberOfLines={1}>
          {t(`species.${pet.animal.species}`, { defaultValue: pet.animal.species })}
        </Caption>
      </View>
    </Card>
  );
}
