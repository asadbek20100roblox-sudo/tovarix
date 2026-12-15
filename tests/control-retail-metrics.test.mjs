import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login, user } from './bootstrap.mjs';

test('CONTROL gross sales rollup uses the Tashkent period and requires a live AAL2 administrator', async () => {
  const db = new PGlite();
  const health = () => db.query('select public.control_integration_health() data');
  const session = '83000000-0000-0000-0000-000000000002';
  try {
    await bootstrap(sql => db.exec(sql));
    await db.exec(login(1));
    const { rows: [{ id }] } = await db.query("select public.open_business('Metrics fixture','Main') id");
    await assert.rejects(health(), /permission denied/);
    await db.exec(`reset role;
      update auth.users set email_confirmed_at=now() where id='${user(2)}';
      insert into commerce_private.platform_admins(user_id,role) values('${user(2)}','SUPER_ADMIN');
      insert into auth.sessions(id,user_id) values('${session}','${user(2)}');
      insert into public.shifts(business_id,store_id,operator_id,opening_cash)
      select business_id,id,'${user(1)}',0 from public.stores where business_id='${id}';
      insert into public.sales(business_id,store_id,operator_id,request_id,payload,items,total,cost,cash,card,created_at)
      select b.business_id,b.id,'${user(1)}',gen_random_uuid(),'{}','[]',a.amount,0,a.amount,0,now()-a.age
      from public.stores b cross join (values (1250,interval '0 minute'),(450,interval '1 day'),(500,interval '9 days')) a(amount,age)
      where b.business_id='${id}';
      ${login(2)}`);
    await assert.rejects(health(), /permission denied/);
    await db.exec(`set request.jwt.claims='{"aal":"aal2","session_id":"${session}"}'`);
    const { rows:[{ data }] } = await health();
    assert.equal(data.sales_count, 2);
    assert.equal(data.gross_sales_uzs, '1700');
    assert.equal(Date.parse(data.sales_until) - Date.parse(data.sales_from), 7*86400000);
    await db.exec(`reset role; delete from auth.sessions where id='${session}'; ${login(2)};
      set request.jwt.claims='{"aal":"aal2","session_id":"${session}"}'`);
    await assert.rejects(health(), /permission denied/);
  } finally { await db.close(); }
});
