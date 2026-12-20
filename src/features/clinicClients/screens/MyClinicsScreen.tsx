import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Avatar, Badge, Chip, Icon } from '@/components/content';
import { LinkRow } from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useTheme } from '@/theme';

import { OrgRelationCard } from '../components/OrgRelationCard';
import { PublicIdQr } from '../components/PublicIdQr';
import { fieldQrPayload } from '../fieldQr';
import { useMyClinicRelations, useMyFarms } from '../hooks';
import type { ClientRelation, ClinicClientKind } from '../types';

/**
 * Route `/my-clinics?kind=BREEDER|FIELD` — V18 "عياداتي" (breeder) / V12
 * "عيادات الحقل" (farm owner): the linked clinics (linking is immediate — a
 * clinic / office that adds the user shows up here at once, no acceptance),
 * and previous clinics. Farm owners pick a farm and see its
 * public field ID + QR to hand to a clinic.
 */
export default function MyClinicsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const params = useLocalSearchParams<{ kind?: string; farmId?: string; previous?: string }>();
  // V17 / V18: previous clinics / offices live on their own page, reached
  // from a "السابقة" row with their count.
  const previousPage = params.previous === '1';
  const kind: ClinicClientKind =
    params.kind === 'FIELD' ? 'FIELD' : params.kind === 'CUSTOMER' ? 'CUSTOMER' : 'BREEDER';
  const { t: ta } = useTranslation('clientAccounts');
  const isOffice = kind === 'CUSTOMER';

  const farms = useMyFarms(kind === 'FIELD');
  const [farmId, setFarmId] = useState<string | undefined>(params.farmId);
  useEffect(() => {
    if (kind === 'FIELD' && !farmId && farms.data?.[0]) setFarmId(farms.data[0].id);
  }, [kind, farmId, farms.data]);
  const farm = farms.data?.find((f) => f.id === farmId);

  const relations = useMyClinicRelations(kind, farmId, kind !== 'FIELD' || Boolean(farmId));
  const all = relations.data ?? [];
  // An archived link is `previous` (listed below), never also a current one.
  const linked = all.filter((r) => r.linkStatus === 'LINKED' && !r.previous);
  const previous = all.filter((r) => r.previous || r.linkStatus === 'LEFT');
  // V17 header search (offices): name or address, current offices only.
  const [query, setQuery] = useState('');
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return linked;
    return linked.filter((r) =>
      [r.clinic.name, r.clinic.address ?? ''].join(' ').toLowerCase().includes(q),
    );
  }, [linked, query]);
  const previousTitle = isOffice ? ta('offices.previous') : t('viewer.previous');

  const baseTitle = isOffice
    ? ta('offices.title')
    : kind === 'FIELD'
      ? t('viewer.fieldTitle')
      : t('viewer.breederTitle');
  const title = previousPage ? previousTitle : baseTitle;
  const noFarms = kind === 'FIELD' && farms.data && farms.data.length === 0;

  return (
    <SafeAreaScreen>
      <AppHeader title={title} showBack />
      <ScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: theme.spacing.lg,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={relations.isRefetching}
            onRefresh={() => void relations.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      >
        {noFarms ? <EmptyState icon="leaf-outline" title={t('viewer.noFarms')} /> : null}

        {!previousPage && kind === 'FIELD' && farms.data && farms.data.length > 1 ? (
          <View style={{ rowGap: theme.spacing.xs }}>
            <Caption>{t('viewer.farmPicker')}</Caption>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}>
              {farms.data.map((f) => (
                <Chip
                  key={f.id}
                  label={f.name}
                  selected={f.id === farmId}
                  onPress={() => setFarmId(f.id)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {farm && !previousPage ? (
          <View style={{ rowGap: theme.spacing.xs }}>
            <Text variant="bodyStrong">{farm.name}</Text>
            <PublicIdQr
              variant="card"
              code={farm.publicCode}
              qrValue={fieldQrPayload(farm.publicCode)}
              testID="my-clinics-field-id"
              labels={{
                title: t('viewer.farmCodeTitle'),
                hint: t('viewer.farmCodeHint'),
                copy: t('viewer.farmCodeCopy'),
                copied: t('viewer.farmCodeCopied'),
                qr: t('viewer.farmCodeQr'),
              }}
            />
          </View>
        ) : null}

        {relations.isLoading && !noFarms ? <Loading /> : null}
        {relations.error ? (
          <ErrorState error={relations.error} onRetry={() => void relations.refetch()} />
        ) : null}

        {isOffice && !previousPage && linked.length > 0 ? (
          <SearchInput
            value={query}
            onChangeText={setQuery}
            onClear={() => setQuery('')}
            placeholder={t('viewer.searchPh')}
            testID="my-orgs-search"
          />
        ) : null}

        {relations.data && !noFarms && previousPage ? (
          previous.length === 0 ? (
            <EmptyState icon="folder-open-outline" title={t('viewer.previousEmpty')} />
          ) : (
            <View style={{ rowGap: theme.spacing.sm }}>
              <Caption>{t('viewer.previousHint')}</Caption>
              {previous.map((r) => (
                <OrgRelationCard key={r.relationId} relation={r} previous />
              ))}
            </View>
          )
        ) : null}

        {relations.data && !noFarms && !previousPage ? (
          linked.length === 0 ? (
            <EmptyState
              icon={isOffice ? 'storefront-outline' : 'medkit-outline'}
              title={isOffice ? ta('offices.empty') : t('viewer.empty')}
              message={
                isOffice
                  ? ta('offices.emptyHint')
                  : kind === 'FIELD'
                    ? t('viewer.fieldEmptyHint')
                    : t('viewer.emptyHint')
              }
            />
          ) : (
            <View style={{ rowGap: theme.spacing.sm }}>
              {shown.length === 0 ? (
                <EmptyState icon="search-outline" title={t('viewer.searchEmpty')} />
              ) : (
                shown.map((r) => <OrgRelationCard key={r.relationId} relation={r} />)
              )}
            </View>
          )
        ) : null}

        {!previousPage && relations.data && !noFarms ? (
          <LinkRow
            tone="gray"
            icon="folder-outline"
            title={`${previousTitle} (${previous.length})`}
            subtitle={t('viewer.previousRow')}
            onPress={() => router.push(Routes.myPreviousOrgs(kind, farmId) as never)}
            testID="my-orgs-previous"
          />
        ) : null}
      </ScrollView>
    </SafeAreaScreen>
  );
}

export function ClinicRow({
  relation: r,
  chevron,
  previous,
}: {
  relation: ClientRelation;
  chevron?: boolean;
  previous?: boolean;
}) {
  const { t } = useTranslation('clinicClients');
  const { t: ta } = useTranslation('clientAccounts');
  const office = r.kind === 'CUSTOMER' || r.clinic.type === 'VETERINARY_OFFICE';
  return (
    <Row gap="md">
      <Avatar uri={r.clinic.logoUrl} name={r.clinic.name} size="avatarMd" />
      <View style={{ flex: 1, rowGap: 2 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {r.clinic.name}
        </Text>
        {r.clinic.address ? <Caption numberOfLines={1}>{r.clinic.address}</Caption> : null}
        <View style={{ alignSelf: 'flex-start' }}>
          <Badge
            size="sm"
            tone={previous ? 'neutral' : 'primary'}
            label={
              previous
                ? t('viewer.previousBadge')
                : office
                  ? ta('offices.officeTag')
                  : t('viewer.clinicTag')
            }
          />
        </View>
      </View>
      {chevron ? <Icon name="chevron-forward" directional size="iconSm" color="textMuted" /> : null}
    </Row>
  );
}
