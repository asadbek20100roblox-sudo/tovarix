import { code128, ean13, ean8, upca } from 'bwip-js/browser';
import { validCode, type Format } from './barcode-lookup';

export function renderBarcode(barcode: string, format:Format) {
  if(!validCode(barcode,format)) throw new Error('Invalid barcode');
  const canvas=document.createElement('canvas');
  // Keep quiet zones in the image so they cannot disappear when printed.
  const scale=3;
  ({code128,ean13,ean8,upca})[format](canvas,{bcid:format,text:barcode,scale,height:10,
    includetext:false,paddingwidth:12,backgroundcolor:'ffffff'});
  return {url:canvas.toDataURL('image/png'), modules:canvas.width/scale};
}
