import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, View } from 'react-native';

import { Button } from '@/components/actions';
import { Caption } from '@/components/typography';
import { useTheme } from '@/theme';

import type { ScannerBarcodeType } from './types';
import { useWebBarcodeDetector, webCameraUnavailable, webDecoderStatus } from './webBarcode';

export type { ScannerBarcodeType } from './types';

export interface ScannerCameraProps {
  /** The camera runs only while true (the modal is open). */
  active: boolean;
  barcodeTypes: ScannerBarcodeType[];
  /** Every decoded value (trimmed, non-empty); the caller de-duplicates. */
  onScanned: (data: string) => void;
  labels: { checking: string; needed: string; grant: string; hint: string };
  /** Square frame fill behind the preview. */
  backdrop?: string;
}

/**
 * The camera body of every "مسح" modal (animal code, item barcode, farm QR):
 * the permission states, the preview and decoding — the same on iOS, Android
 * and the web.
 *
 * Web specifics (the 2026-12-30 web-scanner fix):
 *  - the camera needs the page's `Permissions-Policy` to allow it — the edge
 *    nginx used to send `camera=()`, so the browser refused `getUserMedia`
 *    instantly, without a prompt, and "السماح بالكاميرا" seemed to do nothing;
 *    a refusal is now explained instead of re-showing the same button;
 *  - a page without `getUserMedia` (http://, some in-app browsers) says so;
 *  - barcodes (EAN / UPC / Code128) are decoded with BarcodeDetector where
 *    the browser has it — expo-camera's web view reads QR only.
 */
export function ScannerCamera({
  active,
  barcodeTypes,
  onScanned,
  labels,
  backdrop,
}: ScannerCameraProps) {
  const theme = useTheme();
  const { t } = useTranslation('common');
  const [permission, requestPermission] = useCameraPermissions();
  const [refused, setRefused] = useState(false);
  const [mountError, setMountError] = useState<string | null>(null);
  const frame = useRef<View>(null);
  const isWeb = Platform.OS === 'web';
  const granted = Boolean(permission?.granted);

  const { native: webNative } = useWebBarcodeDetector(frame, {
    enabled: isWeb && active && granted,
    types: barcodeTypes,
    onDetected: onScanned,
  });

  const onBarcode = ({ data }: BarcodeScanningResult) => {
    const value = data?.trim();
    if (value) onScanned(value);
  };

  const ask = async () => {
    setRefused(false);
    try {
      const res = await requestPermission();
      if (!res.granted) setRefused(true);
    } catch {
      setRefused(true);
    }
  };

  if (isWeb && webCameraUnavailable()) {
    return <Caption testID="scanner-unsupported">{t('scanner.unsupported')}</Caption>;
  }
  if (!permission) return <Caption>{labels.checking}</Caption>;
  if (!granted) {
    // Native: once the OS stops asking, only the Settings app can grant it.
    const blockedNative = !isWeb && !permission.canAskAgain;
    // Web: a site setting (or a page policy) already blocks the camera.
    const blockedWeb = isWeb && permission.status === 'denied';
    return (
      <View style={{ rowGap: theme.spacing.md }}>
        <Caption testID="scanner-permission-text">
          {refused || blockedNative || blockedWeb
            ? isWeb
              ? t('scanner.denied')
              : t('scanner.deniedNative')
            : labels.needed}
        </Caption>
        {blockedNative ? (
          <Button label={t('scanner.openSettings')} onPress={() => void Linking.openSettings()} />
        ) : (
          <Button
            label={refused || blockedWeb ? t('scanner.retry') : labels.grant}
            onPress={() => void ask()}
            testID="scanner-grant"
          />
        )}
      </View>
    );
  }

  const nonQr = barcodeTypes.some((x) => x !== 'qr');
  const qrOnly = isWeb && nonQr && webDecoderStatus() === 'qr-only';
  return (
    <View style={{ rowGap: theme.spacing.sm }}>
      <View
        ref={frame}
        style={{
          width: '100%',
          aspectRatio: 1,
          borderRadius: theme.radius.lg,
          overflow: 'hidden',
          backgroundColor: backdrop ?? theme.colors.overlay,
        }}
      >
        {active ? (
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes }}
            // On the web BarcodeDetector (when present) does the decoding;
            // CameraView's own QR scanning would report the same code twice.
            onBarcodeScanned={isWeb && webNative ? undefined : onBarcode}
            onMountError={(e) => setMountError(e.message || String(e))}
          />
        ) : null}
      </View>
      {mountError ? (
        <Caption color="danger">{t('scanner.cameraError', { message: mountError })}</Caption>
      ) : null}
      <Caption center>{labels.hint}</Caption>
      {qrOnly ? <Caption center>{t('scanner.qrOnlyHint')}</Caption> : null}
    </View>
  );
}
