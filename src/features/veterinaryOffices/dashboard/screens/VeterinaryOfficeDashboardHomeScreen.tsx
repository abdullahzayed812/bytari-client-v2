import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, View } from 'react-native';

import {
  DashGrid,
  DashSectionHead,
  DashTile,
  DesignButton,
  EmptyBox,
  OrgProfileCard,
  SectionHero,
} from '@/components/designKit';
import { ErrorState, Loading, useToast } from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { ScrollScreen, Section } from '@/components/layout';
import { Routes } from '@/constants/routes';
import { useConversationUnreadSummary } from '@/features/chat';
import {
  orgCapabilities,
  useOrganization,
  useOrganizationSubscriptionRenewals,
} from '@/features/organizations';
import { useIncomingOrgStoreOrdersSummary } from '@/features/organizationStore/hooks';
import { SubscriptionTrialCard } from '@/features/subscriptions';
import { useCapabilities } from '@/hooks';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import type { VeterinaryOfficeProduct } from '../../types';
import { veterinaryOfficeErrorMessage } from '../../validation/schemas';
import {
  VeterinaryOfficeDashboardShell,
  VeterinaryOfficeProductManageCard,
  VeterinaryOfficeStatusCard,
} from '../components';
import {
  useDeleteVeterinaryOfficeProduct,
  useUpdateVeterinaryOfficeProduct,
  useVeterinaryOfficeProducts,
  useVeterinaryOfficeDashboard,
} from '../hooks';

const PRODUCT_PREVIEW_COUNT = 6;
const PRODUCT_CARD_WIDTH = 160;

/** Route `/vet-office-dashboard/[organizationId]` — the Dashboard home. */
export default function VeterinaryOfficeDashboardHomeScreen() {
  const theme = useTheme();
  const { t } = useTranslation('veterinaryOfficeDashboard');
  const { t: tOffice } = useTranslation('veterinaryOffices');
  const { t: tStore } = useTranslation('organizationStore');
  const { t: tAcc } = useTranslation('clientAccounts');
  const toast = useToast();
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
  const canViewProducts = orgCaps.canViewStoreProducts;
  const canManageProducts = orgCaps.canManageStoreProducts;
  const renewals = useOrganizationSubscriptionRenewals(orgId, { enabled: isApproved });
  const summary = useVeterinaryOfficeDashboard(orgId, {
    enabled: Boolean(org.data) && !isLocked && canViewProducts,
  });
  const products = useVeterinaryOfficeProducts(orgId, {
    status: 'ACTIVE',
    hidden: false,
    pageSize: PRODUCT_PREVIEW_COUNT,
    enabled: Boolean(org.data) && !isLocked && canViewProducts,
  });
  const unread = useConversationUnreadSummary(orgId, { enabled: Boolean(orgId) && canOperate });
  // Veterinary Office Store — incoming orders (`store.order.read`).
  const orderSummary = useIncomingOrgStoreOrdersSummary(orgId, {
    enabled: Boolean(org.data) && !isLocked && orgCaps.canViewStoreOrders,
  });
  const newOrders = orderSummary.data?.newCount ?? 0;
  const unreadMessages = unread.data?.unreadMessages ?? 0;
  const update = useUpdateVeterinaryOfficeProduct(orgId);
  const del = useDeleteVeterinaryOfficeProduct(orgId);

  const preview = products.products.slice(0, PRODUCT_PREVIEW_COUNT);

  const onToggleHidden = (product: VeterinaryOfficeProduct) => {
    update.mutate(
      { productId: product.id, body: { isHidden: !product.isHidden } },
      {
        onError: (error) =>
          toast.show({ tone: 'danger', message: veterinaryOfficeErrorMessage(error, tOffice) }),
      },
    );
  };
  const onDelete = (product: VeterinaryOfficeProduct) => {
    del.mutate(
      { productId: product.id },
      {
        onError: (error) =>
          toast.show({ tone: 'danger', message: veterinaryOfficeErrorMessage(error, tOffice) }),
      },
    );
  };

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
                    {/* V47 "المنتجات المعروضة" — the products entry card. */}
                    <Pressable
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
                      />
                    </Pressable>
                    <View style={{ flexDirection: 'row', columnGap: 8, marginTop: 12 }}>
                      <Pressable
                        style={{ flex: 1 }}
                        onPress={() => router.push(Routes.vetOfficeDashboardProducts(orgId))}
                      >
                        <View pointerEvents="none">
                          <SearchInput
                            value=""
                            onChangeText={() => undefined}
                            editable={false}
                            placeholder={t('home.searchPlaceholder')}
                            accessibilityLabel={t('home.searchPlaceholder')}
                            fieldStyle={{
                              borderRadius: 15,
                              minHeight: 46,
                              borderColor: '#e4ebe7',
                              backgroundColor: '#fff',
                            }}
                          />
                        </View>
                      </Pressable>
                      {canOperate && canManageProducts ? (
                        <DesignButton
                          tone="green"
                          icon="add"
                          label={t('home.addProductCta')}
                          onPress={() => router.push(Routes.organizationOfficeProductCreate(orgId))}
                          style={{ flex: 0, minHeight: 46, minWidth: 124 }}
                        />
                      ) : null}
                    </View>
                    <DashSectionHead
                      title={t('home.productsTitle')}
                      action={preview.length > 0 ? t('home.viewAll') : undefined}
                      onAction={() => router.push(Routes.vetOfficeDashboardProducts(orgId))}
                    />
                    {products.isLoading ? (
                      <Loading />
                    ) : preview.length === 0 ? (
                      <EmptyBox icon="cube-outline" text={t('home.emptyProducts')} />
                    ) : (
                      <FlatList
                        data={preview}
                        keyExtractor={(p) => p.id}
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        ItemSeparatorComponent={() => <View style={{ width: theme.spacing.md }} />}
                        renderItem={({ item: p }) => (
                          <VeterinaryOfficeProductManageCard
                            product={p}
                            width={PRODUCT_CARD_WIDTH}
                            onPress={() =>
                              router.push(Routes.organizationOfficeProduct(orgId, p.id))
                            }
                            onEdit={() =>
                              router.push(Routes.organizationOfficeProductEdit(orgId, p.id))
                            }
                            onDelete={() => onDelete(p)}
                            onToggleHidden={() => onToggleHidden(p)}
                            readOnly={!canOperate || !canManageProducts}
                          />
                        )}
                      />
                    )}
                  </>
                ) : null}

                {canOperate ? (
                  <>
                    {/* --- إدارة المكتب (V47) ------------------------------- */}
                    {orgCaps.canViewOfficeCustomers ||
                    orgCaps.canViewClientAccounts ||
                    orgCaps.canViewStoreOrders ||
                    canManageProducts ? (
                      <>
                        <DashSectionHead
                          title={t('home.groupOffice')}
                          hint={t('home.groupOfficeHint')}
                        />
                        <DashGrid>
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
                          {orgCaps.canRecordClientPayments ? (
                            <DashTile
                              tone="orange"
                              icon="cash-outline"
                              label={tAcc('tiles.payDebt')}
                              onPress={() => router.push(Routes.orgDebtsPay(orgId) as never)}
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
