import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/actions';
import { Modal } from '@/components/overlays';
import { Caption } from '@/components/typography';
import { useTheme } from '@/theme';

/** "مسح الباركود" — reads one item barcode (EAN / UPC / Code128 / QR) and hands back its text. */
export function BarcodeScannerModal({
  visible,
  onClose,
  onScanned,
}: {
  visible: boolean;
  onClose: () => void;
  onScanned: (code: string) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const [permission, requestPermission] = useCameraPermissions();
  const handled = useRef(false);
  useEffect(() => {
    if (visible) handled.current = false;
  }, [visible]);

  const onBarcode = ({ data }: BarcodeScanningResult) => {
    if (handled.current || !data?.trim()) return;
    handled.current = true;
    onScanned(data.trim());
  };

  return (
    <Modal visible={visible} onClose={onClose} title={t('scanner.title')}>
      {!permission ? (
        <Caption>{t('scanner.checkingPermission')}</Caption>
      ) : !permission.granted ? (
        <View style={{ rowGap: theme.spacing.md }}>
          <Caption>{t('scanner.permissionNeeded')}</Caption>
          <Button label={t('scanner.grantPermission')} onPress={() => void requestPermission()} />
        </View>
      ) : (
        <View style={{ rowGap: theme.spacing.sm }}>
          <View
            style={{
              width: '100%',
              aspectRatio: 1,
              borderRadius: theme.radius.lg,
              overflow: 'hidden',
              backgroundColor: theme.colors.overlay,
            }}
          >
            {visible ? (
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                barcodeScannerSettings={{
                  barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'qr'],
                }}
                onBarcodeScanned={onBarcode}
              />
            ) : null}
          </View>
          <Caption center>{t('scanner.hint')}</Caption>
        </View>
      )}
    </Modal>
  );
}
