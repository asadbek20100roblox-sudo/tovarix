import assert from 'node:assert/strict';
import test from 'node:test';
import pg from 'pg';
import { bootstrap, login, user } from '../bootstrap.mjs';

test('concurrent checkout serializes duplicates and competing stock deductions and debt repayments', async () => {
  const target = process.env.TOVARIX_TEST_POSTGRES;
  assert.ok(target, 'Use an empty disposable PostgreSQL instance');
  const clients = Array.from({ length: 3 }, () => new pg.Client({ connectionString: target }));
  try {
    await Promise.all(clients.map(db => db.connect()));
    const [owner, one, two] = clients;
    await bootstrap(sql => owner.query(sql));
    await Promise.all(clients.map(db => db.query(login(1))));
    const { rows: [{ id: business }] } = await owner.query("select public.open_business('Test', 'Main') as id");
    const { rows: [{ id: store }] } = await owner.query('select id from public.stores');
    const { rows: [{ id: product }] } = await owner.query("insert into public.products(business_id,name,barcode,price) values ($1,'Tea','001',5000) returning id", [business]);
    const assign=db=>db.query('select public.manage_barcodes($1,array[$2::uuid],null) n',[business,product]);
    const assigned=await Promise.all([assign(one),assign(two)]);
    assert.deepEqual(assigned.map(r=>r.rows[0].n).sort(),[0,1]);
    assert.equal((await owner.query('select code from public.product_barcodes where secondary')).rowCount,1);
    await owner.query("select public.adjust_stock($1,$2,$3,2,'Initial')", [business, store, product]);
    await owner.query('select public.change_shift($1,$2,0,false)', [business, store]);
    const checkout = (db, request) => db.query('select public.checkout($1,$2,$3,$4,5000,0,0,5000) as id', [
      business, store, request, JSON.stringify([{ product_id: product, quantity: 1 }]),
    ]);
    const request = n => '00000000-0000-0000-0000-00000000000' + n;
    const duplicate = await Promise.all([checkout(one, request(5)), checkout(two, request(5))]);
    assert.deepEqual(duplicate[0].rows, duplicate[1].rows);
    await assert.rejects(one.query('select public.checkout($1,$2,$3,$4,4999,1,0,5000)',[
      business,store,request(5),JSON.stringify([{product_id:product,quantity:1}]),
    ]),/different payload/);
    const competition = await Promise.allSettled([checkout(one, request(6)), checkout(two, request(7))]);
    assert.equal(competition.filter(result => result.status === 'fulfilled').length, 1);
    assert.match(competition.find(result => result.status === 'rejected').reason.message, /insufficient stock/);
    assert.equal((await owner.query('select quantity from public.stock')).rows[0].quantity, '0.000');
    assert.equal((await owner.query('select count(*)::int as n from public.sales')).rows[0].n, 2);
    await owner.query('reset role');
    await owner.query("update public.subscriptions set plan='START',paid_until=now()+interval '1 month' where business_id=$1", [business]);
    await owner.query(login(1));
    const { rows: [{ id: buyer }] } = await owner.query(
      "insert into public.contacts(business_id,kind,name) values($1,'customer','Synthetic') returning id", [business]);
    const { rows: [{ id: debt }] } = await owner.query(
      "select public.write_debt($1,$2,1000,'initial',$3,current_date,null) id", [business, request(8), buyer]);
    const repay = db => db.query("select public.write_debt($1,gen_random_uuid(),700,'repayment',null,null,$2)", [business, debt]);
    const repayments = await Promise.allSettled([repay(one), repay(two)]);
    assert.equal(repayments.filter(result => result.status === 'fulfilled').length, 1);
    assert.match(repayments.find(result => result.status === 'rejected').reason.message, /exceeds balance/);
    const { rows: [{ ledger }] } = await owner.query("select public.debt_overview($1,'','all',0) ledger", [business]);
    assert.equal(ledger.total, '300');
    const {rows:[{id:supplier}]}=await owner.query("select public.create_debt_supplier($1,'Concurrent supplier') id",[business]);
    const purchase=db=>db.query("select public.purchase_on_account($1,$2,$3,$4,'CONCURRENT',$5,current_date+1) id",
      [business,store,request(9),supplier,JSON.stringify([{product_id:product,quantity:1,total:100}])]);
    const purchased=await Promise.all([purchase(one),purchase(two)]);
    assert.deepEqual(purchased[0].rows,purchased[1].rows);
    assert.equal((await owner.query('select count(*)::int n from public.purchases')).rows[0].n,1);
    const sellCredit=await owner.query("select public.checkout_on_account($1,$2,gen_random_uuid(),$3,100,0,0,5000,$4,current_date+2) id",
      [business,store,JSON.stringify([{product_id:product,quantity:1}]),buyer]);
    const saleCredit=sellCredit.rows[0].id;
    const reverse=db=>db.query("select public.return_credit_sale($1,$2,$3,'Concurrent return','cash') id",
      [business,saleCredit,'60000000-0000-0000-0000-000000000001']);
    const reversed=await Promise.all([reverse(one),reverse(two)]);
    assert.deepEqual(reversed[0].rows,reversed[1].rows);
    assert.equal((await owner.query('select quantity from public.stock')).rows[0].quantity,'1.000');
    // Public beta additions: concurrent identical paid receipts and cash expenses.
    const paidPurchase=db=>db.query("select public.purchase_settled($1,$2,$3,$4,'PAID',$5,current_date,100,'cash') id",
      [business,store,'71000000-0000-0000-0000-000000000001',supplier,JSON.stringify([{product_id:product,quantity:1,total:100}])]);
    const paid=await Promise.all([paidPurchase(one),paidPurchase(two)]);
    assert.deepEqual(paid[0].rows,paid[1].rows);
    const expense=db=>db.query("select public.expense_paid($1,$2,$3,20,'Beta expense','cash') id",
      [business,store,'71000000-0000-0000-0000-000000000002']);
    assert.deepEqual(...(await Promise.all([expense(one),expense(two)])).map(r=>r.rows));
    await assert.rejects(one.query("select public.expense_paid($1,$2,$3,21,'Beta expense','cash')",[
      business,store,'71000000-0000-0000-0000-000000000002',
    ]),/request mismatch/);
    assert.equal((await owner.query('select count(*)::int n from public.expenses')).rows[0].n,1);
    const onboard=db=>db.query("select public.onboard_business($1,'Concurrent beta','Main','grocery','','piece','Register') id",
      ['71000000-0000-0000-0000-000000000003']);
    assert.deepEqual(...(await Promise.all([onboard(one),onboard(two)])).map(r=>r.rows));
    assert.equal((await owner.query('select count(*)::int n from public.businesses')).rows[0].n,2);
    // Hold the repayment transaction open: closing must wait rather than omit the cash.
    await one.query('begin');
    await one.query("select public.repay_debt_at_store($1,$3,gen_random_uuid(),$2,10,'Locked repayment','cash')",[business,purchased[0].rows[0].id,store]);
    await two.query("set statement_timeout='150ms'");
    await assert.rejects(two.query('select public.change_shift($1,$2,0,true)',[business,store]),/statement timeout/);
    await one.query('commit');
    await two.query('set statement_timeout=0');
    const drawer=(await owner.query("select public.dashboard_cash($1,$2,now()-interval '1 hour',now()+interval '1 hour') d",[business,store])).rows[0].d.cash;
    await two.query('select public.change_shift($1,$2,$3,true)',[business,store,drawer]);
    assert.equal((await owner.query('select cash_variance from public.shifts where business_id=$1',[business])).rows[0].cash_variance,'0');
    assert.deepEqual((await expense(one)).rows,(await expense(two)).rows);

    // Distinct stock rows must compete for the same customer's credit room.
    await owner.query('select public.change_shift($1,$2,0,false)',[business,store]);
    const {rows:[{id:otherProduct}]}=await owner.query(
      "insert into public.products(business_id,name,barcode,price) values($1,'Coffee','002',5000) returning id",[business]);
    await owner.query("select public.adjust_stock($1,$2,$3,1,'Credit contention')",[business,store,otherProduct]);
    await owner.query("select public.customer_profile($1,$2,'save',6000)",[business,buyer]);
    const creditOn=(db,sku)=>db.query(
      'select public.checkout_on_account($1,$2,gen_random_uuid(),$3,0,0,0,5000,$4,current_date+1)',
      [business,store,JSON.stringify([{product_id:sku,quantity:1}]),buyer]);
    const competing=await Promise.allSettled([creditOn(one,product),creditOn(two,otherProduct)]);
    assert.equal(competing.filter(result=>result.status==='fulfilled').length,1);
    assert.match(competing.find(result=>result.status==='rejected').reason.message,/customer credit limit exceeded/);

    const adjustmentRequest=crypto.randomUUID();
    const adjust=(db,delta=2)=>db.query("select public.adjust_stock_once($1,$2,$3,$4,'Inventory correction',$5) qty",
      [business,store,otherProduct,delta,adjustmentRequest]);
    const applied=await Promise.all([adjust(one),adjust(two)]);
    assert.deepEqual(applied[0].rows,applied[1].rows);
    await assert.rejects(adjust(two,3),/different payload for request/);
    assert.equal((await owner.query("select count(*)::int n from public.audit_log where business_id=$1 and action='stock.adjust' and detail->>'reason'='Inventory correction'",[business])).rows[0].n,1);

    // Separate sessions race a transfer, then separate purchases share a revision.
    const sid=crypto.randomUUID();
    await owner.query('reset role');
    await owner.query('insert into auth.sessions(id,user_id) values($1,$2)',[sid,user(1)]);
    await owner.query("insert into commerce_private.platform_admins(user_id,role) values($1,'SUPER_ADMIN') on conflict do nothing",[user(1)]);
    const wallet=(db,d)=>db.query('select public.shop_balance($1,$2) as result',[business,d]).then(r=>r.rows[0].result);
    for(const db of [one,two])await db.query(login(1)+`;set request.jwt.claims='{"aal":"aal2","session_id":"${sid}"}'`);
    const credit={request:crypto.randomUUID(),version:0,confirmed:true,action:'credit',reference:'demo-transfer',reason:'Synthetic credit',amount:50000};
    const credits=await Promise.all([wallet(one,credit),wallet(two,credit)]);
    assert.deepEqual(credits[0],credits[1]);assert.equal(credits[0].cash,50000);
    const offer=await wallet(one,{action:'quote',plan:'START'});
    const race=await Promise.allSettled([one,two].map(db=>wallet(db,{action:'buy',offer,plan:'START',confirmed:true,version:1,request:crypto.randomUUID()})));
    assert.equal(race.filter(x=>x.status==='fulfilled').length,1);
    assert.match(race.find(x=>x.status==='rejected').reason.message,/stale balance/);
    assert.equal((await wallet(one,{})).cash,11000);
    await one.query("select public.smart_control('expiry',true)");
    const lots=(db,action,data)=>db.query('select public.smart_stock($1,$2,$3,$4) result',[business,store,action,data]);
    const intake={request:crypto.randomUUID(),product,label:'Expired',quantity:2,expires:'2020-01-01'};
    const received=await Promise.all([one,two].map(db=>lots(db,'receive',intake)));
    assert.deepEqual(received[0].rows,received[1].rows);
    const losses=await Promise.allSettled([one,two].map(db=>lots(db,'discard',{request:crypto.randomUUID(),lot:received[0].rows[0].result,quantity:2})));
    assert.equal(losses.filter(r=>r.status==='fulfilled').length,1);
    assert.equal((await lots(one,'read',{})).rows[0].result.history.length,1);
    await owner.query("reset role;update commerce_private.platform_settings set ai_enabled=true,ai_daily_budget=1000; update commerce_private.ai_plan_limits set smart_limit=1");
    for(const c of [one,two]) await c.query("set role service_role");
    const attempts=await Promise.allSettled([one,two].map(db=>db.query("select public.smart_ai_operation($1,$2,$3,'assistant','pending','{}')",[business,user(1),crypto.randomUUID()])));
    assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1,attempts.map(a=>a.reason?.message).join(','));
    await owner.query("update auth.users set email_confirmed_at=now() where id=$1",[user(2)]);
    await owner.query(login(2));
    const retail=(await owner.query("select public.open_business('Retail','Main') id")).rows[0].id;
    const branch=(await owner.query('select id from public.stores where business_id=$1',[retail])).rows[0].id;
    await owner.query('reset role');
    await owner.query("update public.subscriptions set plan='STANDARD',paid_until=now()+interval '2 months' where business_id=$1",[retail]);
    await owner.query(login(2));
    await owner.query('select public.change_shift($1,$2,0,false)',[retail,branch]);
    const sku=(await owner.query("insert into public.products(business_id,name,barcode,price) values ($1,'Mixed','0999',5000) returning id",[retail])).rows[0].id;
    await owner.query("select public.adjust_stock($1,$2,$3,2,'Initial')",[retail,branch,sku]);
    const receipt=(await owner.query('select public.checkout($1,$2,gen_random_uuid(),$3,1000,4000,0,5000) as id',[retail,branch,JSON.stringify([{product_id:sku,quantity:1}])])).rows[0].id;
    const capture=(db,event)=>db.query("select public.shop_settlement($1,$2,'click',$3,'capture',4000) ok",[retail,receipt,event]);
    const events=await Promise.all([one,two].map(db=>capture(db,'confirmed')));
    assert.deepEqual(events.map(r=>r.rows[0].ok).sort(),[false,true]);
    await assert.rejects(capture(one,'other'),/single_capture/);
  } finally {
    await Promise.all(clients.map(db => db.end()));
  }
});
