import postgres from 'postgres';
import assert from 'node:assert/strict';
import {bootstrap,login,user} from '../bootstrap.mjs';
import {store} from '../../supabase/functions/tovarix-smart-tools/store.ts';
const url=process.env.TOVARIX_TEST_POSTGRES;
assert.ok(url&&['localhost','127.0.0.1'].includes(new URL(url).hostname));
const sql=postgres(url,{max:1,prepare:false,onnotice:()=>{}});
try{
 await bootstrap(s=>sql.unsafe(s),'20261208010000');
 await sql.unsafe(login(1));
 const [{id:b}]=await sql`select public.open_business('Fixture','Shop') id`;
 await sql.unsafe('reset role');
 const session=crypto.randomUUID(),other=crypto.randomUUID();
 await sql`insert into auth.sessions(id,user_id) values(${session},${user(1)}),(${other},${user(2)})`;
 await sql`insert into commerce_private.platform_admins(user_id,role) values(${user(1)},'SUPER_ADMIN')`;
 await sql`update commerce_private.platform_settings set ai_enabled=true,ai_daily_budget=500,ai_daily_usd_micros=1000000`;
 const identity={sub:user(1),session_id:session,aal:'aal2'};
 const admin=store(sql,identity);
 await assert.rejects(store(sql,{...identity,aal:'aal1'}).control(),/forbidden/);
 await assert.rejects(store(sql,{sub:user(2),session_id:other,aal:'aal2'}).access(b),/permission/);
 for(const [plan,n] of [['FREE',1],['START',1],['STANDARD',3],['PLUS',3],['PRO',5],['PREMIUM',5]]){
  await sql`update public.subscriptions set plan=${plan},paid_until=case when ${plan}='FREE' then null else now()+interval '1 month' end,trial_until=null,trial_started_at=null`;
  assert.equal((await admin.access(b)).features.length,n);
 }
 const change={plan:'PREMIUM',revision:'0',features:['invoice']};
 await admin.control(change);
 await assert.rejects(admin.control(change),/stale/);
 const intent={business:b,feature:'forecast',requestId:crypto.randomUUID()};
 await assert.rejects(admin.reserve(intent),/forbidden/);
 const rev=(await admin.control()).plans.find(p=>p.plan==='PREMIUM').revision;
 await admin.control({...change,revision:rev,features:['forecast','advisor','product','invoice']});
 assert.deepEqual(await admin.forecast(b),[]);
 const before=await admin.access(b);
 await admin.reserve(intent);
 await assert.rejects(admin.reserve(intent),/duplicate/);
 await admin.finish(intent,'provider');
 assert.equal((await admin.access(b)).remaining,before.remaining);
 const next={...intent,requestId:crypto.randomUUID()};
 await admin.reserve(next);
 const answer={question:'test',answer:'saved',chat:null,model:'gemini-3.1-flash-lite',input:15,output:20};
 assert.ok(await admin.finish(next,'success',answer));
 await assert.rejects(admin.finish(next,'success',answer),/duplicate/);
 assert.equal((await admin.access(b)).remaining,before.remaining-1);
 assert.equal((await admin.control()).stats.length,2);
 console.log('PASS real 52-migration PostgreSQL: tiers, isolation, AAL2, revocation, replay, charging and metrics');
}finally{await sql.end()}
