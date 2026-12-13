import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/content';
import { Text } from '@/components/typography';
import { Routes } from '@/constants/routes';

import { useInventoryItems } from '../hooks';

/**
 * V36 / V47 `homeAlerts26` — the amber strip on the dashboard: how many items
 * are low, out of stock, expiring or expired, opening the "تنبيهات" tab of
 * "المواد والمخزون". (The full alerts centre arrives with slice B.)
 */
export function StockAlertsStrip({ organizationId }: { organizationId: string }) {
  const { t } = useTranslation('sales');
  const alerts = useInventoryItems(organizationId, { status: 'alerts' });
  const count = alerts.data?.pages[0]?.meta.total ?? 0;
  if (alerts.isLoading || alerts.error) return null;
  return (
    <Pressable
      testID="stock-alerts-strip"
      accessibilityRole="button"
      onPress={() => router.push(Routes.orgItems(organizationId, 'alerts') as never)}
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
        {count ? t('alerts.stockStrip', { count }) : t('alerts.none')}
      </Text>
      <Icon name="chevron-forward" directional size="iconSm" color="textMuted" />
    </Pressable>
  );
}
