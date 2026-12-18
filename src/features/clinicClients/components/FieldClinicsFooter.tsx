import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Routes } from '@/constants/routes';
import { FarmSectionCard } from '@/features/farmShared/components/FarmSectionCard';
import { useTheme } from '@/theme';

import { fieldQrPayload } from '../fieldQr';
import { useMyFarms } from '../hooks';

import { LinkedClinicsCard } from './LinkedClinicsCard';
import { PublicIdQr } from './PublicIdQr';

/**
 * The bottom of a field's details (owner only), after "الأطباء والعاملون":
 *  - the clinics currently linked to this field (hidden when none);
 *  - the "عيادات الحقل" card (all clinics, previous ones, the
 *    "manage the field" switch);
 *  - last, at the very end of the screen, the field's PUBLIC ID — same
 *    pattern as the user ID: tap the QR to show it full screen for scanning,
 *    copy button beside the ID (never the staff join code, which grants
 *    membership).
 */
export function FieldClinicsFooter({ farmId }: { farmId: string }) {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const farms = useMyFarms(Boolean(farmId));
  const farm = farms.data?.find((f) => f.id === farmId);
  return (
    <View style={{ rowGap: theme.spacing.md }} testID="field-clinics-footer">
      <LinkedClinicsCard kinds={['FIELD']} farmId={farmId} testID="field-linked-clinics" />
      <View testID="field-clinics-entry" style={{ flexDirection: 'row' }}>
        <FarmSectionCard
          icon="medkit-outline"
          label={t('viewer.fieldTitle')}
          onPress={() => router.push(Routes.myClinics('FIELD', farmId) as never)}
        />
      </View>
      {farm ? (
        <PublicIdQr
          variant="card"
          code={farm.publicCode}
          qrValue={fieldQrPayload(farm.publicCode)}
          testID="field-public-id"
          labels={{
            title: t('viewer.farmCodeTitle'),
            hint: t('viewer.farmCodeHint'),
            copy: t('viewer.farmCodeCopy'),
            copied: t('viewer.farmCodeCopied'),
            qr: t('viewer.farmCodeQr'),
          }}
        />
      ) : null}
    </View>
  );
}
