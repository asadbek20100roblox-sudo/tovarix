import assert from 'node:assert/strict';
import test from 'node:test';
import { parseAiRequest } from '../supabase/functions/tovarix-ai/request.ts';

test('AI request parsing rejects malformed JSON and non-object roots', () => {
  for (const input of ['', '{', 'null', '[]', 'true', '123', '"hello"']) {
    assert.equal(parseAiRequest(input), null);
  }
  assert.deepEqual(parseAiRequest('{"question":"Stock today?"}'), { question: 'Stock today?' });
});
