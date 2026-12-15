import assert from 'node:assert/strict';
import test from 'node:test';
import { matchBarcode } from '../src/barcode-lookup.ts';

test('barcode matching reconciles only valid UPC-A and its zero-prefixed EAN-13', () => {
  const upc = { barcode: '036000291452' };
  const ean = { barcode: '0036000291452' };
  assert.deepEqual(matchBarcode([upc],ean.barcode),{ product:upc,ambiguous:false });
  assert.deepEqual(matchBarcode([ean],upc.barcode),{ product:ean,ambiguous:false });
  assert.deepEqual(matchBarcode([upc,ean],upc.barcode),{ product:undefined,ambiguous:true });
  assert.equal(matchBarcode([{ barcode:'036000291451' }],'0036000291451').product,undefined);
  assert.equal(matchBarcode([{ barcode:'CODE-123' }],'CODE-123').product.barcode,'CODE-123');
  assert.equal(matchBarcode([{ barcode:'12345670' }],'12345670').product.barcode,'12345670');
});
