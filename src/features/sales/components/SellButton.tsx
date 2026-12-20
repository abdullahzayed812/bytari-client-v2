import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { DashTile } from '@/components/designKit';
import { Routes } from '@/constants/routes';

/**
 * "بيع" — its own action on a breeder / field / customer card and profile:
 * opens the existing New Sales Receipt with that client already chosen
 * (`/org-sales/[org]/new?clientId=…`). Nothing is created until the receipt is
 * saved there. Separate from the receipts section's "وصل جديد", which keeps its
 * own behaviour. Render it only when the caller may sell (`sale.create`) and
 * the relationship is open (`isOpenForSale`); the server re-checks both.
 *
 * Drawn as a section tile (icon in a gradient box) so it sits inside the
 * client's sections grid like its neighbours; it takes the grid's cell.
 */
export function SellButton({
  organizationId,
  clientId,
  clientName,
  testID,
}: {
  organizationId: string;
  clientId: string;
  clientName: string;
  testID?: string;
}) {
  const { t } = useTranslation('sales');
  return (
    <DashTile
      tone="green"
      icon="cart-outline"
      label={t('sell.button')}
      accessibilityLabel={t('sell.a11y', { name: clientName })}
      compact
      onPress={() => router.push(Routes.orgNewSale(organizationId, { clientId }) as never)}
      testID={testID ?? `sell-${clientId}`}
    />
  );
}
