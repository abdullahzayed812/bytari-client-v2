import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Button } from '@/components/actions';
import { Avatar, Badge, Card, Chip, Icon } from '@/components/content';
import { EmptyState, ErrorState, Loading, useToast } from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { QrCode } from '@/components/media';
import { AppHeader } from '@/components/navigation';
import { Caption, Heading, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useTheme } from '@/theme';

import { clinicClientErrorMessage } from '../errors';
import { fieldQrPayload } from '../fieldQr';
import { useMyClinicRelationMutations, useMyClinicRelations, useMyFarms } from '../hooks';
import type { ClientRelation, ClinicClientKind } from '../types';

/**
 * Route `/my-clinics?kind=BREEDER|FIELD` — V18 "عياداتي" (breeder) / V12
 * "عيادات الحقل" (farm owner): link invitations to accept / decline, the
 * linked clinics, and previous clinics. Farm owners pick a farm and see its
 * public field ID + QR to hand to a clinic.
 */
export default function MyClinicsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const toast = useToast();
  const params = useLocalSearchParams<{ kind?: string; farmId?: string }>();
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
  const { respond } = useMyClinicRelationMutations();

  const all = relations.data ?? [];
  const pending = all.filter((r) => r.linkStatus === 'PENDING');
  const linked = all.filter((r) => r.linkStatus === 'LINKED');
  const previous = all.filter((r) => r.previous || r.linkStatus === 'LEFT');

  const answer = (r: ClientRelation, accept: boolean) =>
    respond.mutate(
      { relationId: r.relationId, accept },
      {
        onSuccess: () =>
          toast.show({
            tone: 'success',
            message: accept ? t('viewer.accepted') : t('viewer.declined'),
          }),
        onError: (e) => toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) }),
      },
    );

  const title = isOffice
    ? ta('offices.title')
    : kind === 'FIELD'
      ? t('viewer.fieldTitle')
      : t('viewer.breederTitle');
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

        {kind === 'FIELD' && farms.data && farms.data.length > 1 ? (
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

        {farm ? (
          <Card variant="outlined" padding="lg">
            <Row gap="lg">
              <QrCode
                value={fieldQrPayload(farm.publicCode)}
                size={96}
                accessibilityLabel={t('viewer.farmCodeTitle')}
              />
              <View style={{ flex: 1, rowGap: theme.spacing.xs }}>
                <Caption>{t('viewer.farmCodeTitle')}</Caption>
                <Heading level={3} selectable>
                  {farm.publicCode}
                </Heading>
                <Text variant="bodyStrong">{farm.name}</Text>
                <Caption>{t('viewer.farmCodeHint')}</Caption>
              </View>
            </Row>
          </Card>
        ) : null}

        {relations.isLoading && !noFarms ? <Loading /> : null}
        {relations.error ? (
          <ErrorState error={relations.error} onRetry={() => void relations.refetch()} />
        ) : null}

        {pending.length > 0 ? (
          <View style={{ rowGap: theme.spacing.sm }}>
            <Text variant="bodyStrong">{t('viewer.invitations')}</Text>
            {pending.map((r) => (
              <Card key={r.relationId} variant="accent" padding="md">
                <ClinicRow relation={r} />
                <Caption style={{ marginTop: theme.spacing.sm }}>
                  {isOffice
                    ? ta('offices.invitationBody', { office: r.clinic.name })
                    : t('viewer.invitationBody', { clinic: r.clinic.name })}
                </Caption>
                <Row gap="sm" style={{ marginTop: theme.spacing.md }}>
                  <View style={{ flex: 1 }}>
                    <Button
                      label={t('viewer.accept')}
                      size="sm"
                      disabled={respond.isPending}
                      onPress={() => answer(r, true)}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button
                      label={t('viewer.decline')}
                      size="sm"
                      variant="outline"
                      disabled={respond.isPending}
                      onPress={() => answer(r, false)}
                    />
                  </View>
                </Row>
              </Card>
            ))}
          </View>
        ) : null}

        {relations.data && !noFarms ? (
          linked.length === 0 && pending.length === 0 ? (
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
              {linked.map((r) => (
                <Card
                  key={r.relationId}
                  variant="outlined"
                  padding="md"
                  accessibilityLabel={r.clinic.name}
                  onPress={() => router.push(Routes.myClinicRelation(r.relationId) as never)}
                >
                  <ClinicRow relation={r} chevron />
                </Card>
              ))}
            </View>
          )
        ) : null}

        {previous.length > 0 ? (
          <View style={{ rowGap: theme.spacing.sm }}>
            <Text variant="bodyStrong">
              {isOffice ? ta('offices.previous') : t('viewer.previous')}
            </Text>
            <Caption>{t('viewer.previousHint')}</Caption>
            {previous.map((r) => (
              <Card
                key={r.relationId}
                variant="outlined"
                padding="md"
                style={{ opacity: 0.8 }}
                accessibilityLabel={r.clinic.name}
                onPress={() => router.push(Routes.myClinicRelation(r.relationId) as never)}
              >
                <ClinicRow relation={r} chevron previous />
              </Card>
            ))}
          </View>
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
