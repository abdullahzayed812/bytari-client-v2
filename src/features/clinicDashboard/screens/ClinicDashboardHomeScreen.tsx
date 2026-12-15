import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Button } from '@/components/actions';
import {
  AlertStrip,
  DashGrid,
  DashSectionHead,
  DashStat,
  DashTile,
  EmptyBox,
  LinkRow,
  ListBox,
  OrgProfileCard,
} from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SafeAreaScreen, Section } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { useOrganizationAnimals } from '@/features/animals/hooks';
import { useConversationUnreadSummary } from '@/features/chat';
import { AlertsStrip, useFinanceAlertsTotal, useFinanceCaps } from '@/features/finance';
import { useOrganization } from '@/features/organizations';
import { useIncomingOrgStoreOrdersSummary } from '@/features/organizationStore/hooks';
import { OrgToolsTiles } from '@/features/orgTools/components/OrgToolsTiles';
import { useSalesCaps } from '@/features/sales';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { ClinicSearch } from '../components';
import { useClinicDashboard } from '../hooks';

const RECENT_ANIMALS_COUNT = 5;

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
  const { t: tAnimals } = useTranslation('orgAnimals');
  const { t: tSales } = useTranslation('sales');
  const { t: tFin } = useTranslation('finance');
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';

  const org = useOrganization(orgId);
  const summary = useClinicDashboard(orgId);
  const perms = summary.data?.permissions;
  const sales = useSalesCaps(orgId);
  const fin = useFinanceCaps(orgId);
  const alertsTotal = useFinanceAlertsTotal(orgId, fin.canViewAlerts);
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
          contentContainerStyle={{
            paddingHorizontal: theme.screenPadding,
            paddingTop: theme.spacing.md,
            paddingBottom: theme.spacing.huge,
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
          {/* --- `.officeprofile.dashprofile` — clinic head + stats -------- */}
          <OrgProfileCard
            testID="clinic-profile-card"
            name={org.data.name}
            logoUrl={org.data.details.logoUrl ?? org.data.details.galleryUrls?.[0] ?? null}
            icon="medkit-outline"
            meta={[
              org.data.details.address,
              org.data.details.phone ? `\u200E${org.data.details.phone}` : null,
            ]}
            status={
              org.data.details.subscriptionStatus === 'ACTIVE' &&
              org.data.details.subscriptionEndDate
                ? t('subscriptionUntil', { date: formatDate(org.data.details.subscriptionEndDate) })
                : null
            }
            stats={[
              ...(summary.data.clients
                ? [
                    {
                      value: summary.data.clients.breeders,
                      label: t('stats.breeders'),
                      onPress: () => go(Routes.clinicClients(orgId, 'BREEDER')),
                    },
                    {
                      value: summary.data.clients.fields,
                      label: t('stats.fields'),
                      onPress: () => go(Routes.clinicClients(orgId, 'FIELD')),
                    },
                  ]
                : []),
              ...(summary.data.animals
                ? [{ value: summary.data.animals.activeCount, label: t('stats.activeAnimals') }]
                : []),
              { value: summary.data.followersCount, label: t('stats.followers') },
              {
                value: summary.data.rating ?? '—',
                label: t('stats.rating'),
                onPress: () => go(Routes.organizationReviews(orgId)),
              },
            ]}
          />

          {!isActive ? (
            <View style={{ marginTop: 12 }}>
              <AlertStrip text={t('inactiveTitle')} body={t('inactiveBody')} />
            </View>
          ) : null}
          {isExpired ? (
            <View style={{ marginTop: 12 }}>
              <AlertStrip
                tone="danger"
                icon="alert-circle-outline"
                text={t('expiredTitle')}
                body={t('expiredBody')}
              >
                {org.data.myRole === 'OWNER' ? (
                  <Button
                    label={t('renewCta')}
                    variant="outline"
                    leftIcon="refresh-outline"
                    onPress={() => go(Routes.organizationSubscriptionRenewal(orgId))}
                  />
                ) : null}
              </AlertStrip>
            </View>
          ) : null}
          {isActive && !isExpired && pending > 0 ? (
            <View style={{ marginTop: 12 }}>
              <AlertStrip
                testID="clinic-pending-strip"
                text={t('quick.pendingBadge', { count: pending })}
                onPress={() => go(Routes.clinicDashboardAppointments(orgId))}
              />
            </View>
          ) : null}

          {isActive && !isExpired && fin.canViewAlerts ? (
            <AlertsStrip organizationId={orgId} />
          ) : null}

          {/* --- Unified search: animals, breeders, fields + auto-recognising QR --- */}
          {perms?.canViewAnimals || perms?.canViewClients ? (
            <>
              <DashSectionHead title={t('search.title')} />
              <ClinicSearch
                organizationId={orgId}
                canOpen={isActive && !isExpired}
                canViewAnimals={Boolean(perms?.canViewAnimals)}
                canViewClients={Boolean(perms?.canViewClients)}
                canManageClients={Boolean(perms?.canManageClients)}
              />
            </>
          ) : null}

          {/* --- `.dashstats` — today ------------------------------------- */}
          {summary.data.medical || summary.data.appointments ? (
            <>
              <DashSectionHead title={t('today.title')} />
              <DashGrid>
                {summary.data.medical ? (
                  <>
                    <DashStat
                      tone="green"
                      icon="clipboard-outline"
                      value={summary.data.medical.medicalRecordsToday}
                      label={t('today.medicalRecords')}
                    />
                    {perms?.canViewVaccinations ? (
                      <DashStat
                        tone="blue"
                        icon="shield-checkmark-outline"
                        value={summary.data.medical.vaccinationsDueToday}
                        label={t('today.vaccinationsDue')}
                        onPress={() => go(Routes.clinicVaccinations(orgId))}
                      />
                    ) : null}
                    <DashStat
                      tone="orange"
                      icon="notifications-outline"
                      value={summary.data.medical.remindersToday}
                      label={t('today.reminders')}
                      onPress={() => go(Routes.clinicReminders(orgId))}
                    />
                    <DashStat
                      tone="red"
                      icon="person-outline"
                      value={summary.data.medical.visitorsToday}
                      label={t('today.visitors')}
                    />
                  </>
                ) : null}
                {summary.data.appointments ? (
                  <>
                    <DashStat
                      tone="purple"
                      icon="calendar-outline"
                      value={summary.data.appointments.todayCount}
                      label={t('today.appointments')}
                      onPress={() => go(Routes.clinicDashboardAppointments(orgId))}
                    />
                    <DashStat
                      tone="orange"
                      icon="cart-outline"
                      value={summary.data.appointments.pendingCount}
                      label={t('today.pendingRequests')}
                      onPress={() => go(Routes.clinicDashboardAppointments(orgId))}
                    />
                  </>
                ) : null}
              </DashGrid>
            </>
          ) : null}

          {/* --- `.dashrecent` — recent animals ---------------------------- */}
          {perms?.canViewAnimals ? (
            <>
              <DashSectionHead
                title={t('recent.title')}
                action={recentAnimals.length > 0 ? t('recent.viewAll') : undefined}
                onAction={() => go(Routes.organizationAnimals(orgId))}
              />
              {recent.isLoading ? (
                <Loading />
              ) : recentAnimals.length === 0 ? (
                <EmptyBox text={t('recent.empty')} icon="paw-outline" />
              ) : (
                <ListBox>
                  {recentAnimals.map((p) => (
                    <LinkRow
                      key={p.animalId}
                      tone="green"
                      icon="paw-outline"
                      imageUrl={p.animal.photoUrl}
                      title={p.animal.name}
                      accessibilityLabel={tAnimals('card.open', { name: p.animal.name })}
                      subtitle={tAnimals(`species.${p.animal.species}`, {
                        defaultValue: p.animal.species,
                      })}
                      onPress={() => go(Routes.organizationAnimalDetail(orgId, p.animalId))}
                    />
                  ))}
                </ListBox>
              )}
            </>
          ) : null}

          {/* --- الإدارة الطبية ------------------------------------------- */}
          <DashSectionHead title={t('groups.medical')} />
          <DashGrid>
            {perms?.canCreateMedicalRecords ? (
              <>
                <DashTile
                  tone="blue"
                  icon="flash-outline"
                  label={t('quick.quickReview')}
                  count={summary.data.medical?.medicalAnimals}
                  onPress={() => go(Routes.clinicQuickReview(orgId))}
                />
                <DashTile
                  tone="green"
                  icon="clipboard-outline"
                  label={t('quick.fullExam')}
                  count={summary.data.medical?.medicalAnimals}
                  onPress={() => go(Routes.clinicFullExam(orgId))}
                />
              </>
            ) : null}
            {perms?.canViewClients ? (
              <>
                <DashTile
                  testID="tile-breeders"
                  tone="green"
                  icon="people-outline"
                  label={t('quick.breeders')}
                  count={summary.data.clients?.breeders}
                  onPress={() => go(Routes.clinicClients(orgId, 'BREEDER'))}
                />
                <DashTile
                  testID="tile-fields"
                  tone="orange"
                  icon="paw-outline"
                  label={t('quick.fields')}
                  count={summary.data.clients?.fields}
                  onPress={() => go(Routes.clinicClients(orgId, 'FIELD'))}
                />
              </>
            ) : null}
            {perms?.canViewAnimals ? (
              <DashTile
                tone="orange"
                icon="paw-outline"
                label={t('quick.animals')}
                count={summary.data.animals?.activeCount}
                onPress={() => go(Routes.organizationAnimals(orgId))}
              />
            ) : null}
            {perms?.canViewVaccinations ? (
              <DashTile
                tone="green"
                icon="shield-checkmark-outline"
                label={t('quick.vaccinations')}
                count={summary.data.medical?.vaccinationAnimals}
                badge={summary.data.medical?.vaccinationsDueToday}
                onPress={() => go(Routes.clinicVaccinations(orgId))}
              />
            ) : null}
            {perms?.canViewAppointments ? (
              <DashTile
                tone="purple"
                icon="calendar-outline"
                label={t('quick.appointments')}
                badge={pending}
                badgeLabel={t('quick.pendingBadge', { count: pending })}
                onPress={() => go(Routes.clinicDashboardAppointments(orgId))}
              />
            ) : null}
            {perms?.canViewMedicalRecords ? (
              <DashTile
                tone="orange"
                icon="notifications-outline"
                label={t('quick.reminders')}
                count={summary.data.medical?.reminderAnimals}
                badge={summary.data.medical?.remindersToday}
                onPress={() => go(Routes.clinicReminders(orgId))}
              />
            ) : null}
            {perms?.canViewMedicalRecords ? (
              <DashTile
                tone="purple"
                icon="options-outline"
                label={t('quick.quickReviewSettings')}
                onPress={() => go(Routes.clinicQuickReviewSettings(orgId))}
              />
            ) : null}
            {/* Part 2 — breeder / field labs (design "التحاليل") + their due items. */}
            {perms?.canViewClients && perms.canViewClientRecords ? (
              <>
                <DashTile
                  testID="tile-client-labs"
                  tone="indigo"
                  icon="flask-outline"
                  label={t('quick.clientLabs')}
                  onPress={() => go(Routes.clinicClientLabs(orgId))}
                />
                <DashTile
                  testID="tile-medical-alerts"
                  tone="orange"
                  icon="alarm-outline"
                  label={t('quick.medicalAlerts')}
                  onPress={() => go(Routes.clinicMedicalAlerts(orgId))}
                />
              </>
            ) : null}
            {perms?.canViewAnimals && isActive ? (
              <DashTile
                tone="teal"
                icon="qr-code-outline"
                label={t('quick.openPet')}
                onPress={() => go(Routes.organizationAnimalsOpen(orgId))}
              />
            ) : null}
          </DashGrid>

          {/* --- الإدارة المالية والمخزون (V36): sales, stock, debts ------- */}
          {sales.canSell ||
          sales.canViewItems ||
          sales.canViewSales ||
          perms?.canViewAccounts ||
          fin.canViewPurchases ||
          fin.canViewSuppliers ||
          fin.canViewExpenses ||
          fin.canViewReports ||
          fin.canViewAlerts ? (
            <>
              <DashSectionHead title={tSales('tiles.financeGroup')} />
              <DashGrid>
                {sales.canSell ? (
                  <DashTile
                    testID="tile-new-sale"
                    tone="green"
                    icon="cart-outline"
                    label={tSales('tiles.newSale')}
                    onPress={() => go(Routes.orgNewSale(orgId))}
                  />
                ) : null}
                {sales.canManageItems ? (
                  <DashTile
                    testID="tile-add-item"
                    tone="blue"
                    icon="add-circle-outline"
                    label={tSales('tiles.addItem')}
                    onPress={() => go(Routes.orgItemNew(orgId))}
                  />
                ) : null}
                {sales.canViewItems ? (
                  <DashTile
                    testID="tile-items"
                    tone="teal"
                    icon="cube-outline"
                    label={tSales('tiles.items')}
                    onPress={() => go(Routes.orgItems(orgId))}
                  />
                ) : null}
                {sales.canViewSales ? (
                  <DashTile
                    testID="tile-receipts"
                    tone="purple"
                    icon="receipt-outline"
                    label={tSales('tiles.receipts')}
                    onPress={() => go(Routes.orgReceipts(orgId))}
                  />
                ) : null}
                {perms?.canViewAccounts ? (
                  <DashTile
                    testID="tile-debts"
                    tone="orange"
                    icon="wallet-outline"
                    label={tAcc('tiles.debts')}
                    onPress={() => go(Routes.orgDebts(orgId))}
                  />
                ) : null}
                {perms?.canViewAccounts && perms.canRecordPayments ? (
                  <DashTile
                    testID="tile-pay-debt"
                    tone="orange"
                    icon="cash-outline"
                    label={tAcc('tiles.payDebt')}
                    onPress={() => go(Routes.orgDebtsPay(orgId))}
                  />
                ) : null}
                {fin.canViewPurchases ? (
                  <DashTile
                    testID="tile-purchases"
                    tone="indigo"
                    icon="cart-outline"
                    label={tFin('tiles.purchases')}
                    onPress={() => go(Routes.orgPurchases(orgId))}
                  />
                ) : null}
                {fin.canViewSuppliers ? (
                  <DashTile
                    testID="tile-suppliers"
                    tone="gray"
                    icon="business-outline"
                    label={tFin('tiles.suppliers')}
                    onPress={() => go(Routes.orgSuppliers(orgId))}
                  />
                ) : null}
                {fin.canViewExpenses ? (
                  <DashTile
                    testID="tile-expenses"
                    tone="orange"
                    icon="cash-outline"
                    label={tFin('tiles.expenses')}
                    onPress={() => go(Routes.orgExpenses(orgId))}
                  />
                ) : null}
                {fin.canViewReports ? (
                  <DashTile
                    testID="tile-reports"
                    tone="teal"
                    icon="bar-chart-outline"
                    label={tFin('tiles.reports')}
                    onPress={() => go(Routes.orgReports(orgId))}
                  />
                ) : null}
                {sales.canViewSales ? (
                  <DashTile
                    testID="tile-returns"
                    tone="pink"
                    icon="return-down-back-outline"
                    label={tSales('tiles.returns')}
                    onPress={() => go(Routes.orgReturns(orgId))}
                  />
                ) : null}
                {fin.canViewAlerts ? (
                  <DashTile
                    testID="tile-alerts"
                    tone="orange"
                    icon="notifications-outline"
                    label={tFin('tiles.alerts')}
                    badge={alertsTotal}
                    badgeLabel={tFin('alertsCenter.strip', { count: alertsTotal })}
                    onPress={() => go(Routes.orgAlerts(orgId))}
                  />
                ) : null}
              </DashGrid>
            </>
          ) : null}

          {/* --- Slice C: حاسبة الجرعات / السجلات / النشاط / الوصل ------ */}
          <OrgToolsTiles organizationId={orgId} />

          {/* --- الخدمات والتواصل (+ the Clinic Store) ---------------------- */}
          <DashSectionHead title={t('groups.services')} />
          <DashGrid>
            {/* V36 "إدارة المنشورات" — first tile of the group, per the design. */}
            {perms?.canManagePosts ? (
              <DashTile
                tone="teal"
                icon="chatbubbles-outline"
                label={t('posts.manageTitle')}
                onPress={() => go(Routes.clinicDashboardPosts(orgId))}
              />
            ) : null}
            {storeOn && perms?.canViewProducts ? (
              <DashTile
                tone="purple"
                icon="storefront-outline"
                label={tStore('dashboard.manageProducts')}
                onPress={() => go(Routes.organizationOfficeProducts(orgId))}
              />
            ) : null}
            {storeOn && perms?.canViewStoreOrders ? (
              <DashTile
                tone="orange"
                icon="clipboard-outline"
                label={tStore('dashboard.incomingOrders')}
                badge={newOrders}
                badgeLabel={tStore('incoming.newCount', { count: newOrders })}
                onPress={() => go(Routes.orgStoreIncomingOrders(orgId))}
              />
            ) : null}
            <DashTile
              tone="blue"
              icon="chatbubble-outline"
              label={t('quick.conversations')}
              badge={unreadMessages}
              badgeLabel={t('quick.unreadBadge', { count: unreadMessages })}
              onPress={() => go(Routes.clinicDashboardConversations(orgId))}
            />
            {/* Followers sits beside the broadcasts (same gate as the Followers page). */}
            {perms?.canSendBroadcast ? (
              <DashTile
                tone="pink"
                icon="heart-outline"
                label={t('quick.followers')}
                onPress={() => go(Routes.organizationFollowers(orgId))}
              />
            ) : null}
            {perms?.canSendBroadcast && isActive && !isExpired ? (
              <>
                <DashTile
                  tone="orange"
                  icon="paper-plane-outline"
                  label={t('quick.broadcastVisitors')}
                  onPress={() =>
                    router.push({
                      pathname: Routes.clinicDashboardBroadcast(orgId) as never,
                      params: { audience: 'CLINIC_VISITORS' },
                    })
                  }
                />
                <DashTile
                  tone="purple"
                  icon="paper-plane-outline"
                  label={t('quick.broadcast')}
                  onPress={() => go(Routes.clinicDashboardBroadcast(orgId))}
                />
              </>
            ) : null}
          </DashGrid>

          {/* --- إدارة العيادة ---------------------------------------------- */}
          <DashSectionHead title={t('groups.management')} />
          <DashGrid>
            {/* One Employees page for staff, veterinarians and supervisors. */}
            {perms?.canViewMembers ? (
              <DashTile
                tone="indigo"
                icon="people-outline"
                label={t('settings.employees')}
                onPress={() => go(Routes.organizationEmployees(orgId))}
              />
            ) : null}
            {storeOn && perms?.canAssignSupervisors ? (
              <DashTile
                tone="green"
                icon="shield-checkmark-outline"
                label={tStore('dashboard.storeSupervisors')}
                onPress={() => go(Routes.orgStoreSupervisors(orgId))}
              />
            ) : null}
            {perms?.canEditOrganization ? (
              <DashTile
                tone="gray"
                icon="options-outline"
                label={t('settings.editProfile')}
                onPress={() => go(Routes.organizationEdit(orgId))}
              />
            ) : null}
            <DashTile
              tone="gold"
              icon="star-outline"
              label={t('settings.reviews')}
              onPress={() => go(Routes.organizationReviews(orgId))}
            />
            <DashTile
              tone="teal"
              icon="business-outline"
              label={t('settings.profile')}
              onPress={() => go(Routes.organizationDetail(orgId))}
            />
          </DashGrid>
        </ScrollView>
      )}
    </SafeAreaScreen>
  );
}
