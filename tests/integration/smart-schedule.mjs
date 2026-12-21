import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

// No network extensions. Capture the named cron command and exercise it with an inert HTTP stub.
test('scheduler requires approval and Vault, contains no literal secret and stops on disable',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 const script=await readFile('scripts/smart-report-schedule.sql','utf8');
 await assert.rejects(db.exec(script),/approval required/);
 await db.exec(`
 create schema vault;create schema cron;create schema net;create schema commerce_private;
 create table vault.decrypted_secrets(name text,decrypted_secret text);
 create table commerce_private.smart_flags(reports boolean);
 create table commerce_private.telegram_accounts(enabled boolean);
 create table cron.jobs(name text primary key,pattern text,command text);
 create function cron.schedule(text,text,text) returns void language sql as $$
 insert into cron.jobs values($1,$2,$3) on conflict(name) do update set command=excluded.command $$;
 create function net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds integer)
 returns boolean language sql as $$ select headers->>'X-Tovarix-Dispatch-Secret'=repeat('a',32) $$;
 set tovarix.scheduler_approved='zocckgjhgzaxzqoggjfe';
 insert into commerce_private.smart_flags values(true);`);
 await assert.rejects(db.exec(script),/secret not configured/);
 await db.exec("insert into vault.decrypted_secrets values('tovarix_dispatch_secret',repeat('a',32))");
 await db.exec(script);await db.exec(script);
 const {rows}=await db.query('select * from cron.jobs');
 assert.equal(rows.length,1);
 const cmd=rows[0].command;
 assert.ok(!cmd.includes('a'.repeat(32)));
 assert.equal((await db.query(cmd)).rows.length,0);
 await db.exec('insert into commerce_private.telegram_accounts values(true)');
 assert.equal((await db.query(cmd)).rows[0].http_post,true);
 await db.exec('update commerce_private.smart_flags set reports=false');
 assert.equal((await db.query(cmd)).rows.length,0);
});
