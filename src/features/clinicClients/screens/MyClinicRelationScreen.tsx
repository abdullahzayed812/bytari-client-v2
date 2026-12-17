import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Button } from '@/components/actions';
import { Card } from '@/components/content';
import { DashGrid } from '@/components/designKit';
import {
  Alert,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  Loading,
  useToast,
} from '@/components/feedback';
import { Switch } from '@/components/forms';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useMyAccount } from '@/features/clientAccounts/hooks';
import { isRTL } from '@/lib/rtl';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import { ContactSheet, SectionTile } from '../components';
import { viewerTiles } from '../constants';
import { clinicClientErrorMessage } from '../errors';
import { useMyClinicRelation, useMyClinicRelationMutations, useViewerCounters } from '../hooks';
import { isRecordSection } from '../recordAccess';
import type { ClinicClientSectionKey } from '../types';

import { ClinicRow } from './MyClinicsScreen';

/**
 * Route `/my-clinics/[relationId]` — one clinic as the breeder / field owner
 * sees it: only the sections the clinic shares (never a locked one — the
 * server filters), contact, and "مغادرة العيادة" (physical top-left, confirmed).
 */
export default function MyClinicRelationScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const { t: tc } = useTranslation('common');
  const toast = useToast();
  const { relationId } = useLocalSearchParams<{ relationId: string }>();
  const query = useMyClinicRelation(relationId);
  const { leave, setFieldManage } = useMyClinicRelationMutations();
  const [contact, setContact] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const current = query.data?.linkStatus === 'LINKED' && !query.data.previous;
  // Unread shared records + items due within 7 days, per section (design counters).
  const counters = useViewerCounters(relationId ?? '', current);
  // The debt section's unread postings (only fetched when the clinic shares it).
  const debtShared = current && Boolean(query.data?.sections.some((s) => s.key === 'debt'));
  const account = useMyAccount(relationId, debtShared);
  const badgeFor = (key: ClinicClientSectionKey): number | undefined => {
    if (key === 'debt') return account.data?.unread ? account.data.unread : undefined;
    const c = counters.data?.find((x) => x.section === key);
    const n = c ? c.unread + c.due : 0;
    return n > 0 ? n : undefined;
  };
  const { t: ta } = useTranslation('clientAccounts');
  const isOffice = query.data?.kind === 'CUSTOMER';

  const r = query.data;
  if (query.error instanceof ApiError && query.error.status === 404) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('viewer.breederTitle')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('viewer.empty')} />
      </SafeAreaScreen>
    );
  }
  if (!r) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('viewer.breederTitle')} showBack />
        {query.isLoading ? (
          <Loading fill />
        ) : (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        )}
      </SafeAreaScreen>
    );
  }

  const isLinked = r.linkStatus === 'LINKED';
  const tiles = isLinked ? viewerTiles(r.sections) : [];
  const open = (key: ClinicClientSectionKey) => {
    switch (key) {
      case 'contact':
        setContact(true);
        return;
      case 'owner_info':
        router.push(Routes.organizationDiscoverDetail(r.clinic.id));
        return;
      case 'owner_catalog':
        router.push(Routes.veterinaryOfficeProducts(r.clinic.id) as never);
        return;
      case 'owner_orders':
        router.push(Routes.orgStoreOrders);
        return;
      case 'debt':
        router.push(Routes.myAccount(r.relationId) as never);
        return;
      case 'owner_payments':
        router.push(Routes.myAccountPayments(r.relationId) as never);
        return;
      case 'finstatement':
        router.push(Routes.myAccountStatement(r.relationId) as never);
        return;
      case 'finreceipts':
        router.push(Routes.myReceipts(r.relationId) as never);
        return;
      default:
        if (isRecordSection(key)) router.push(Routes.myClinicRecords(r.relationId, key) as never);
    }
  };

  return (
    <SafeAreaScreen>
      <AppHeader title={r.clinic.name} showBack />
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
        {isLinked ? (
          // Design: the red leave button sits on the PHYSICAL top-left.
          <View style={{ alignSelf: isRTL() ? 'flex-end' : 'flex-start' }}>
            <Button
              size="sm"
              variant="danger"
              leftIcon="exit-outline"
              label={isOffice ? ta('offices.leave') : t('viewer.leave')}
              onPress={() => setConfirmLeave(true)}
            />
          </View>
        ) : null}

        <Card variant="outlined" padding="md">
          <ClinicRow relation={r} previous={!isLinked} />
          {r.farm ? <Caption style={{ marginTop: theme.spacing.sm }}>{r.farm.name}</Caption> : null}
        </Card>

        {!isLinked ? <Alert tone="info" message={t('viewer.previousHint')} /> : null}

        {/* FIELD owner only: let this clinic's vets join and manage the field. */}
        {isLinked && r.kind === 'FIELD' ? (
          <Card variant="outlined" padding="md">
            <View style={{ rowGap: theme.spacing.xs }} testID="field-manage-switch">
              <Switch
                label={t('viewer.manageAllow')}
                value={r.fieldManageAllowed === true}
                disabled={setFieldManage.isPending}
                onValueChange={(allowed) =>
                  setFieldManage.mutate(
                    { relationId: r.relationId, allowed },
                    {
                      onSuccess: () =>
                        toast.show({
                          tone: 'success',
                          message: allowed ? t('viewer.manageAllowed') : t('viewer.manageRevoked'),
                        }),
                      onError: (e) =>
                        toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) }),
                    },
                  )
                }
              />
              <Caption>{t('viewer.manageAllowHint')}</Caption>
            </View>
          </Card>
        ) : null}

        {isLinked ? (
          tiles.length === 0 ? (
            <Caption>{t('viewer.noSections')}</Caption>
          ) : (
            <View style={{ rowGap: theme.spacing.sm }}>
              <Text variant="bodyStrong">{t('profile.allSections')}</Text>
              <DashGrid
                minColumns={4}
                maxColumns={8}
                minCell={120}
                gap={theme.spacing.sm}
                fitLabels={{ labels: tiles.map((s) => t(`sections.${s.key}`)), compact: true }}
              >
                {tiles.map((s) => (
                  <SectionTile
                    key={s.key}
                    sectionKey={s.key}
                    badge={badgeFor(s.key)}
                    onPress={() => open(s.key)}
                  />
                ))}
              </DashGrid>
            </View>
          )
        ) : null}
      </ScrollView>

      <ContactSheet
        visible={contact}
        onClose={() => setContact(false)}
        organizationId={r.clinic.id}
        phone={r.clinic.phone}
        chatAvailable={isLinked}
      />
      <ConfirmationDialog
        visible={confirmLeave}
        title={isOffice ? ta('offices.leaveTitle') : t('viewer.leaveTitle')}
        message={isOffice ? ta('offices.leaveBody') : t('viewer.leaveBody')}
        confirmLabel={isOffice ? ta('offices.leave') : t('viewer.leave')}
        cancelLabel={tc('actions.cancel')}
        destructive
        loading={leave.isPending}
        onCancel={() => setConfirmLeave(false)}
        onConfirm={() =>
          leave.mutate(r.relationId, {
            onSuccess: () => {
              setConfirmLeave(false);
              toast.show({ tone: 'success', message: t('viewer.left') });
            },
            onError: (e) => {
              setConfirmLeave(false);
              toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) });
            },
          })
        }
      />
    </SafeAreaScreen>
  );
}
