import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { Modal } from '@/components/overlays';
import { ScannerCamera } from '@/components/scanner';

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
  const { t } = useTranslation('sales');
  const handled = useRef(false);
  useEffect(() => {
    if (visible) handled.current = false;
  }, [visible]);

  const onCode = (data: string) => {
    if (handled.current) return;
    handled.current = true;
    onScanned(data);
  };

  return (
    <Modal visible={visible} onClose={onClose} title={t('scanner.title')}>
      <ScannerCamera
        active={visible}
        barcodeTypes={['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'qr']}
        onScanned={onCode}
        labels={{
          checking: t('scanner.checkingPermission'),
          needed: t('scanner.permissionNeeded'),
          grant: t('scanner.grantPermission'),
          hint: t('scanner.hint'),
        }}
      />
    </Modal>
  );
}
