import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/content';
import { Text } from '@/components/typography';
import { Routes } from '@/constants/routes';

import { unreadAlerts, useFinanceAlerts } from '../hooks';

/**
 * V36 / V47 `homeAlerts26` — the amber strip on the dashboard: how many UNREAD
 * alerts need attention (stock, expiry, client dues, supplier dues — whatever
 * the caller may see; the same count as the tile's badge), opening "التنبيهات".
 */
export function AlertsStrip({ organizationId }: { organizationId: string }) {
  const { t } = useTranslation('finance');
  const alerts = useFinanceAlerts(organizationId);
  const count = unreadAlerts(alerts.data);
  if (alerts.isLoading || alerts.error) return null;
  return (
    <Pressable
      testID="finance-alerts-strip"
      accessibilityRole="button"
      onPress={() => router.push(Routes.orgAlerts(organizationId) as never)}
      style={({ pressed }) => ({
        marginTop: 12,
        flexDirection: 'row',
        alignItems: 'center',
        columnGap: 10,
        backgroundColor: count ? '#fff4dc' : '#e3f7ef',
        borderColor: count ? '#f0d49a' : '#bfe7d6',
        borderWidth: 1,
        borderRadius: 16,
        padding: 12,
        opacity: pressed ? 0.9 : 1,
      })}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: count ? '#f5c75f' : '#08745a',
        }}
      >
        <Ionicons name={count ? 'alert' : 'checkmark'} size={18} color="#fff" />
      </View>
      <Text style={{ flex: 1, fontSize: 12, color: count ? '#7a4f0c' : '#09664e' }}>
        {count
          ? t('alertsCenter.strip', { count })
          : t(alerts.data?.total ? 'alertsCenter.allRead' : 'alertsCenter.empty')}
      </Text>
      <Icon name="chevron-forward" directional size="iconSm" color="textMuted" />
    </Pressable>
  );
}
