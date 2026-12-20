import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { DashTile, SectionHero } from '@/components/designKit';
import { SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { useTheme } from '@/theme';

/**
 * Route `/my-clinics/herd` — V18 "إدارة الحقول": from a breeder's clinic page
 * to the app's existing farm modules (sheep and cattle share the livestock
 * hub; poultry has its own). Each destination enforces its own rules.
 */
export default function MyHerdScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const kinds = [
    {
      key: 'sheep',
      label: t('viewer.herdSheep'),
      icon: 'paw-outline',
      route: Routes.sheepCattleFarms,
    },
    {
      key: 'cattle',
      label: t('viewer.herdCattle'),
      icon: 'paw-outline',
      route: Routes.sheepCattleFarms,
    },
    {
      key: 'poultry',
      label: t('viewer.herdPoultry'),
      icon: 'egg-outline',
      route: Routes.poultryFarms,
    },
  ] as const;
  return (
    <SafeAreaScreen>
      <AppHeader title={t('viewer.herdPageTitle')} showBack />
      <ScrollView
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: theme.spacing.lg,
          paddingBottom: theme.spacing.huge,
        }}
      >
        <SectionHero
          tone="green"
          icon="leaf-outline"
          title={t('viewer.herdPageTitle')}
          description={t('viewer.herdPageHint')}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {kinds.map((k) => (
            <DashTile
              key={k.key}
              width="31%"
              tone={k.key === 'poultry' ? 'orange' : k.key === 'cattle' ? 'blue' : 'green'}
              icon={k.icon}
              label={k.label}
              onPress={() => router.push(k.route as never)}
              testID={`herd-${k.key}`}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaScreen>
  );
}
