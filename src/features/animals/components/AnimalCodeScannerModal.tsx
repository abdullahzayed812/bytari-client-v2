import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { Modal } from '@/components/overlays';
import { ScannerCamera } from '@/components/scanner';

/**
 * Legacy dashboard barcode search ("مسح الباركود"): scans a QR / barcode
 * (same symbologies the legacy scanner accepted) and hands back its text —
 * normally the short pet ID from the owner's Pet Details QR (older QRs carry
 * the UUID). The caller opens the pet with it via the lookup route.
 */
export function AnimalCodeScannerModal({
  visible,
  onClose,
  onScanned,
  title,
}: {
  visible: boolean;
  onClose: () => void;
  onScanned: (code: string) => void;
  /** Header text; defaults to the generic "مسح الباركود". */
  title?: string;
}) {
  const { t } = useTranslation('orgAnimals');
  const handled = useRef(false);
  // Re-arm on every open: a successful scan closes the modal without onClose.
  useEffect(() => {
    if (visible) handled.current = false;
  }, [visible]);

  const onCode = (data: string) => {
    if (handled.current) return;
    handled.current = true;
    onScanned(data);
  };

  return (
    <Modal
      visible={visible}
      onClose={() => {
        handled.current = false;
        onClose();
      }}
      title={title ?? t('scanner.title')}
    >
      <ScannerCamera
        active={visible}
        barcodeTypes={['qr', 'ean13', 'ean8', 'code128', 'upc_e', 'upc_a']}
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
