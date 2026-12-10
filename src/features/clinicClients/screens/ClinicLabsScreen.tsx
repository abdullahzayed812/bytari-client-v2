import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { Button } from '@/components/actions';
import { Chip, Icon } from '@/components/content';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import { clinicClientKeys, clinicRecordsApi } from '../api';
import { useClinicLabs } from '../hooks';
import { LAB_STATUSES, SECTION_DESIGN } from '../recordDesign';

function RowCard({
  icon,
  color,
  soft,
  title,
  subtitle,
  chip,
  onPress,
  testID,
}: {
  icon: 'flask-outline' | 'calendar-outline' | 'notifications-outline';
  color: string;
  soft: string;
  title: string;
  subtitle: string;
  chip?: string | null;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        columnGap: theme.spacing.md,
        backgroundColor: theme.colors.surface,
        borderRadius: theme.radius.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.md,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: theme.radius.md,
          backgroundColor: soft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="bodyMedium" weight="bold">
          {title}
        </Text>
        <Caption>{subtitle}</Caption>
      </View>
      {chip ? (
        <View
          style={{
            paddingHorizontal: theme.spacing.sm,
            borderRadius: theme.radius.pill,
            backgroundColor: soft,
          }}
        >
          <Caption style={{ color }}>{chip}</Caption>
        </View>
      ) : null}
      <Icon name="chevron-back" size={18} color="textMuted" directional />
    </Pressable>
  );
}

const recordsRoute = (orgId: string, clientId: string, section: string) =>
  Routes.clinicClientRecords(orgId, clientId, section) as never;

/**
 * Route `/clinic-dashboard/[organizationId]/labs` — V36 "التحاليل": every lab
 * of the clinic's breeders AND fields (the design's aggregation fixed to
 * include fields), filterable by result status; a row opens the client's lab
 * section, where tests are added.
 */
export default function ClinicLabsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const tr = t as unknown as (key: string) => string;
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const [status, setStatus] = useState<string | undefined>(undefined);
  const labs = useClinicLabs(orgId, status);
  const design = SECTION_DESIGN.lab;

  if (labs.error instanceof ApiError && [400, 403, 404].includes(labs.error.status)) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('records.labs.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('records.noPermission')} />
      </SafeAreaScreen>
    );
  }

  return (
    <SafeAreaScreen>
      <AppHeader title={t('records.labs.title')} showBack />
      <View style={{ paddingHorizontal: theme.screenPadding, paddingTop: theme.spacing.sm }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Row gap="sm">
            <Chip
              label={t('records.labs.all')}
              selected={!status}
              onPress={() => setStatus(undefined)}
            />
            {LAB_STATUSES.map((s) => (
              <Chip
                key={s}
                label={tr(`records.statuses.lab.${s}`)}
                selected={status === s}
                onPress={() => setStatus(s)}
              />
            ))}
          </Row>
        </ScrollView>
      </View>
      {labs.isLoading ? (
        <Loading fill />
      ) : labs.error ? (
        <ErrorState error={labs.error} onRetry={() => void labs.refetch()} />
      ) : (
        <FlatList
          data={labs.items}
          keyExtractor={(l) => l.id}
          contentContainerStyle={{
            padding: theme.screenPadding,
            rowGap: theme.spacing.sm,
            paddingBottom: theme.spacing.huge,
          }}
          renderItem={({ item }) => (
            <RowCard
              testID={`lab-${item.id}`}
              icon="flask-outline"
              color={design.color}
              soft={design.soft}
              title={item.title}
              subtitle={`${item.client.name} · ${item.date}${
                item.client.archived ? ` · ${t('records.labs.archived')}` : ''
              }`}
              chip={item.status ? tr(`records.statuses.lab.${item.status}`) : null}
              onPress={() => router.push(recordsRoute(orgId, item.client.id, 'lab'))}
            />
          )}
          ListEmptyComponent={<EmptyState icon="flask-outline" title={t('records.labs.empty')} />}
          ListFooterComponent={
            <View style={{ rowGap: theme.spacing.sm, marginTop: theme.spacing.md }}>
              {labs.isFetchingNextPage ? <Loading /> : null}
              <Button
                label={t('records.labs.openCustomers')}
                leftIcon="people-outline"
                onPress={() => router.push(Routes.clinicClients(orgId, 'BREEDER') as never)}
              />
              <Button
                label={t('records.labs.openFields')}
                variant="outline"
                leftIcon="leaf-outline"
                onPress={() => router.push(Routes.clinicClients(orgId, 'FIELD') as never)}
              />
            </View>
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (labs.hasNextPage && !labs.isFetchingNextPage) void labs.fetchNextPage();
          }}
          refreshControl={
            <RefreshControl
              refreshing={labs.isRefetching && !labs.isFetchingNextPage}
              onRefresh={() => void labs.refetch()}
              tintColor={theme.colors.primary}
              colors={[theme.colors.primary]}
            />
          }
        />
      )}
    </SafeAreaScreen>
  );
}

/**
 * Route `/clinic-dashboard/[organizationId]/medical-alerts` — V36
 * "التنبيهات الطبية": appointments / reminders of active breeders and fields
 * due within the next 7 days.
 */
export function ClinicMedicalAlertsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const due = useQuery({
    queryKey: clinicClientKeys.due(orgId),
    queryFn: () => clinicRecordsApi.due(orgId),
    enabled: Boolean(orgId),
  });
  if (due.error instanceof ApiError && [400, 403, 404].includes(due.error.status)) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('records.due.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('records.noPermission')} />
      </SafeAreaScreen>
    );
  }
  return (
    <SafeAreaScreen>
      <AppHeader title={t('records.due.title')} showBack />
      {due.isLoading ? (
        <Loading fill />
      ) : due.error ? (
        <ErrorState error={due.error} onRetry={() => void due.refetch()} />
      ) : (
        <FlatList
          data={due.data ?? []}
          keyExtractor={(d) => d.id}
          contentContainerStyle={{
            padding: theme.screenPadding,
            rowGap: theme.spacing.sm,
            paddingBottom: theme.spacing.huge,
          }}
          renderItem={({ item }) => {
            const d = SECTION_DESIGN[item.section];
            return (
              <RowCard
                icon={item.section === 'appoint' ? 'calendar-outline' : 'notifications-outline'}
                color={d.color}
                soft={d.soft}
                title={item.title}
                subtitle={`${item.client.name} · ${item.date}${item.time ? ` ${item.time}` : ''}`}
                onPress={() => router.push(recordsRoute(orgId, item.client.id, item.section))}
              />
            );
          }}
          ListEmptyComponent={<EmptyState icon="calendar-outline" title={t('records.due.empty')} />}
          refreshControl={
            <RefreshControl
              refreshing={due.isRefetching}
              onRefresh={() => void due.refetch()}
              tintColor={theme.colors.primary}
              colors={[theme.colors.primary]}
            />
          }
        />
      )}
    </SafeAreaScreen>
  );
}
