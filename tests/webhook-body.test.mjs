import assert from 'node:assert/strict';
import test from 'node:test';
import { readBoundedBody } from '../supabase/functions/payment-webhook/body.ts';

test('payment relay body is bounded in bytes before parsing or HMAC', async () => {
  const normal = new Request('https://example.test', { method: 'POST', body: '✓'.repeat(3), duplex: 'half' });
  assert.equal(await readBoundedBody(normal, 9), '✓'.repeat(3));
  const oversized = new Request('https://example.test', { method: 'POST', body: '✓'.repeat(4), duplex: 'half' });
  assert.equal(await readBoundedBody(oversized, 9), null);
  const streamed = new Request('https://example.test', { method: 'POST', duplex: 'half', body: new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(8));
      controller.enqueue(new Uint8Array(9));
      controller.close();
    },
  }) });
  assert.equal(await readBoundedBody(streamed, 16), null);
  const declared = new Request('https://example.test', { method: 'POST', body: 'a', duplex: 'half',
    headers: { 'content-length': '17000' } });
  assert.equal(await readBoundedBody(declared, 16000), null);
});
