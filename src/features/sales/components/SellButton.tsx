import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ViewStyle } from 'react-native';

import { DesignButton } from '@/components/designKit';
import { Routes } from '@/constants/routes';

/**
 * "بيع" — its own action on a breeder / field / customer card and profile:
 * opens the existing New Sales Receipt with that client already chosen
 * (`/org-sales/[org]/new?clientId=…`). Nothing is created until the receipt is
 * saved there. Separate from the receipts section's "وصل جديد", which keeps its
 * own behaviour. Render it only when the caller may sell (`sale.create`) and
 * the relationship is open (`isOpenForSale`); the server re-checks both.
 */
export function SellButton({
  organizationId,
  clientId,
  clientName,
  testID,
  style,
}: {
  organizationId: string;
  clientId: string;
  clientName: string;
  testID?: string;
  style?: ViewStyle;
}) {
  const { t } = useTranslation('sales');
  return (
    <DesignButton
      tone="green"
      icon="cart-outline"
      label={t('sell.button')}
      accessibilityLabel={t('sell.a11y', { name: clientName })}
      onPress={() => router.push(Routes.orgNewSale(organizationId, { clientId }) as never)}
      testID={testID ?? `sell-${clientId}`}
      style={style}
    />
  );
}
