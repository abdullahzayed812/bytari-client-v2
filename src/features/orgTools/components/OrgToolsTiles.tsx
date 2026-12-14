import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { DashGrid, DashSectionHead, DashTile } from '@/components/designKit';
import { Routes } from '@/constants/routes';

import { useUpcomingDates } from '../hooks';
import { useOrgToolsCaps } from '../useOrgToolsCaps';

/**
 * The Slice C dashboard group "الأدوات": dose calculator (clinic), records
 * journal, upcoming appointments (office), activity log and receipt
 * settings — each only for whoever may open it. Renders nothing when none.
 */
export function OrgToolsTiles({ organizationId }: { organizationId: string }) {
  const { t } = useTranslation('orgTools');
  const caps = useOrgToolsCaps(organizationId);
  const dates = useUpcomingDates(organizationId, caps.canViewDates);
  const go = (p: string) => router.push(p as never);
  const datesCount = dates.data?.length ?? 0;
  if (
    !caps.canUseDoseCalculator &&
    !caps.canViewJournal &&
    !caps.canViewDates &&
    !caps.canViewActivity &&
    !caps.canManageReceiptSettings
  ) {
    return null;
  }
  return (
    <>
      <DashSectionHead title={t('tiles.group')} />
      <DashGrid>
        {caps.canUseDoseCalculator ? (
          <DashTile
            testID="tile-dose"
            tone="green"
            icon="calculator-outline"
            label={t('tiles.doseCalculator')}
            onPress={() => go(Routes.orgDoseCalculator(organizationId))}
          />
        ) : null}
        {caps.canViewJournal ? (
          <DashTile
            testID="tile-journal"
            tone="teal"
            icon="list-outline"
            label={t('tiles.journal')}
            onPress={() => go(Routes.orgJournal(organizationId))}
          />
        ) : null}
        {caps.canViewDates ? (
          <DashTile
            testID="tile-dates"
            tone="indigo"
            icon="calendar-outline"
            label={t('tiles.dates')}
            badge={datesCount}
            badgeLabel={String(datesCount)}
            onPress={() => go(Routes.orgUpcomingDates(organizationId))}
          />
        ) : null}
        {caps.canViewActivity ? (
          <DashTile
            testID="tile-activity"
            tone="blue"
            icon="pulse-outline"
            label={t('tiles.activity')}
            onPress={() => go(Routes.orgActivity(organizationId))}
          />
        ) : null}
        {caps.canManageReceiptSettings ? (
          <DashTile
            testID="tile-receipt-settings"
            tone="purple"
            icon="color-palette-outline"
            label={t('tiles.receiptSettings')}
            onPress={() => go(Routes.orgReceiptSettings(organizationId))}
          />
        ) : null}
      </DashGrid>
    </>
  );
}
