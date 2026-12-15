import assert from 'node:assert/strict';
import test from 'node:test';
import { controlRecoveryRedirect, recoveryTokenFromLink } from '../src/control-recovery.ts';

const preview = 'https://control-preview.example.test';
const auth = 'https://project.supabase.co';
const tokenHash = 'pkce_' + 'a'.repeat(56);
const link = `${auth}/auth/v1/verify?token=${tokenHash}&type=recovery`;

test('CONTROL recovery uses the exact HTTPS entry point without URL state', () => {
  assert.equal(controlRecoveryRedirect(preview+'/?mode=reset#previous'),preview+'/');
  assert.equal(controlRecoveryRedirect(preview+'/control.html?extra=1'),preview+'/control.html');
  assert.equal(controlRecoveryRedirect('http://localhost:3000'),null);
  assert.equal(controlRecoveryRedirect('http://127.0.0.1:4173/control.html'),'http://127.0.0.1:4173/control.html');
});

test('a link from the configured Auth project is verified independently of its redirect', () => {
  assert.equal(recoveryTokenFromLink(link+'&redirect_to=http://localhost:3000',auth),tokenHash);
  for (const rejected of [
    link.replace(auth,'https://other.supabase.co'),
    link.replace('/verify','/token'),
    link.replace('recovery','invite'),
    link+'&type=recovery',
    link+'&token=untrusted',
    link+'#access_token=untrusted',
    'https://unexpected@project.supabase.co/auth/v1/verify?token='+tokenHash+'&type=recovery',
  ]) assert.equal(recoveryTokenFromLink(rejected,auth),null);
});
