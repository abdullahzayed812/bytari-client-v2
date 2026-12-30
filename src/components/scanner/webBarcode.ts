import type { RefObject } from 'react';

import type { ScannerBarcodeType } from './types';

/**
 * Native (iOS / Android): expo-camera decodes every barcode type itself, so
 * there is nothing to add. The web build replaces this with
 * `webBarcode.web.ts`.
 */
export function useWebBarcodeDetector(
  _container: RefObject<unknown>,
  _opts: { enabled: boolean; types: ScannerBarcodeType[]; onDetected: (data: string) => void },
): { native: boolean } {
  return { native: false };
}

/** Native platforms always have a full barcode decoder. */
export function webDecoderStatus(): 'native' | 'qr-only' {
  return 'native';
}

/** Camera access needs nothing beyond the permission on native. */
export function webCameraUnavailable(): boolean {
  return false;
}
