import assert from 'node:assert/strict';
import test from 'node:test';
import { GeminiProvider, GeminiThrottled } from '../supabase/functions/tovarix-ai/provider.ts';

test('Gemini retries one short 429 without reserving the generation budget again', async t => {
  let reservations = 0;
  let generationCalls = 0;
  const fake = t.mock.method(globalThis, 'fetch', async url => {
    if (url.endsWith(':countTokens')) return Response.json({ totalTokens: 123 });
    if (++generationCalls === 1) return new Response(null, { status: 429, headers: { 'Retry-After': '0' } });
    return Response.json({ candidates: [{ content: { parts: [{ text: 'Synthetic answer' }] } }] });
  });
  const provider = new GeminiProvider('mock-key', 'gemini-3.1-flash-lite');
  const result = await provider.analyze({}, 'synthetic request', undefined, [], {
    reserve: async input => { assert.equal(input, 123); reservations++; return true; },
  });
  assert.equal(result.answer, 'Synthetic answer');
  assert.equal(reservations, 1);
  assert.equal(fake.mock.callCount(), 3);
});

test('Gemini rejects long Retry-After and does not retry a server failure', async t => {
  let status = 429;
  const fake = t.mock.method(globalThis, 'fetch', async () =>
    new Response(null, { status, headers: { 'Retry-After': '90' } }));
  const provider = new GeminiProvider('mock-key', 'gemini-3.1-flash-lite');
  await assert.rejects(provider.analyze({}, 'test'), GeminiThrottled);
  assert.equal(fake.mock.callCount(), 1);
  status = 503;
  await assert.rejects(provider.analyze({}, 'test'), /provider unavailable/);
  assert.equal(fake.mock.callCount(), 2);
});
