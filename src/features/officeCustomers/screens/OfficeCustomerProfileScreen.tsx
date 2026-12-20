import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Button } from '@/components/actions';
import { Avatar, Card } from '@/components/content';
import {
  Alert,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  Loading,
  useToast,
} from '@/components/feedback';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Heading, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useAccountCaps } from '@/features/clientAccounts';
import {
  ClientStatusPill,
  ContactSheet,
  ProfileIdBadge,
  SectionTile,
} from '@/features/clinicClients/components';
import { clinicClientErrorMessage } from '@/features/clinicClients/errors';
import type { ClinicClientSectionKey } from '@/features/clinicClients/types';
import { orgCapabilities } from '@/features/organizations';
import { isOpenForSale } from '@/features/sales/clientSale';
import { SellButton } from '@/features/sales/components/SellButton';
import { useCapabilities } from '@/hooks';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import { CustomerFormSheet, LinkCustomerSheet } from '../components';
import { useOfficeCustomer, useOfficeCustomerMutations } from '../hooks';
import { officeTiles } from '../sections';

/**
 * Route `/office-customers/[organizationId]/[clientId]` — V47 "ملف المستخدم":
 * photo, link state ("ربط بالتطبيق" / pending / linked account), name, user
 * type, archive / restore, and the section tiles (contact, debts, payment,
 * statement).
 */
export default function OfficeCustomerProfileScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const { t: tc } = useTranslation('common');
  const { t: tcc } = useTranslation('clinicClients');
  const toast = useToast();
  const { organizationId, clientId } = useLocalSearchParams<{
    organizationId: string;
    clientId: string;
  }>();
  const orgId = organizationId ?? '';
  const { isAdmin } = useCapabilities();
  const acc = useAccountCaps(orgId);
  const caps = orgCapabilities(acc.org.data?.myRole, isAdmin, acc.org.data?.myPermissions);
  const q = useOfficeCustomer(orgId, caps.canViewOfficeCustomers ? clientId : undefined);
  const m = useOfficeCustomerMutations(orgId);
  const [editing, setEditing] = useState(false);
  const [linking, setLinking] = useState(false);
  const [contact, setContact] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const c = q.data;
  if (
    (acc.ready && !caps.canViewOfficeCustomers) ||
    (q.error instanceof ApiError && q.error.status === 404)
  ) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('customers.profile.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  if (!c) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('customers.profile.title')} showBack />
        {q.isLoading || !acc.ready ? (
          <Loading fill />
        ) : (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        )}
      </SafeAreaScreen>
    );
  }

  const canManage = caps.canManageOfficeCustomers;
  const archived = Boolean(c.archivedAt);
  const tiles = officeTiles(c.sections, {
    canViewAccounts: acc.canView,
    canPay: acc.canPay,
    canViewSales: caps.canViewSales,
  });
  const ok = (message: string) => () => toast.show({ tone: 'success', message });
  const fail = (e: unknown) => toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) });
  const open = (key: ClinicClientSectionKey) => {
    if (key === 'debt') router.push(Routes.orgClientAccount(orgId, c.id) as never);
    else if (key === 'finpay') router.push(Routes.orgClientAccount(orgId, c.id, 'pay') as never);
    else if (key === 'finstatement') router.push(Routes.orgClientStatement(orgId, c.id) as never);
    else if (key === 'finitems') router.push(Routes.orgClientItems(orgId, c.id) as never);
    else if (key === 'finreceipts') router.push(Routes.orgReceipts(orgId, c.id) as never);
    else if (key === 'appoint')
      router.push(Routes.orgCustomerEntries(orgId, c.id, 'DATE') as never);
    else if (key === 'notes') router.push(Routes.orgCustomerEntries(orgId, c.id, 'NOTE') as never);
    else setContact(true);
  };

  const canSell = caps.canCreateSale && isOpenForSale(c);
  return (
    <SafeAreaScreen>
      <AppHeader title={t('customers.profile.title')} showBack />
      <ScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: theme.spacing.lg,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={q.isRefetching}
            onRefresh={() => void q.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      >
        <Card variant="outlined" padding="lg">
          <View style={{ alignItems: 'center', rowGap: theme.spacing.sm }}>
            <Avatar uri={c.photoUrl} name={c.displayName} size="avatarLg" />
            <ClientStatusPill client={c} />
            <Heading level={2}>{c.displayName}</Heading>
            {c.customerType ? <Caption>{t(`customers.types.${c.customerType}`)}</Caption> : null}
            {c.phone ? <Caption>{`‎${c.phone}`}</Caption> : null}
            {c.address ? <Caption>{c.address}</Caption> : null}
            {c.linkedUser && c.linkStatus === 'LINKED' ? (
              <Caption>{t('customers.profile.linkedAs', { name: c.linkedUser.name })}</Caption>
            ) : null}
            {c.linkStatus === 'LINKED' && c.linkedUser?.publicCode ? (
              <ProfileIdBadge code={c.linkedUser.publicCode} />
            ) : null}
          </View>
        </Card>

        {c.linkStatus === 'PENDING' ? (
          <Alert tone="info" message={t('customers.profile.pending')} />
        ) : null}

        {archived ? <Alert tone="warning" message={t('customers.profile.archivedNotice')} /> : null}

        <View style={{ rowGap: theme.spacing.sm }}>
          <Text variant="bodyStrong">{t('customers.profile.sections')}</Text>
          {tiles.length === 0 && !canSell ? (
            <Caption>{t('customers.profile.noSections')}</Caption>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
              {/* "بيع" — straight to a new receipt for this customer. */}
              {canSell ? (
                <SellButton
                  organizationId={orgId}
                  clientId={c.id}
                  clientName={c.displayName}
                  testID="profile-sell"
                />
              ) : null}
              {tiles.map((s) => (
                <SectionTile key={s.key} sectionKey={s.key} onPress={() => open(s.key)} />
              ))}
            </View>
          )}
        </View>
        {/* Like the breeder profile: the file's actions sit BELOW its sections. */}
        {canManage ? (
          <View style={{ rowGap: theme.spacing.sm }} testID="customer-actions">
            {!archived ? (
              <Button
                variant="outline"
                leftIcon="create-outline"
                label={t('customers.profile.edit')}
                onPress={() => setEditing(true)}
                testID="customer-edit"
              />
            ) : null}
            {!archived ? (
              <Button
                variant="outline"
                leftIcon="options-outline"
                label={tcc('profile.customize')}
                onPress={() => router.push(Routes.officeCustomerSettings(orgId, c.id) as never)}
                testID="customer-customize"
              />
            ) : null}
            {!archived && (c.linkStatus === 'UNLINKED' || c.linkStatus === 'DECLINED') ? (
              <Button
                variant="outline"
                leftIcon="link-outline"
                label={t('customers.profile.link')}
                onPress={() => setLinking(true)}
                testID="customer-link"
              />
            ) : null}
            {c.linkStatus === 'PENDING' ? (
              <Button
                variant="outline"
                leftIcon="close-circle-outline"
                label={t('customers.profile.cancelLink')}
                loading={m.cancelLink.isPending}
                onPress={() =>
                  m.cancelLink.mutate(c.id, {
                    onSuccess: ok(t('customers.profile.linkCancelled')),
                    onError: fail,
                  })
                }
              />
            ) : null}
            {archived ? (
              <Button
                leftIcon="arrow-undo-outline"
                label={t('customers.profile.restore')}
                loading={m.restore.isPending}
                onPress={() =>
                  m.restore.mutate(c.id, {
                    onSuccess: ok(t('customers.profile.restored')),
                    onError: fail,
                  })
                }
                testID="customer-restore"
              />
            ) : (
              <Button
                variant="danger"
                leftIcon="archive-outline"
                label={t('customers.profile.archive')}
                onPress={() => setConfirmArchive(true)}
                testID="customer-archive"
              />
            )}
          </View>
        ) : null}
      </ScrollView>

      <CustomerFormSheet
        visible={editing}
        onClose={() => setEditing(false)}
        organizationId={orgId}
        customer={c}
      />
      <LinkCustomerSheet
        visible={linking}
        onClose={() => setLinking(false)}
        organizationId={orgId}
        clientId={c.id}
        customerName={c.displayName}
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
        title={t('customers.profile.archiveTitle')}
        message={t('customers.profile.archiveBody')}
        confirmLabel={t('customers.profile.archive')}
        cancelLabel={tc('actions.cancel')}
        destructive
        loading={m.archive.isPending}
        onCancel={() => setConfirmArchive(false)}
        onConfirm={() =>
          m.archive.mutate(c.id, {
            onSuccess: () => {
              setConfirmArchive(false);
              ok(t('customers.profile.archived'))();
            },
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
