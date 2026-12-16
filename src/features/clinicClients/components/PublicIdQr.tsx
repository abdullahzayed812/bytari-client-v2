import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StatusBar, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/content';
import { useToast } from '@/components/feedback';
import { QrCode } from '@/components/media';
import { Text } from '@/components/typography';
import { copyText } from '@/lib/clipboard';
import { useTheme } from '@/theme';

export interface PublicIdQrLabels {
  /** Full-screen heading, e.g. "رقم حسابك (ID)" / "معرف الحقل". */
  title: string;
  /** Full-screen hint under the code. */
  hint: string;
  copy: string;
  copied: string;
  qr: string;
}

/**
 * The one pattern for a public identifier the app shows for scanning: the
 * user ID on the profile and the field ID on the farm screen.
 *  - copy button → clipboard + toast;
 *  - small QR → full screen (white backdrop, large code, ID, hint, copy) so a
 *    clinic / office can scan it.
 *
 * `variant="row"` is one full-width line (QR · ID · copy) that never clips the
 * code; `variant="card"` is the field card (QR, title, big ID + copy, hint).
 */
export function PublicIdQr({
  code,
  qrValue,
  labels,
  variant = 'row',
  testID,
}: {
  code: string;
  qrValue: string;
  labels: PublicIdQrLabels;
  variant?: 'row' | 'card';
  testID: string;
}) {
  const theme = useTheme();
  const { t: tc } = useTranslation('common');
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [open, setOpen] = useState(false);

  const copy = () =>
    void copyText(code).then((ok) => {
      if (ok) toast.show({ tone: 'success', message: labels.copied });
    });
  const bigQr = Math.min(width - 64, height - 320, 420);

  const copyButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={labels.copy}
      onPress={copy}
      hitSlop={8}
      testID={`${testID}-copy`}
      style={({ pressed }) => ({
        width: 36,
        height: 36,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name="copy-outline" size="iconSm" color="textSecondary" />
    </Pressable>
  );
  const qrThumb = (size: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={labels.qr}
      onPress={() => setOpen(true)}
      hitSlop={6}
      testID={`${testID}-qr`}
      style={{ backgroundColor: '#ffffff', padding: 3, borderRadius: 6 }}
    >
      <QrCode value={qrValue} size={size} accessibilityLabel={labels.qr} />
    </Pressable>
  );

  return (
    <View testID={testID}>
      {variant === 'row' ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            columnGap: theme.spacing.md,
            borderWidth: 1,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.lg,
            paddingHorizontal: theme.spacing.md,
            paddingVertical: theme.spacing.sm,
          }}
        >
          {qrThumb(52)}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 11, color: theme.colors.textSecondary }}>{labels.title}</Text>
            {/* LTR, one line, auto-shrinks rather than truncating the ID. */}
            <Text
              selectable
              weight="bold"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={{ fontSize: 18, letterSpacing: 1, writingDirection: 'ltr' }}
            >
              {code}
            </Text>
          </View>
          {copyButton}
        </View>
      ) : (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            columnGap: theme.spacing.md,
            borderWidth: 1,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.xl,
            backgroundColor: theme.colors.surface,
            padding: theme.spacing.md,
          }}
        >
          {qrThumb(84)}
          <View style={{ flex: 1, minWidth: 0, rowGap: 4 }}>
            <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>{labels.title}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 8 }}>
              <Text
                selectable
                weight="bold"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                style={{ flexShrink: 1, fontSize: 22, letterSpacing: 1, writingDirection: 'ltr' }}
              >
                {code}
              </Text>
              {copyButton}
            </View>
            <Text style={{ fontSize: 12, lineHeight: 19, color: theme.colors.textMuted }}>
              {labels.hint}
            </Text>
          </View>
        </View>
      )}

      <Modal
        visible={open}
        animationType="fade"
        onRequestClose={() => setOpen(false)}
        statusBarTranslucent
      >
        <StatusBar barStyle="dark-content" />
        <View
          testID={`${testID}-fullscreen`}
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
            testID={`${testID}-close`}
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
            {labels.title}
          </Text>
          <QrCode value={qrValue} size={bigQr} accessibilityLabel={labels.qr} />
          <Text
            selectable
            weight="bold"
            style={{ fontSize: 22, letterSpacing: 1, color: '#0f5d4d', writingDirection: 'ltr' }}
          >
            {`ID: ${code}`}
          </Text>
          <Text style={{ fontSize: 13, color: '#5b6b66', textAlign: 'center', lineHeight: 21 }}>
            {labels.hint}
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
              {labels.copy}
            </Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}
