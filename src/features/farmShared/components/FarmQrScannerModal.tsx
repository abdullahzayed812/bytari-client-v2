import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { Modal } from '@/components/overlays';
import { ScannerCamera } from '@/components/scanner';

import { parseFarmQrPayload } from '../farmQr';

export interface FarmQrScannerModalProps {
  visible: boolean;
  onClose: () => void;
  /** Called once with the join code of a valid Bytari farm QR. */
  onScanned: (joinCode: string) => void;
  /** Called once per unreadable / foreign payload, with the raw scanned text. */
  onInvalid: (data: string) => void;
  /** Payload parser; defaults to the farm join-code QR. */
  parse?: (data: string) => string | null;
  title?: string;
}

/**
 * Camera QR scanner for a farm's join code (the shared {@link ScannerCamera}:
 * expo-camera on every platform, no extra native module). Unknown QR codes are ignored with a
 * toast; the first valid one closes the scanner and hands its code back.
 */
export function FarmQrScannerModal({
  visible,
  onClose,
  onScanned,
  onInvalid,
  parse = parseFarmQrPayload,
  title,
}: FarmQrScannerModalProps) {
  const { t } = useTranslation('farm');
  const handled = useRef(false);
  const lastInvalid = useRef<string | null>(null);
  // Re-arm on every open: a successful scan closes the modal without onClose.
  useEffect(() => {
    if (visible) {
      handled.current = false;
      lastInvalid.current = null;
    }
  }, [visible]);

  const onBarcode = (data: string) => {
    if (handled.current) return;
    const code = parse(data);
    if (!code) {
      if (lastInvalid.current !== data) {
        lastInvalid.current = data;
        onInvalid(data);
      }
      return;
    }
    handled.current = true;
    onScanned(code);
  };

  return (
    <Modal
      visible={visible}
      onClose={() => {
        handled.current = false;
        lastInvalid.current = null;
        onClose();
      }}
      title={title ?? t('qr.scanTitle')}
    >
      <ScannerCamera
        active={visible}
        barcodeTypes={['qr']}
        onScanned={onBarcode}
        backdrop="#000"
        labels={{
          checking: t('qr.checkingPermission'),
          needed: t('qr.permissionNeeded'),
          grant: t('qr.grantPermission'),
          hint: t('qr.scanHint'),
        }}
      />
    </Modal>
  );
}
