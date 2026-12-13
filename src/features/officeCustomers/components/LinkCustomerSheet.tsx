import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { useToast } from '@/components/feedback';
import { BottomSheet } from '@/components/overlays';
import { Text } from '@/components/typography';
import { AccountLinkFinder } from '@/features/clinicClients/components/AccountLinkFinder';
import { clinicClientErrorMessage } from '@/features/clinicClients/errors';
import { useTheme } from '@/theme';

import { officeCustomersApi } from '../api';
import { useOfficeCustomerMutations } from '../hooks';

/**
 * "ربط بالتطبيق" (V47 `accountLinkForm`) — find the customer's account by its
 * ID / QR, or exact email / phone, and send a link request on THIS file.
 * Nothing links until the customer accepts; the file id (and so the account
 * and its history) never changes.
 */
export function LinkCustomerSheet({
  visible,
  onClose,
  organizationId,
  clientId,
  customerName,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  clientId: string;
  customerName?: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const toast = useToast();
  const m = useOfficeCustomerMutations(organizationId);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('customers.profile.linkTitle')}
      titleColor="#08745a"
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        {/* `.account-local` — the file being linked keeps all its history. */}
        <View
          style={{
            backgroundColor: theme.scheme === 'dark' ? theme.colors.surfaceMuted : '#eef8f3',
            borderRadius: 14,
            padding: 12,
            rowGap: 3,
          }}
        >
          {customerName ? (
            <Text weight="bold" style={{ fontSize: 13 }}>
              {t('link.fileOf', { name: customerName })}
            </Text>
          ) : null}
          <Text style={{ fontSize: 12, color: '#647a75' }}>{t('customers.profile.linkHint')}</Text>
        </View>
        <AccountLinkFinder
          visible={visible}
          clientId={clientId}
          lookup={(q) => officeCustomersApi.lookupAccount(organizationId, q)}
          sending={m.requestLink.isPending}
          alreadyText={t('customers.profile.alreadyHere')}
          onSend={(account) =>
            m.requestLink.mutate(
              { userId: account.id, clientId },
              {
                onSuccess: () => {
                  toast.show({ tone: 'success', message: t('customers.profile.linkSent') });
                  onClose();
                },
                onError: (e) =>
                  toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) }),
              },
            )
          }
        />
      </ScrollView>
    </BottomSheet>
  );
}
