import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login, user } from './bootstrap.mjs';

test('CONTROL shop requests require AAL2 and activate one isolated FREE or Trial tenant', async () => {
  const db=new PGlite();
  try {
    await bootstrap(sql=>db.exec(sql),'20261208010000');
    const sessions=[randomUUID(),randomUUID(),randomUUID(),randomUUID()];
    await db.exec(`update auth.users set email='admin@example.test' where id='${user(1)}';
      insert into commerce_private.platform_admins(user_id,role) values('${user(1)}','SUPER_ADMIN');
      insert into auth.sessions values ${sessions.map((id,i)=>`('${id}','${user(i+1)}')`).join(',')}`);
    const as=(index,aal='aal1')=>db.exec(`reset role; ${login(index)};
      set request.jwt.claims='${JSON.stringify({session_id:sessions[index-1],aal})}'`);
    const prepare=(id,digest,shop)=>db.query('select public.control_shop_invite_prepare($1,$2,$3) result',[id,digest,shop]);
    const create=async ({index,plan,phone})=>{
      const email='shop'+index+'@example.test',id=randomUUID();
      const token=randomBytes(32).toString('hex'),digest=createHash('sha256').update(token).digest('hex');
      const shop={name:'Synthetic '+index,owner:'Test Owner',phone,email,address:'Test',plan};
      await as(index);
      await assert.rejects(prepare(id,digest,shop),/permission denied/);
      await assert.rejects(db.query('select public.control_shop_list()'),/permission denied/);
      await as(1);
      await assert.rejects(prepare(id,digest,shop),/permission denied/);
      await as(1,'aal2');
      await assert.rejects(prepare(id,digest,{...shop,phone:'+998012345678'}),/invalid shop fields/);
      const {rows:[{result}]}=await prepare(id,digest,shop);
      assert.equal(result.dispatch,true);
      assert.deepEqual((await prepare(id,digest,shop)).rows[0].result,{id,dispatch:false});
      await assert.rejects(prepare(id,digest,{...shop,name:'Changed name'}),/request mismatch/);
      await assert.rejects(prepare(randomUUID(),digest,shop),/duplicate key/);
      await assert.rejects(prepare(id,digest,null),/retry limit/);
      await assert.rejects(db.query('select public.control_shop_invite_result($1,$2,$3,$4)',[id,result.attempt,digest,user(index)]),/permission denied/);
      await db.exec('reset role');
      await db.query('update auth.users set email=$1,invited_at=now() where id=$2',[email,user(index)]);
      await db.exec('set role service_role');
      assert.equal((await db.query('select public.control_shop_invite_result($1,$2,$3,$4) recorded',
        [id,result.attempt,digest,user(index)])).rows[0].recorded,true);
      const activate=()=>db.query('select public.accept_shop_invitation($1,true) business',[id]);
      await as(index);
      await assert.rejects(activate(),/invitation unavailable/);
      await db.exec('reset role');
      await db.query('update auth.users set email_confirmed_at=now() where id=$1',[user(index)]);
      await as(index);
      await assert.rejects(activate(),/password required/);
      await db.exec('reset role');
      await db.query("update auth.users set encrypted_password='fixture' where id=$1",[user(index)]);
      await db.query("update commerce_private.shop_invitations set expires_at=now()-interval '1 second', sent_at=now()-interval '2 minutes' where id=$1",[id]);
      await as(index);
      await assert.rejects(activate(),/invitation expired/);
      await as(1,'aal2');
      assert.equal((await db.query("select jsonb_array_length(public.control_shop_list($1,'expired',0)) as n",[email])).rows[0].n,1);
      // A delivered email may be confirmed after the Edge invocation lost its response.
      await db.exec('reset role');
      await db.query('update commerce_private.shop_invitations set owner_id=null where id=$1',[id]);
      await as(1,'aal2');
      const resend=(await prepare(id,digest,null)).rows[0].result;
      assert.equal(resend.recovery_owner,user(index));
      await db.exec('reset role; set role service_role');
      assert.equal((await db.query('select public.control_shop_invite_result($1,$2,$3,$4) saved',
        [id,result.attempt,digest,user(index)])).rows[0].saved,false);
      assert.equal((await db.query('select public.control_shop_invite_result($1,$2,$3,$4) saved',
        [id,resend.attempt,digest,user(index)])).rows[0].saved,true);
      await as(4);
      await assert.rejects(activate(),/invitation unavailable/);
      await as(index);
      await assert.rejects(db.query('select public.accept_shop_invitation($1,false)',[id]),/terms required/);
      const business=(await activate()).rows[0].business;
      assert.equal((await activate()).rows[0].business,business);
      assert.equal((await db.query('select control_eligible() allowed')).rows[0].allowed,false);
      await db.exec('reset role');
      const record=(await db.query(`select b.currency,b.time_zone,b.register_name,s.trial_until,s.trial_started_at,
        (select count(*)::int from public.stores where business_id=b.id) branches from public.businesses b
        join public.subscriptions s on s.business_id=b.id where b.id=$1`,[business])).rows[0];
      assert.equal(record.currency,'UZS');
      assert.equal(record.time_zone,'Asia/Tashkent');
      assert.equal(record.register_name,'Asosiy kassa');
      assert.equal(record.branches,1);
      assert.equal(record.trial_until ? (+record.trial_until - +record.trial_started_at)/86_400_000 : null,plan==='trial'?30:null);
      await as(4);
      assert.deepEqual((await db.query('select id from public.businesses where id=$1',[business])).rows,[]);
      await assert.rejects(db.query("insert into public.products(business_id,name,barcode,price,cost) values ($1,'Foreign','FOREIGN',100,50)",[business]),/row-level|permission denied/);
      await as(index);
      assert.equal((await db.query("insert into public.products(business_id,name,barcode,price,cost) values ($1,'First','FIRST',100,50) returning name",[business])).rows[0].name,'First');
      return business;
    };
    const free=await create({index:2,plan:'free',phone:'+998901111111'});
    const trial=await create({index:3,plan:'trial',phone:'+998901111112'});
    assert.notEqual(free,trial);
    await as(1,'aal2');
    assert.equal((await db.query("select jsonb_array_length(public.control_shop_list('Synthetic','active',0)) n")).rows[0].n,2);
    await db.exec('reset role');
    assert.equal((await db.query("select count(*)::int n from commerce_private.platform_audit where action='shop.invite.activated'")).rows[0].n,2);
  } finally {await db.close();}
});
