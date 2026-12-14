import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StatusBar, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/content';
import { useToast } from '@/components/feedback';
import { QrCode } from '@/components/media';
import { Text } from '@/components/typography';
import { useAuth } from '@/features/auth';
import { copyText } from '@/lib/clipboard';
import { useTheme } from '@/theme';

import { userQrPayload } from '../userQr';

const THUMB = 44;

/**
 * The signed-in user's account ID on one line inside the profile identity card:
 * copy icon · `ID: XXX-XXXX` · small QR. Tapping the QR opens it full screen
 * (white backdrop, large code, ID and hint) so a clinic / office can scan it.
 */
export function AccountIdInline() {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const { t: tc } = useTranslation('common');
  const toast = useToast();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const code = user?.publicCode;
  if (!code) return null;

  const copy = () =>
    void copyText(code).then((ok) => {
      if (ok) toast.show({ tone: 'success', message: t('userId.copied') });
    });
  const bigQr = Math.min(width - 64, height - 320, 420);

  return (
    <View
      testID="my-account-id"
      style={{ flexDirection: 'row', alignItems: 'center', columnGap: theme.spacing.sm }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('userId.copy')}
        onPress={copy}
        hitSlop={8}
        testID="my-account-id-copy"
      >
        <Icon name="copy-outline" size="iconSm" color="textSecondary" />
      </Pressable>
      <Text
        selectable
        numberOfLines={1}
        style={{ flexShrink: 1, writingDirection: 'ltr', fontSize: 13 }}
      >
        <Text style={{ fontSize: 11, color: theme.colors.textSecondary }}>{'ID: '}</Text>
        <Text weight="bold" style={{ fontSize: 13, letterSpacing: 0.4 }}>
          {code}
        </Text>
      </Text>
      <View style={{ flex: 1 }} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('userId.qr')}
        onPress={() => setOpen(true)}
        hitSlop={6}
        testID="my-account-id-qr"
        style={{ backgroundColor: '#ffffff', padding: 2, borderRadius: 4 }}
      >
        <QrCode value={userQrPayload(code)} size={THUMB} accessibilityLabel={t('userId.qr')} />
      </Pressable>

      <Modal
        visible={open}
        animationType="fade"
        onRequestClose={() => setOpen(false)}
        statusBarTranslucent
      >
        <StatusBar barStyle="dark-content" />
        <View
          testID="my-account-id-fullscreen"
          style={{
            flex: 1,
            backgroundColor: '#ffffff',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 32,
            rowGap: 18,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tc('actions.close')}
            onPress={() => setOpen(false)}
            hitSlop={10}
            testID="my-account-id-close"
            style={{
              position: 'absolute',
              top: insets.top + 16,
              insetInlineEnd: 20,
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: '#eef2f0',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="close" size="iconMd" color="textPrimary" />
          </Pressable>
          <Text weight="bold" style={{ fontSize: 17, color: '#08745a' }}>
            {t('userId.title')}
          </Text>
          <QrCode value={userQrPayload(code)} size={bigQr} accessibilityLabel={t('userId.qr')} />
          <Text
            selectable
            weight="bold"
            style={{ fontSize: 22, letterSpacing: 1, color: '#0f5d4d', writingDirection: 'ltr' }}
          >
            {`ID: ${code}`}
          </Text>
          <Text style={{ fontSize: 13, color: '#5b6b66', textAlign: 'center', lineHeight: 21 }}>
            {t('userId.hint')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={copy}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              columnGap: 6,
              borderWidth: 1,
              borderColor: '#08745a',
              borderRadius: 22,
              paddingHorizontal: 18,
              paddingVertical: 8,
            }}
          >
            <Icon name="copy-outline" size="iconSm" color="primary" />
            <Text weight="bold" style={{ color: '#08745a' }}>
              {t('userId.copy')}
            </Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}
