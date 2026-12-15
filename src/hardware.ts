import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, ChecksumException, DecodeHintType, FormatException, NotFoundException } from '@zxing/library';

export async function openScanner(video: HTMLVideoElement, onCode: (code: string) => void, onError: (error: unknown) => void, camera = '') {
  const formats = [
    BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E,
    BarcodeFormat.CODE_128, BarcodeFormat.QR_CODE, BarcodeFormat.DATA_MATRIX,
  ];
  const reader = new BrowserMultiFormatReader(new Map([[DecodeHintType.POSSIBLE_FORMATS, formats]]));
  let finished = false;
  const controls = await reader.decodeFromConstraints(
    { video: camera ? { deviceId: { exact: camera } } : { facingMode: { ideal: 'environment' } }, audio: false }, video,
    (result, error, active) => {
      if (finished) return;
      if (result) { finished = true; active.stop(); onCode(result.getText()); }
      else if (error && !(error instanceof NotFoundException || error instanceof ChecksumException || error instanceof FormatException)) {
        finished = true;
        active.stop(); onError(error);
      }
    },
  );
  return () => { finished = true; controls.stop(); };
}

export interface StoreHardware {
  printReceipt(document: { text: string; widthMm: 58 | 80 }): Promise<void>;
  weigh?(): Promise<{ value: number; unit: 'kg' }>;
  openDrawer?(): Promise<void>;
}

export interface FiscalProvider {
  issueReceipt(saleId: string, requestId: string): Promise<{
    officialId: string; provider: string; verificationUrl?: string;
  }>;
}
