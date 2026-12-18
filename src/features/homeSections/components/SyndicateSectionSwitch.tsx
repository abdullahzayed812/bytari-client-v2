import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card } from '@/components/content';
import { ErrorState, SkeletonText, useToast } from '@/components/feedback';
import { Switch } from '@/components/forms';
import { Caption, Label } from '@/components/typography';
import { apiErrorMessage } from '@/lib/apiError';
import { useTheme } from '@/theme';

import { useAdminSectionVisibility, useUpdateSectionVisibility } from '../hooks';

/**
 * "إظهار قسم نقابة الأطباء البيطريين" — shows / hides the syndicate card on
 * the Sections page (`PATCH /admin/home-sections/visibility`, ADMIN only via
 * `home_section.manage`). Lives on the admin syndicate management list.
 * The switch shows the SAVED value only: it moves after the server confirms,
 * and a failed save leaves it where it was with an error toast.
 */
export function SyndicateSectionSwitch() {
  const theme = useTheme();
  const { t } = useTranslation('admin');
  const toast = useToast();
  const q = useAdminSectionVisibility();
  const update = useUpdateSectionVisibility();

  if (q.isLoading) {
    return (
      <Card variant="outlined" padding="md">
        <SkeletonText lines={2} />
      </Card>
    );
  }
  if (q.isError || !q.data) {
    return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  }

  const enabled = q.data.veterinarySyndicateSectionEnabled;
  return (
    <Card variant="outlined" padding="md">
      <View testID="syndicate-section-switch" style={{ rowGap: theme.spacing.sm }}>
        <Label>{t('homeSections.visibility.title')}</Label>
        <Switch
          testID="toggle-syndicate-section"
          label={t('homeSections.visibility.syndicate')}
          value={enabled}
          disabled={update.isPending}
          onValueChange={(next) =>
            update.mutate(
              { veterinarySyndicateSectionEnabled: next },
              {
                onSuccess: (saved) =>
                  toast.show({
                    tone: 'success',
                    message: saved.veterinarySyndicateSectionEnabled
                      ? t('homeSections.visibility.savedOn')
                      : t('homeSections.visibility.savedOff'),
                  }),
                onError: (e) => toast.show({ tone: 'danger', message: apiErrorMessage(e) }),
              },
            )
          }
        />
        <Caption color={update.isPending ? 'textMuted' : enabled ? 'success' : 'textMuted'}>
          {update.isPending
            ? t('homeSections.visibility.saving')
            : enabled
              ? t('homeSections.visibility.stateOn')
              : t('homeSections.visibility.stateOff')}
        </Caption>
        <Caption>{t('homeSections.visibility.hint')}</Caption>
      </View>
    </Card>
  );
}
