import { useTranslation } from 'react-i18next';

import { useAuth } from '@/features/auth';

import { userQrPayload } from '../userQr';

import { PublicIdQr } from './PublicIdQr';

/**
 * The signed-in user's account ID inside the profile identity card: one
 * full-width row — small QR · "رقم حسابك (ID)" + the whole ID · copy. Tapping
 * the QR opens it full screen so a clinic / office can scan it.
 */
export function AccountIdInline() {
  const { t } = useTranslation('clientAccounts');
  const { user } = useAuth();
  const code = user?.publicCode;
  if (!code) return null;
  return (
    <PublicIdQr
      code={code}
      qrValue={userQrPayload(code)}
      testID="my-account-id"
      labels={{
        title: t('userId.title'),
        hint: t('userId.hint'),
        copy: t('userId.copy'),
        copied: t('userId.copied'),
        qr: t('userId.qr'),
      }}
    />
  );
}
