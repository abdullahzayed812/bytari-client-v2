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
 * Admin syndicate visibility switch (`PATCH /admin/home-sections/visibility`,
 * ADMIN only via `home_section.manage`). Two independent placements:
 *  - `sections` (default): the syndicate card on the Sections page — on the
 *    admin syndicate management list.
 *  - `home`: the pinned-syndicates block on the veterinarian Home screen — on
 *    "صور أقسام الصفحة الرئيسية".
 * The switch shows the SAVED value only: it moves after the server confirms,
 * and a failed save leaves it where it was with an error toast.
 */
const VARIANTS = {
  sections: {
    field: 'veterinarySyndicateSectionEnabled',
    i18n: 'visibility',
    testID: 'syndicate-section-switch',
    toggle: 'toggle-syndicate-section',
  },
  home: {
    field: 'veterinarySyndicateHomeEnabled',
    i18n: 'homeVisibility',
    testID: 'syndicate-home-switch',
    toggle: 'toggle-syndicate-home',
  },
} as const;

export function SyndicateSectionSwitch({
  placement = 'sections',
}: {
  placement?: keyof typeof VARIANTS;
}) {
  const v = VARIANTS[placement];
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

  const enabled = q.data[v.field];
  return (
    <Card variant="outlined" padding="md">
      <View testID={v.testID} style={{ rowGap: theme.spacing.sm }}>
        <Label>{t(`homeSections.${v.i18n}.title`)}</Label>
        <Switch
          testID={v.toggle}
          label={t(`homeSections.${v.i18n}.syndicate`)}
          value={enabled}
          disabled={update.isPending}
          onValueChange={(next) =>
            update.mutate(
              { [v.field]: next },
              {
                onSuccess: (saved) =>
                  toast.show({
                    tone: 'success',
                    message: saved[v.field]
                      ? t(`homeSections.${v.i18n}.savedOn`)
                      : t(`homeSections.${v.i18n}.savedOff`),
                  }),
                onError: (e) => toast.show({ tone: 'danger', message: apiErrorMessage(e) }),
              },
            )
          }
        />
        <Caption color={update.isPending ? 'textMuted' : enabled ? 'success' : 'textMuted'}>
          {update.isPending
            ? t(`homeSections.${v.i18n}.saving`)
            : enabled
              ? t(`homeSections.${v.i18n}.stateOn`)
              : t(`homeSections.${v.i18n}.stateOff`)}
        </Caption>
        <Caption>{t(`homeSections.${v.i18n}.hint`)}</Caption>
      </View>
    </Card>
  );
}
