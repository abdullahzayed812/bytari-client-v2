import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { Card, Icon } from '@/components/content';
import { DashGrid, LinkRow } from '@/components/designKit';
import { Alert, EmptyState, ErrorState, Loading, useToast } from '@/components/feedback';
import { Switch } from '@/components/forms';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useMyAccount } from '@/features/clientAccounts/hooks';
import { physicalRow } from '@/lib/rtl';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import { ContactSheet, LeaveRelationDialog, SectionTile } from '../components';
import { openViewerSection } from '../components/OrgRelationCard';
import { sectionLabelKey, viewerTiles } from '../constants';
import { clinicClientErrorMessage } from '../errors';
import { useMyClinicRelation, useMyClinicRelationMutations, useViewerCounters } from '../hooks';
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
  const toast = useToast();
  const { relationId } = useLocalSearchParams<{ relationId: string }>();
  const query = useMyClinicRelation(relationId);
  const { setFieldManage } = useMyClinicRelationMutations();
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
  const isOfficeSeller = r.kind === 'CUSTOMER' || r.clinic.type === 'VETERINARY_OFFICE';
  const tiles = isLinked ? viewerTiles(r.sections) : [];
  const open = (key: ClinicClientSectionKey) => openViewerSection(r, key, () => setContact(true));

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
        {/* V17 / V18 hero: the leave icon sits on the PHYSICAL top-left corner. */}
        <Card variant="outlined" padding="md">
          <View style={{ flexDirection: physicalRow(), alignItems: 'flex-start', columnGap: 8 }}>
            {isLinked ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isOffice ? ta('offices.leave') : t('viewer.leave')}
                onPress={() => setConfirmLeave(true)}
                testID="relation-leave"
                hitSlop={8}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: theme.colors.dangerSoft,
                }}
              >
                <Icon name="exit-outline" size="iconSm" color="danger" />
              </Pressable>
            ) : null}
            <View style={{ flex: 1 }}>
              <ClinicRow relation={r} previous={!isLinked} />
            </View>
          </View>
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
              <Row justify="space-between">
                <Text variant="bodyStrong">{t('profile.allSections')}</Text>
                <Caption testID="relation-sections-count">
                  {t('viewer.sectionsCount', { count: tiles.length })}
                </Caption>
              </Row>
              <DashGrid
                minColumns={4}
                maxColumns={8}
                minCell={120}
                gap={theme.spacing.sm}
                fitLabels={{
                  labels: tiles.map((s) => t(sectionLabelKey(s.key, isOfficeSeller))),
                  compact: true,
                }}
              >
                {tiles.map((s) => (
                  <SectionTile
                    key={s.key}
                    sectionKey={s.key}
                    badge={badgeFor(s.key)}
                    office={isOfficeSeller}
                    onPress={() => open(s.key)}
                  />
                ))}
              </DashGrid>
            </View>
          )
        ) : null}

        {/* V18: a current breeder is offered the farm modules ("إدارة الحقول"). */}
        {isLinked && r.kind === 'BREEDER' ? (
          <LinkRow
            tone="green"
            icon="leaf-outline"
            title={t('viewer.herdTitle')}
            subtitle={t('viewer.herdBody')}
            onPress={() => router.push(Routes.myHerd as never)}
            testID="relation-herd"
          />
        ) : null}
      </ScrollView>

      <ContactSheet
        visible={contact}
        onClose={() => setContact(false)}
        organizationId={r.clinic.id}
        phone={r.clinic.phone}
        chatAvailable={isLinked}
      />
      <LeaveRelationDialog
        relation={r}
        visible={confirmLeave}
        onClose={() => setConfirmLeave(false)}
      />
    </SafeAreaScreen>
  );
}
