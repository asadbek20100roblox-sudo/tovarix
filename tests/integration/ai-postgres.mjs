import assert from 'node:assert/strict';
import pg from 'pg';
import {bootstrap,login,user} from '../bootstrap.mjs';
const connectionString=process.env.TOVARIX_TEST_POSTGRES;
assert.ok(connectionString,'Use an empty disposable PostgreSQL instance');
const clients=Array.from({length:3},()=>new pg.Client({connectionString}));
const [admin,...workers]=clients;
try{
 await Promise.all(clients.map(c=>c.connect()));
 await bootstrap(sql=>admin.query(sql));
 await admin.query(login(1));
 const {rows:[{b}]}=await admin.query("select public.open_business('AI Race','Shop') b");
 await admin.query('reset role;update commerce_private.platform_settings set ai_enabled=true, ai_daily_budget=100;update commerce_private.ai_plan_limits set daily_requests=1');
 await Promise.all(workers.map(c=>c.query(login(1))));
 const results=await Promise.allSettled(workers.map((c,i)=>c.query('select public.ai_reserve($1,$2) hold',[b,user(i+1)])));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1,results.map(r=>r.reason).join());
 assert.match(results.find(r=>r.status==='rejected').reason.message,/quota exceeded/);
 const lease=results.find(r=>r.status==='fulfilled').value.rows[0].hold.lease;
 const key=user(results.findIndex(r=>r.status==='fulfilled')+1);
 await Promise.all(workers.map(c=>c.query('set role service_role')));
 const payload={question:'Salom',answer:'Здравствуйте',model:'gemini-3.1-flash-lite',profit:false};
 const turns=await Promise.all(workers.map(c=>c.query('select public.ai_settle($1,$2,$3,$4,$5) result',[b,user(1),key,lease,payload])));
 assert.deepEqual(turns[0].rows,turns[1].rows);
 assert.equal((await admin.query('select count from commerce_private.ai_usage')).rows[0].count,1);
 assert.equal((await admin.query('select id from public.ai_history')).rowCount,1);
 console.log('PASS · two PostgreSQL sessions, one available slot, concurrent completion replay');
}finally{await Promise.all(clients.map(c=>c.end()));}
