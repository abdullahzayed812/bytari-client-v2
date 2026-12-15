import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import {
  DashGrid,
  DashSectionHead,
  DashTile,
  EmptyBox,
  OrgProfileCard,
  SectionHero,
} from '@/components/designKit';
import { ErrorState, Loading } from '@/components/feedback';
import { ScrollScreen, Section } from '@/components/layout';
import { Routes } from '@/constants/routes';
import { useConversationUnreadSummary } from '@/features/chat';
import { AlertsStrip, useFinanceAlertsTotal, useFinanceCaps } from '@/features/finance';
import { OfficeCustomerSearch } from '@/features/officeCustomers/components/OfficeCustomerSearch';
import {
  orgCapabilities,
  useOrganization,
  useOrganizationSubscriptionRenewals,
} from '@/features/organizations';
import { useIncomingOrgStoreOrdersSummary } from '@/features/organizationStore/hooks';
import { OrgToolsTiles } from '@/features/orgTools/components/OrgToolsTiles';
import { SubscriptionTrialCard } from '@/features/subscriptions';
import { useCapabilities } from '@/hooks';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { VeterinaryOfficeDashboardShell, VeterinaryOfficeStatusCard } from '../components';
import { useVeterinaryOfficeDashboard } from '../hooks';

/** Route `/vet-office-dashboard/[organizationId]` — the Dashboard home. */
export default function VeterinaryOfficeDashboardHomeScreen() {
  const theme = useTheme();
  const { t } = useTranslation('veterinaryOfficeDashboard');
  const { t: tStore } = useTranslation('organizationStore');
  const { t: tAcc } = useTranslation('clientAccounts');
  const { t: tSales } = useTranslation('sales');
  const { t: tFin } = useTranslation('finance');
  const { t: tc } = useTranslation('common');
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';

  const org = useOrganization(orgId);
  const isApproved = org.data?.status === 'ACTIVE';
  const canOperate = isApproved && org.data?.details.subscriptionStatus === 'ACTIVE';
  const isOwner = org.data?.myRole === 'OWNER';
  const caps = useCapabilities();
  // EXPIRED → the backend refuses every management read (403
  // ORGANIZATION_SUBSCRIPTION_EXPIRED) until renewal; ADMIN bypasses.
  const isLocked = org.data?.details.subscriptionStatus === 'EXPIRED' && !caps.isAdmin;
  // What THIS member may see / do — the owner's grants for a supervisor, the
  // role's for a veterinarian / employee. The backend authorizes every call.
  const orgCaps = orgCapabilities(org.data?.myRole, caps.isAdmin, org.data?.myPermissions);
  const fin = useFinanceCaps(orgId);
  const alertsTotal = useFinanceAlertsTotal(orgId, fin.canViewAlerts);
  const canViewProducts = orgCaps.canViewStoreProducts;
  const canManageProducts = orgCaps.canManageStoreProducts;
  const renewals = useOrganizationSubscriptionRenewals(orgId, { enabled: isApproved });
  const summary = useVeterinaryOfficeDashboard(orgId, {
    enabled: Boolean(org.data) && !isLocked && canViewProducts,
  });
  const unread = useConversationUnreadSummary(orgId, { enabled: Boolean(orgId) && canOperate });
  // Veterinary Office Store — incoming orders (`store.order.read`).
  const orderSummary = useIncomingOrgStoreOrdersSummary(orgId, {
    enabled: Boolean(org.data) && !isLocked && orgCaps.canViewStoreOrders,
  });
  const newOrders = orderSummary.data?.newCount ?? 0;
  const unreadMessages = unread.data?.unreadMessages ?? 0;

  return (
    <VeterinaryOfficeDashboardShell organizationId={orgId} active="home">
      <ScrollScreen padded={false}>
        {org.isLoading ? (
          <Section spacing="xl">
            <Loading />
          </Section>
        ) : org.isError || !org.data ? (
          <Section spacing="xl">
            <ErrorState error={org.error} onRetry={() => void org.refetch()} />
          </Section>
        ) : (
          <View style={{ paddingHorizontal: theme.screenPadding, paddingTop: theme.spacing.md }}>
            {/* --- `.officeprofile.dashprofile` — office head + stats ------- */}
            <OrgProfileCard
              testID="office-profile-card"
              // The dashboard has no header: back lives in the profile card.
              onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              backLabel={tc('actions.back')}
              name={org.data.name}
              logoUrl={org.data.details.logoUrl ?? org.data.details.galleryUrls?.[0] ?? null}
              icon="paw-outline"
              meta={[org.data.description, org.data.details.address]}
              status={
                org.data.details.subscriptionStatus === 'ACTIVE' &&
                org.data.details.subscriptionEndDate
                  ? t('home.subscriptionUntil', {
                      date: formatDate(org.data.details.subscriptionEndDate),
                    })
                  : null
              }
              stats={[
                { value: summary.data?.followersCount ?? 0, label: t('home.followersCount') },
                { value: summary.data?.productsCount ?? 0, label: t('home.productsLabel') },
                { value: summary.data?.rating ?? '—', label: t('home.ratingLabel') },
              ]}
            />

            <View style={{ marginTop: 12, rowGap: 12 }}>
              <VeterinaryOfficeStatusCard
                approvalStatus={org.data.status}
                decisionReason={org.data.decisionReason}
                subscriptionStatus={org.data.details.subscriptionStatus}
                subscriptionEndDate={org.data.details.subscriptionEndDate}
                hasPendingRenewal={renewals.hasPendingRenewal}
                onRequestRenewal={
                  isOwner
                    ? () => router.push(Routes.organizationSubscriptionRenewal(orgId))
                    : undefined
                }
              />
              {/* Only during the first (free-trial) period — hidden for good afterwards. */}
              {!org.data.details.freeTrialEnded ? (
                <SubscriptionTrialCard
                  subject="VETERINARY_OFFICE"
                  organizationId={orgId}
                  canSend={isOwner}
                />
              ) : null}
            </View>

            {isLocked ? (
              <View style={{ marginTop: 22 }}>
                <EmptyBox
                  icon="lock-closed-outline"
                  text={`${t('home.lockedTitle')} — ${t('home.lockedBody')}`}
                />
              </View>
            ) : (
              <>
                {canViewProducts ? (
                  <>
                    {/* V47 "المنتجات المعروضة" — only the link card on the home; search,
                        add and the product list live on the products page it opens. */}
                    <Pressable
                      testID="office-products-card"
                      accessibilityRole="button"
                      accessibilityLabel={t('home.productsTitle')}
                      onPress={() => router.push(Routes.vetOfficeDashboardProducts(orgId))}
                      style={({ pressed }) => ({ marginTop: 12, opacity: pressed ? 0.9 : 1 })}
                    >
                      <SectionHero
                        tone="green"
                        icon="storefront-outline"
                        title={t('home.productsTitle')}
                        subtitle={t('home.productsHeroSubtitle')}
                        chevron
                      />
                    </Pressable>
                  </>
                ) : null}

                {canOperate ? (
                  <>
                    {/* --- إدارة المكتب (V47) ------------------------------- */}
                    {fin.canViewAlerts ? <AlertsStrip organizationId={orgId} /> : null}
                    {/* Customer search by ID / name / phone or QR (same reading as the clinic search). */}
                    {orgCaps.canViewOfficeCustomers ? (
                      <OfficeCustomerSearch
                        organizationId={orgId}
                        canManage={orgCaps.canManageOfficeCustomers}
                      />
                    ) : null}
                    {orgCaps.canViewOfficeCustomers ||
                    orgCaps.canViewClientAccounts ||
                    orgCaps.canViewStoreOrders ||
                    orgCaps.canViewInventory ||
                    orgCaps.canViewSales ||
                    orgCaps.canCreateSale ||
                    fin.canViewPurchases ||
                    fin.canViewSuppliers ||
                    fin.canViewExpenses ||
                    fin.canViewReports ||
                    fin.canViewAlerts ||
                    canManageProducts ? (
                      <>
                        <DashSectionHead
                          title={t('home.groupOffice')}
                          hint={t('home.groupOfficeHint')}
                        />
                        {/* V47 order: بيع جديد · إضافة مادة · تسديد دين · الزبائن ·
                            الطلبات الواردة · الديون · المواد والمخزون · المبيعات · المشتريات ·
                            الموردون · المصاريف · التقارير · المرتجعات · التنبيهات */}
                        <DashGrid>
                          {orgCaps.canCreateSale ? (
                            <DashTile
                              testID="tile-new-sale"
                              tone="green"
                              icon="cart-outline"
                              label={tSales('tiles.newSale')}
                              onPress={() => router.push(Routes.orgNewSale(orgId) as never)}
                            />
                          ) : null}
                          {orgCaps.canManageInventory ? (
                            <DashTile
                              testID="tile-add-item"
                              tone="blue"
                              icon="add-circle-outline"
                              label={tSales('tiles.addItem')}
                              onPress={() => router.push(Routes.orgItemNew(orgId) as never)}
                            />
                          ) : null}
                          {orgCaps.canRecordClientPayments ? (
                            <DashTile
                              tone="orange"
                              icon="cash-outline"
                              label={tAcc('tiles.payDebt')}
                              onPress={() => router.push(Routes.orgDebtsPay(orgId) as never)}
                            />
                          ) : null}
                          {orgCaps.canViewOfficeCustomers ? (
                            <DashTile
                              tone="green"
                              icon="people-outline"
                              label={tAcc('tiles.customers')}
                              onPress={() => router.push(Routes.officeCustomers(orgId) as never)}
                            />
                          ) : null}
                          {orgCaps.canViewStoreOrders ? (
                            <DashTile
                              tone="blue"
                              icon="cart-outline"
                              label={tStore('dashboard.incomingOrders')}
                              badge={newOrders}
                              badgeLabel={tStore('incoming.newCount', { count: newOrders })}
                              onPress={() => router.push(Routes.vetOfficeDashboardOrders(orgId))}
                            />
                          ) : null}
                          {orgCaps.canViewClientAccounts ? (
                            <DashTile
                              tone="orange"
                              icon="wallet-outline"
                              label={tAcc('tiles.debts')}
                              onPress={() => router.push(Routes.orgDebts(orgId) as never)}
                            />
                          ) : null}
                          {orgCaps.canViewInventory ? (
                            <DashTile
                              testID="tile-items"
                              tone="teal"
                              icon="cube-outline"
                              label={tSales('tiles.items')}
                              onPress={() => router.push(Routes.orgItems(orgId) as never)}
                            />
                          ) : null}
                          {orgCaps.canViewSales ? (
                            <DashTile
                              testID="tile-sales"
                              tone="purple"
                              icon="receipt-outline"
                              label={tSales('tiles.sales')}
                              onPress={() => router.push(Routes.orgReceipts(orgId) as never)}
                            />
                          ) : null}
                          {fin.canViewPurchases ? (
                            <DashTile
                              testID="tile-purchases"
                              tone="indigo"
                              icon="cart-outline"
                              label={tFin('tiles.purchases')}
                              onPress={() => router.push(Routes.orgPurchases(orgId) as never)}
                            />
                          ) : null}
                          {fin.canViewSuppliers ? (
                            <DashTile
                              testID="tile-suppliers"
                              tone="gray"
                              icon="business-outline"
                              label={tFin('tiles.suppliers')}
                              onPress={() => router.push(Routes.orgSuppliers(orgId) as never)}
                            />
                          ) : null}
                          {fin.canViewExpenses ? (
                            <DashTile
                              testID="tile-expenses"
                              tone="orange"
                              icon="cash-outline"
                              label={tFin('tiles.expenses')}
                              onPress={() => router.push(Routes.orgExpenses(orgId) as never)}
                            />
                          ) : null}
                          {fin.canViewReports ? (
                            <DashTile
                              testID="tile-reports"
                              tone="teal"
                              icon="bar-chart-outline"
                              label={tFin('tiles.reports')}
                              onPress={() => router.push(Routes.orgReports(orgId) as never)}
                            />
                          ) : null}
                          {orgCaps.canViewSales ? (
                            <DashTile
                              testID="tile-returns"
                              tone="pink"
                              icon="return-down-back-outline"
                              label={tSales('tiles.returns')}
                              onPress={() => router.push(Routes.orgReturns(orgId) as never)}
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
                              onPress={() => router.push(Routes.orgAlerts(orgId) as never)}
                            />
                          ) : null}
                          {canManageProducts ? (
                            <DashTile
                              tone="purple"
                              icon="eye-off-outline"
                              label={t('home.hiddenProductsCta')}
                              onPress={() =>
                                router.push(Routes.vetOfficeDashboardHiddenProducts(orgId))
                              }
                            />
                          ) : null}
                        </DashGrid>
                      </>
                    ) : null}

                    {/* --- Slice C: السجلات / المواعيد / النشاط / الوصل ------ */}
                    <OrgToolsTiles organizationId={orgId} />

                    {/* --- التواصل وإدارة الحساب (V47) ---------------------- */}
                    <DashSectionHead title={t('home.groupContact')} />
                    <DashGrid>
                      <DashTile
                        tone="green"
                        icon="chatbubble-outline"
                        label={t('home.conversationsCta')}
                        badge={unreadMessages}
                        badgeLabel={t('home.unreadMessages', { count: unreadMessages })}
                        onPress={() => router.push(Routes.vetOfficeDashboardConversations(orgId))}
                      />
                      {/* One Employees page for staff, veterinarians and supervisors. */}
                      {orgCaps.canViewMembers ? (
                        <DashTile
                          tone="indigo"
                          icon="people-outline"
                          label={t('home.employeesCta')}
                          onPress={() => router.push(Routes.organizationEmployees(orgId))}
                        />
                      ) : null}
                      {orgCaps.canSendBroadcast ? (
                        <>
                          <DashTile
                            tone="pink"
                            icon="heart-outline"
                            label={t('home.followersCta')}
                            onPress={() => router.push(Routes.organizationFollowers(orgId))}
                          />
                          <DashTile
                            tone="blue"
                            icon="paper-plane-outline"
                            label={t('home.sendMessageCta')}
                            onPress={() => router.push(Routes.vetOfficeDashboardBroadcast(orgId))}
                          />
                        </>
                      ) : null}
                      {orgCaps.canAssignSupervisors ? (
                        <DashTile
                          tone="purple"
                          icon="shield-checkmark-outline"
                          label={tStore('dashboard.storeSupervisors')}
                          onPress={() => router.push(Routes.orgStoreSupervisors(orgId))}
                        />
                      ) : null}
                      {orgCaps.canEditOrganization ? (
                        <DashTile
                          tone="gray"
                          icon="options-outline"
                          label={t('home.settingsCta')}
                          onPress={() => router.push(Routes.organizationEdit(orgId))}
                        />
                      ) : null}
                    </DashGrid>
                  </>
                ) : null}
              </>
            )}
            <View style={{ height: theme.spacing.huge }} />
          </View>
        )}
      </ScrollScreen>
    </VeterinaryOfficeDashboardShell>
  );
}
