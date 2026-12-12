import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap } from './bootstrap.mjs';

test('Admin invitation permit is private, scoped, stripped, expiring and single-use', async () => {
  const db = new PGlite();
  try {
    await bootstrap(sql => db.exec(sql), '20261208000000');
    const email = 'operator@example.test';
    const proof = randomBytes(32).toString('hex');
    const digest = createHash('sha256').update(proof).digest('hex');
    const addPermit = expired => db.query(`insert into commerce_private.control_invite_permits
      (email, proof_digest, issued_at, expires_at) values ($1, decode($2,'hex'),
      now() - interval '2 minutes', now() + $3::interval)`, [email, digest, expired ? '-1 minute' : '1 minute']);
    const signup = (address, token) => db.query(`insert into auth.users(id,email,raw_user_meta_data)
      values (gen_random_uuid(),$1,$2) returning raw_user_meta_data, email_confirmed_at`,
    [address, token ? { tovarix_control_invite_proof: token, language: 'uz' } : {}]);
    for (const role of ['anon','authenticated','service_role']) {
      const { rows: [result] } = await db.query(`select has_table_privilege(
        $1, 'commerce_private.control_invite_permits', 'SELECT,INSERT,UPDATE,DELETE') as granted`, [role]);
      assert.equal(result.granted,false);
    }
    await addPermit(true);
    await assert.rejects(signup(email,proof), /invitation only/);
    await db.query('delete from commerce_private.control_invite_permits');
    await addPermit(false);
    await assert.rejects(signup(email), /invitation only/);
    await assert.rejects(signup(email,randomBytes(32).toString('hex')), /invitation only/);
    await assert.rejects(signup('different@example.test',proof), /invitation only/);
    const { rows: [invited] } = await signup(email,proof);
    assert.deepEqual(invited.raw_user_meta_data,{ language: 'uz' });
    assert.equal(invited.email_confirmed_at,null);
    await assert.rejects(signup(email,proof), /invitation only/);
    assert.equal((await db.query('select commerce_private.registration_open() enabled')).rows[0].enabled,false);
  } finally { await db.close(); }
});
