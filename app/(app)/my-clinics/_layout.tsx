import { Stack } from 'expo-router';

import { useTheme } from '@/theme';

/** "عياداتي" / "عيادات الحقل" stack. */
export default function MyClinicsLayout() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    />
  );
}
