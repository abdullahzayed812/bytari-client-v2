import { useEffect, useRef, type RefObject } from 'react';

import type { ScannerBarcodeType } from './types';

/**
 * Web barcode decoding. expo-camera's web `CameraView` decodes QR codes ONLY
 * (jsQR, loaded from a CDN inside a blob worker), so the EAN / UPC / Code128
 * barcodes of stock items were never read on the website. Browsers with the
 * Shape Detection API (`BarcodeDetector`: Chrome / Edge on Android, ChromeOS,
 * macOS; Samsung Internet) decode every type natively from the same <video>
 * element CameraView renders — no new dependency. Elsewhere (Safari, Firefox)
 * CameraView's own QR decoding stays the fallback.
 */

interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}
interface BarcodeDetectorCtor {
  new (opts?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
}

const FORMAT: Record<ScannerBarcodeType, string> = {
  qr: 'qr_code',
  ean13: 'ean_13',
  ean8: 'ean_8',
  upc_a: 'upc_a',
  upc_e: 'upc_e',
  code128: 'code_128',
  code39: 'code_39',
};

function detectorCtor(): BarcodeDetectorCtor | null {
  const g = globalThis as unknown as { BarcodeDetector?: BarcodeDetectorCtor };
  return typeof g.BarcodeDetector === 'function' ? g.BarcodeDetector : null;
}

/** 'native' = BarcodeDetector decodes every type; 'qr-only' = CameraView's jsQR fallback. */
export function webDecoderStatus(): 'native' | 'qr-only' {
  return detectorCtor() ? 'native' : 'qr-only';
}

/**
 * True when the page cannot reach a camera at all: no `getUserMedia` (an
 * insecure http:// origin, or an embedded browser without media access).
 */
export function webCameraUnavailable(): boolean {
  if (typeof navigator === 'undefined') return true;
  const nav = navigator as Navigator & { webkitGetUserMedia?: unknown };
  return !(nav.mediaDevices?.getUserMedia || nav.webkitGetUserMedia);
}

/**
 * Polls the <video> inside `container` with BarcodeDetector while `enabled`.
 * `native: true` tells the caller to turn CameraView's own (QR-only) scanning
 * off, so a code is never reported twice.
 */
export function useWebBarcodeDetector(
  container: RefObject<unknown>,
  opts: { enabled: boolean; types: ScannerBarcodeType[]; onDetected: (data: string) => void },
): { native: boolean } {
  const Ctor = detectorCtor();
  const onDetected = useRef(opts.onDetected);
  onDetected.current = opts.onDetected;
  const formatsKey = opts.types.map((t) => FORMAT[t]).join(',');

  useEffect(() => {
    if (!opts.enabled || !Ctor) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let detector: BarcodeDetectorLike | null = null;

    const start = async () => {
      let formats = formatsKey.split(',');
      try {
        const supported = await Ctor.getSupportedFormats?.();
        if (supported?.length) formats = formats.filter((f) => supported.includes(f));
      } catch {
        // Keep the requested formats; the constructor validates them.
      }
      try {
        detector = new Ctor({ formats });
      } catch {
        detector = new Ctor();
      }
      tick();
    };
    const tick = () => {
      if (stopped) return;
      timer = setTimeout(async () => {
        const root = container.current as HTMLElement | null;
        const video = root?.querySelector?.('video') ?? null;
        if (detector && video && video.readyState >= 2 && video.videoWidth > 0) {
          try {
            const found = await detector.detect(video);
            const value = found.find((b) => b.rawValue?.trim())?.rawValue.trim();
            if (value && !stopped) onDetected.current(value);
          } catch {
            // A frame that could not be read — try the next one.
          }
        }
        tick();
      }, 250);
    };
    void start();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [opts.enabled, Ctor, formatsKey, container]);

  return { native: Boolean(Ctor) };
}
