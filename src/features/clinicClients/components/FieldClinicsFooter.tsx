import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card } from '@/components/content';
import { Row } from '@/components/layout';
import { QrCode } from '@/components/media';
import { Caption, Heading, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useTheme } from '@/theme';

import { fieldQrPayload } from '../fieldQr';
import { useMyFarms } from '../hooks';

import { LinkedClinicsCard } from './LinkedClinicsCard';

/**
 * The bottom of a field's details (owner only), after "الأطباء والعاملون":
 *  - the field's PUBLIC ID + its QR — what a clinic types / scans to add the
 *    field (not the staff join code, which only grants membership);
 *  - the clinics currently linked to this field (hidden when none).
 */
export function FieldClinicsFooter({ farmId }: { farmId: string }) {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const farms = useMyFarms(Boolean(farmId));
  const farm = farms.data?.find((f) => f.id === farmId);
  return (
    <View style={{ rowGap: theme.spacing.md }} testID="field-clinics-footer">
      {farm ? (
        <View testID="field-public-id">
          <Card
            variant="outlined"
            padding="md"
            accessibilityLabel={t('viewer.farmCodeTitle')}
            onPress={() => router.push(Routes.myClinics('FIELD', farmId) as never)}
          >
            <Row gap="md">
              <QrCode
                value={fieldQrPayload(farm.publicCode)}
                size={72}
                accessibilityLabel={t('viewer.farmCodeTitle')}
              />
              <View style={{ flex: 1, rowGap: 2 }}>
                <Caption>{t('viewer.farmCodeTitle')}</Caption>
                <Heading level={3} selectable style={{ writingDirection: 'ltr' }}>
                  {farm.publicCode}
                </Heading>
                <Text variant="caption" color="textMuted">
                  {t('viewer.farmCodeHint')}
                </Text>
              </View>
            </Row>
          </Card>
        </View>
      ) : null}
      <LinkedClinicsCard kinds={['FIELD']} farmId={farmId} testID="field-linked-clinics" />
    </View>
  );
}
