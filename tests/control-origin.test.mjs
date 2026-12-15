import assert from 'node:assert/strict';
import test from 'node:test';
import { controlHost, tvxOrigin, validControlTarget } from '../src/control-origin.ts';

test('CONTROL production rejects missing or mismatched configuration before creating Auth', () => {
  const key = 'sb_publishable_synthetic';
  assert.ok(validControlTarget(controlHost, tvxOrigin, key));
  assert.ok(!validControlTarget(controlHost, tvxOrigin));
  assert.ok(!validControlTarget(controlHost, tvxOrigin, 'private'));
  assert.ok(!validControlTarget(controlHost, undefined, key));
  const preview = 'https://preview.example.test';
  assert.ok(!validControlTarget(controlHost, preview, key));
  assert.ok(validControlTarget('preview.example.test', preview, key));
});
