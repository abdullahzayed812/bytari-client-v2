import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useToast } from '@/components/feedback';
import { Row } from '@/components/layout';
import { QrCode } from '@/components/media';
import { Text } from '@/components/typography';
import { useAuth } from '@/features/auth';
import { DesignButton, INK } from '@/features/clientAccounts/design';
import { copyText } from '@/lib/clipboard';
import { useTheme } from '@/theme';

import { userQrPayload } from '../userQr';

import { ProfileIdBadge } from './AccountLinkFinder';

/**
 * The signed-in user's permanent account ID (V36 `.profileid`) and its QR —
 * what a clinic / office types or scans in "ربط بالتطبيق". The QR holds only
 * `bytari-user:<ID>`; a clinic / office that reads it links the file directly.
 */
export function MyAccountIdCard() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const toast = useToast();
  const { user } = useAuth();
  const code = user?.publicCode;
  if (!code) return null;
  return (
    <View
      testID="my-account-id"
      style={{
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.scheme === 'dark' ? theme.colors.border : '#b8ded0',
        borderRadius: 18,
        padding: 16,
        alignItems: 'center',
        rowGap: 10,
      }}
    >
      <Text weight="bold" style={{ fontSize: 15, color: '#08745a' }}>
        {t('userId.title')}
      </Text>
      <ProfileIdBadge code={code} large />
      <View style={{ backgroundColor: '#ffffff', padding: 8, borderRadius: 12 }}>
        <QrCode value={userQrPayload(code)} size={132} accessibilityLabel={t('userId.qr')} />
      </View>
      <Text style={{ fontSize: 12, color: INK.muted, textAlign: 'center', lineHeight: 19 }}>
        {t('userId.hint')}
      </Text>
      <Row>
        <DesignButton
          tone="green"
          variant="outline"
          icon="copy-outline"
          label={t('userId.copy')}
          onPress={() =>
            void copyText(code).then((ok) => {
              if (ok) toast.show({ tone: 'success', message: t('userId.copied') });
            })
          }
          testID="my-account-id-copy"
        />
      </Row>
    </View>
  );
}
