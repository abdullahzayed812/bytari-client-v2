import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Avatar, Card } from '@/components/content';
import { DesignButton, SectionHero } from '@/components/designKit';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Heading, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import { LeaveRelationDialog } from '../components';
import { useMyClinicRelation } from '../hooks';

/**
 * Route `/my-clinics/info?relationId=` — V17 / V18 "ملف العيادة / المكتب":
 * the seller's name, type, address and phone as the client sees them, the
 * public profile, and (current relationships only) "مغادرة".
 */
export default function MyRelationInfoScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const { t: ta } = useTranslation('clientAccounts');
  const { relationId } = useLocalSearchParams<{ relationId: string }>();
  const query = useMyClinicRelation(relationId);
  const [leaving, setLeaving] = useState(false);
  const r = query.data;
  const isOffice = r ? r.kind === 'CUSTOMER' || r.clinic.type === 'VETERINARY_OFFICE' : false;
  const title = isOffice ? t('viewer.infoTitleOffice') : t('viewer.infoTitleClinic');

  if (query.error instanceof ApiError && query.error.status === 404) {
    return (
      <SafeAreaScreen>
        <AppHeader title={title} showBack />
        <EmptyState icon="lock-closed-outline" title={t('viewer.empty')} />
      </SafeAreaScreen>
    );
  }
  if (!r) {
    return (
      <SafeAreaScreen>
        <AppHeader title={title} showBack />
        {query.isLoading ? (
          <Loading fill />
        ) : (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        )}
      </SafeAreaScreen>
    );
  }
  const current = r.linkStatus === 'LINKED' && !r.previous;
  const rows: [string, string | null][] = [
    [t('viewer.infoName'), r.clinic.name],
    [t('viewer.infoType'), isOffice ? t('viewer.officeTag') : t('viewer.clinicTag')],
    [t('viewer.infoAddress'), r.clinic.address],
    [t('viewer.infoPhone'), r.clinic.phone ? `\u200E${r.clinic.phone}` : null],
    [t('viewer.infoFarm'), r.farm?.name ?? null],
  ];

  return (
    <SafeAreaScreen>
      <AppHeader title={title} showBack />
      <ScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: theme.spacing.lg,
          paddingBottom: theme.spacing.huge,
        }}
      >
        <SectionHero
          tone="gray"
          icon="business-outline"
          title={title}
          subtitle={r.clinic.name}
          description={isOffice ? t('viewer.infoHintOffice') : t('viewer.infoHintClinic')}
        />
        <Card variant="outlined" padding="lg">
          <View style={{ alignItems: 'center', rowGap: theme.spacing.sm }}>
            <Avatar uri={r.clinic.logoUrl} name={r.clinic.name} size="avatarLg" />
            <Heading level={3}>{r.clinic.name}</Heading>
          </View>
          <View style={{ rowGap: theme.spacing.sm, marginTop: theme.spacing.md }}>
            {rows
              .filter(([, v]) => Boolean(v))
              .map(([label, value]) => (
                <Row key={label} justify="space-between" gap="md">
                  <Caption>{label}</Caption>
                  <Text variant="bodyStrong" style={{ flexShrink: 1, textAlign: 'auto' }}>
                    {value}
                  </Text>
                </Row>
              ))}
          </View>
        </Card>
        <DesignButton
          tone="green"
          variant="outline"
          icon="open-outline"
          label={isOffice ? t('viewer.openPublicOffice') : t('viewer.openPublicClinic')}
          onPress={() => router.push(Routes.organizationDiscoverDetail(r.clinic.id))}
          testID="relation-info-public"
          style={{ alignSelf: 'stretch' }}
        />
        {current ? (
          <DesignButton
            tone="red"
            variant="soft"
            icon="exit-outline"
            label={isOffice ? ta('offices.leave') : t('viewer.leave')}
            onPress={() => setLeaving(true)}
            testID="relation-info-leave"
            style={{ alignSelf: 'stretch' }}
          />
        ) : null}
      </ScrollView>
      <LeaveRelationDialog
        relation={r}
        visible={leaving}
        onClose={() => setLeaving(false)}
        onLeft={() => router.back()}
      />
    </SafeAreaScreen>
  );
}
