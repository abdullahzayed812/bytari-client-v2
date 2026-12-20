import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Button } from '@/components/actions';
import { Avatar, Card, Icon } from '@/components/content';
import { DashGrid } from '@/components/designKit';
import {
  Alert,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  Loading,
  useToast,
} from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Heading, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useClinicDashboard } from '@/features/clinicDashboard/hooks';
import { isOpenForSale } from '@/features/sales/clientSale';
import { SellButton } from '@/features/sales/components/SellButton';
import { useSalesCaps } from '@/features/sales/useSalesCaps';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import {
  AddClientSheet,
  BreederFormSheet,
  ClientStatusPill,
  ContactSheet,
  ProfileIdBadge,
  SectionTile,
} from '../components';
import { ACCOUNT_SECTIONS, SALES_SECTIONS, clinicTiles } from '../constants';
import { clinicClientErrorMessage } from '../errors';
import { farmDetailRoute } from '../fieldQr';
import { useClinicClient, useClinicClientMutations } from '../hooks';
import { isRecordSection, recordAccess } from '../recordAccess';
import type { ClinicClientSectionKey, ClinicClient } from '../types';

/**
 * Route `/clinic-dashboard/[organizationId]/clients/[clientId]` — the full
 * breeder / field profile ("جميع الأقسام") with link, archive and
 * customization actions (each re-authorized by the backend).
 */
export default function ClinicClientProfileScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const { t: tc } = useTranslation('common');
  const toast = useToast();
  const { organizationId, clientId } = useLocalSearchParams<{
    organizationId: string;
    clientId: string;
  }>();
  const orgId = organizationId ?? '';
  const query = useClinicClient(orgId, clientId);
  const perms = useClinicDashboard(orgId).data?.permissions;
  const sales = useSalesCaps(orgId);
  const canManage = Boolean(perms?.canManageClients);
  const m = useClinicClientMutations(orgId);

  const [editing, setEditing] = useState(false);
  const [linking, setLinking] = useState(false);
  const [contact, setContact] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const fail = (e: unknown) => toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) });
  const ok = (message: string) => () => toast.show({ tone: 'success', message });

  if (query.error instanceof ApiError && [400, 403, 404].includes(query.error.status)) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('profile.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('kinds.BREEDER.empty')} />
      </SafeAreaScreen>
    );
  }
  const c = query.data;
  if (!c) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('profile.title')} showBack />
        {query.isLoading ? (
          <Loading fill />
        ) : (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        )}
      </SafeAreaScreen>
    );
  }

  const archived = Boolean(c.archivedAt);
  // Account tiles need `client.account.read`; "تسجيل تسديد" needs `.payment`.
  const canOpenAccount = (key: ClinicClientSectionKey) =>
    key === 'finpay' ? Boolean(perms?.canRecordPayments) : Boolean(perms?.canViewAccounts);
  const tiles = clinicTiles(c.sections, (key) =>
    SALES_SECTIONS.has(key)
      ? sales.canViewSales
      : ACCOUNT_SECTIONS.has(key)
        ? canOpenAccount(key)
        : !isRecordSection(key) || recordAccess(perms, key).read,
  );
  const openTile = (key: ClinicClientSectionKey) => {
    if (key === 'debt') router.push(Routes.orgClientAccount(orgId, c.id) as never);
    else if (key === 'finpay') router.push(Routes.orgClientAccount(orgId, c.id, 'pay') as never);
    else if (key === 'finstatement') router.push(Routes.orgClientStatement(orgId, c.id) as never);
    else if (key === 'finitems') router.push(Routes.orgClientItems(orgId, c.id) as never);
    else if (key === 'finreceipts') router.push(Routes.orgReceipts(orgId, c.id) as never);
    else if (isRecordSection(key))
      router.push(Routes.clinicClientRecords(orgId, c.id, key) as never);
    else setContact(true);
  };
  const canResend = !archived || c.archiveReason !== 'CLINIC';
  // "إدارة الحقل" — a current, linked field; the server decides (owner's switch,
  // approved veterinarian) and joins the vet to the farm as VETERINARIAN.
  const canOfferManage = c.kind === 'FIELD' && c.linkStatus === 'LINKED' && !archived && !!c.farm;
  const manageField = () =>
    m.manageField.mutate(c.id, {
      onSuccess: (r) => {
        if (!r.alreadyMember)
          toast.show({ tone: 'success', message: t('profile.manageFieldJoined') });
        router.push(farmDetailRoute(r.farmOrganizationId, r.species ?? c.farm?.species) as never);
      },
      onError: fail,
    });
  const resend = () => {
    if (c.kind === 'FIELD' && c.farm) {
      m.requestFieldLink.mutate(
        { farmCode: c.farm.publicCode },
        { onSuccess: ok(t('add.fieldRequestSent')), onError: fail },
      );
    } else if (c.linkedUser) {
      m.requestBreederLink.mutate(
        { userId: c.linkedUser.id, clientId: c.id },
        { onSuccess: ok(t('add.requestSent')), onError: fail },
      );
    }
  };

  return (
    <SafeAreaScreen>
      <AppHeader
        title={c.kind === 'FIELD' ? t('profile.titleField') : t('profile.title')}
        showBack
      />
      <ScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: theme.spacing.lg,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      >
        <ProfileHeader client={c} />

        {/* "بيع" — straight to a new receipt for this breeder / field. */}
        {sales.canSell && isOpenForSale(c) ? (
          <SellButton
            organizationId={orgId}
            clientId={c.id}
            clientName={c.displayName}
            testID="profile-sell"
            style={{ alignSelf: 'stretch' }}
          />
        ) : null}

        {c.linkStatus === 'PENDING' ? (
          <Alert tone="info" message={t('profile.pendingNotice')} />
        ) : null}
        {c.linkStatus === 'LEFT' ? (
          <Alert tone="warning" message={t('profile.restoreLeftHint')} />
        ) : null}

        <View style={{ rowGap: theme.spacing.sm }}>
          <Row justify="space-between">
            <Text variant="bodyStrong">{t('profile.allSections')}</Text>
            <Caption>{t('profile.sectionsCount', { count: tiles.length })}</Caption>
          </Row>
          <DashGrid
            minColumns={4}
            maxColumns={8}
            minCell={120}
            gap={theme.spacing.sm}
            fitLabels={{ labels: tiles.map((s) => t(`sections.${s.key}`)), compact: true }}
          >
            {tiles.map((s) => (
              <SectionTile key={s.key} sectionKey={s.key} onPress={() => openTile(s.key)} />
            ))}
          </DashGrid>
        </View>

        {canManage ? (
          <View style={{ rowGap: theme.spacing.sm }}>
            {canOfferManage ? (
              <View style={{ rowGap: theme.spacing.xs }} testID="manage-field">
                <Button
                  variant="outline"
                  leftIcon={c.fieldManageAllowed ? 'settings-outline' : 'lock-closed-outline'}
                  label={t('profile.manageField')}
                  loading={m.manageField.isPending}
                  onPress={manageField}
                  testID="manage-field-button"
                />
                {!c.fieldManageAllowed ? (
                  <Caption style={{ textAlign: 'center' }}>
                    {t('profile.manageFieldNotAllowed')}
                  </Caption>
                ) : null}
              </View>
            ) : null}
            {!archived ? (
              <>
                <Button
                  variant="outline"
                  leftIcon="create-outline"
                  label={c.kind === 'FIELD' ? t('form.editFieldTitle') : t('profile.edit')}
                  onPress={() => setEditing(true)}
                />
                <Button
                  variant="outline"
                  leftIcon="options-outline"
                  label={t('profile.customize')}
                  onPress={() =>
                    router.push(
                      Routes.clinicClientSettings(
                        orgId,
                        c.kind as 'BREEDER' | 'FIELD',
                        c.id,
                      ) as never,
                    )
                  }
                />
              </>
            ) : null}
            {c.linkStatus === 'PENDING' ? (
              <Button
                variant="outline"
                leftIcon="close-circle-outline"
                label={t('profile.cancelLink')}
                loading={m.cancelLink.isPending}
                onPress={() =>
                  m.cancelLink.mutate(c.id, {
                    onSuccess: (next) => {
                      if (!next) router.back();
                    },
                    onError: fail,
                  })
                }
              />
            ) : null}
            {c.kind === 'BREEDER' && c.linkStatus === 'UNLINKED' && !archived ? (
              <Button
                variant="outline"
                leftIcon="link-outline"
                label={t('profile.linkAccount')}
                onPress={() => setLinking(true)}
              />
            ) : null}
            {(c.linkStatus === 'LEFT' || c.linkStatus === 'DECLINED') && canResend ? (
              <Button
                variant="outline"
                leftIcon="refresh-outline"
                label={t('profile.resendField')}
                loading={m.requestBreederLink.isPending || m.requestFieldLink.isPending}
                onPress={resend}
              />
            ) : null}
            {!archived ? (
              <Button
                variant="danger"
                leftIcon="archive-outline"
                label={t('profile.archive')}
                onPress={() => setConfirmArchive(true)}
              />
            ) : c.archiveReason === 'CLINIC' ? (
              <Button
                leftIcon="arrow-undo-outline"
                label={t('profile.restore')}
                loading={m.restore.isPending}
                onPress={() => m.restore.mutate(c.id, { onError: fail })}
              />
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <BreederFormSheet
        visible={editing}
        onClose={() => setEditing(false)}
        organizationId={orgId}
        client={c}
      />
      <AddClientSheet
        visible={linking}
        onClose={() => setLinking(false)}
        organizationId={orgId}
        kind="BREEDER"
        linkClientId={c.id}
      />
      <ContactSheet
        visible={contact}
        onClose={() => setContact(false)}
        organizationId={orgId}
        phone={c.phone}
        targetUserId={c.contactUserId}
        chatAvailable={Boolean(c.contactUserId)}
      />
      <ConfirmationDialog
        visible={confirmArchive}
        title={t('profile.archiveConfirmTitle')}
        message={t('profile.archiveConfirmBody')}
        confirmLabel={t('profile.archive')}
        cancelLabel={tc('actions.cancel')}
        destructive
        loading={m.archive.isPending}
        onCancel={() => setConfirmArchive(false)}
        onConfirm={() =>
          m.archive.mutate(c.id, {
            onSuccess: () => setConfirmArchive(false),
            onError: (e) => {
              setConfirmArchive(false);
              fail(e);
            },
          })
        }
      />
    </SafeAreaScreen>
  );
}

function ProfileHeader({ client: c }: { client: ClinicClient }) {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  return (
    <Card variant="flat" padding="lg" style={{ backgroundColor: theme.colors.primarySoft }}>
      <Row gap="md" align="flex-start">
        <Avatar uri={c.photoUrl} name={c.displayName} size="avatarLg" />
        <View style={{ flex: 1, rowGap: 2 }}>
          <Heading level={3}>{c.displayName}</Heading>
          {c.animalTypes ? <Caption>{c.animalTypes}</Caption> : null}
          {c.farm ? <Caption>{t('farmId', { code: c.farm.publicCode })}</Caption> : null}
          {c.address ? (
            <Row gap="xs">
              <Icon name="location-outline" size="iconXs" color="textMuted" />
              <Caption>{c.address}</Caption>
            </Row>
          ) : null}
          {c.phone ? (
            <Row gap="xs">
              <Icon name="call-outline" size="iconXs" color="textMuted" />
              <Caption>{`\u200E${c.phone}`}</Caption>
            </Row>
          ) : null}
          {c.linkedUser && c.linkStatus === 'LINKED' ? (
            <Caption>{t('profile.linkedTo', { name: c.linkedUser.name })}</Caption>
          ) : null}
          {c.linkStatus === 'LINKED' && c.linkedUser?.publicCode ? (
            <View style={{ alignSelf: 'flex-start' }}>
              <ProfileIdBadge code={c.linkedUser.publicCode} />
            </View>
          ) : null}
          {c.clinicNote ? (
            <View style={{ marginTop: theme.spacing.xs }}>
              <Caption weight="medium">{t('profile.clinicNote')}</Caption>
              <Caption>{c.clinicNote}</Caption>
            </View>
          ) : null}
          <View style={{ alignSelf: 'flex-start', marginTop: theme.spacing.xs }}>
            <ClientStatusPill client={c} />
          </View>
        </View>
      </Row>
    </Card>
  );
}
