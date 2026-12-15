import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { bootstrap, login } from './bootstrap.mjs';

const id = n => '20000000-0000-0000-0000-' + String(n).padStart(12, '0');

async function setup(db) {
  await bootstrap(sql => db.exec(sql));
  await db.exec(login(1));
  const rows = async (sql, args = []) => (await db.query(sql, args)).rows;
  const [{ id: b }] = await rows("select public.open_business('Synthetic reversal','Main') id");
  const [{ id: s }] = await rows('select id from public.stores where business_id=$1', [b]);
  const [{ id: p }] = await rows("insert into public.products(business_id,name,barcode,price) values($1,'Tea','200',250) returning id", [b]);
  const [{ id: c }] = await rows("insert into public.contacts(business_id,kind,name,phone) values($1,'customer','Buyer','+998900000001') returning id", [b]);
  await rows("select public.adjust_stock($1,$2,$3,10,'Initial')", [b, s, p]);
  await rows('select public.change_shift($1,$2,100,false)', [b, s]);
  const admin = async (sql, args = []) => { await db.exec('reset role'); try { return (await db.query(sql, args)).rows; } finally { await db.exec(login(1)); } };
  const stock = async () => (await rows('select quantity from public.stock'))[0].quantity;
  const sell = async (request, qty) => (await rows("select public.checkout_on_account($1,$2,$3,$4,0,0,0,$5,$6,current_date+5) id", [b, s, request, JSON.stringify([{ product_id: p, quantity: qty }]), qty * 250, c]))[0].id;
  const book = async () => (await rows("select public.debt_book($1,'customer','','all','newest',0,current_date-30,current_date+1) book", [b]))[0].book;
  const entries = () => admin('select kind,amount,payment_method,shift_id is not null as shifted from commerce_private.debt_entries order by created_at,kind');
  return { db, rows, admin, b, s, p, c, stock, sell, book, entries };
}

test('partial credit return reduces the receivable first, then refunds only what was repaid, replays idempotently and keeps tender and drawer correct', async () => {
  const db = new PGlite();
  try {
    const { rows, admin, b, s, p, stock, sell, book } = await setup(db);
    const sale = await sell(id(1), 4); // 1000 UZS on account
    assert.equal(await stock(), '6.000');
    const debt = (await book()).rows[0].id;
    await rows("select public.record_debt_payment($1,$2,$3,400,'Cash in','cash')", [b, id(2), debt]);
    assert.equal((await book()).total, '600');
    assert.equal((await rows('select public.dashboard_cash($1,$2,now()-interval \'1 hour\',now()+interval \'1 hour\') d', [b, s]))[0].d.cash, 500, 'repayment enters the open drawer');

    // plain refund routines still refuse credit sales
    await assert.rejects(rows("select public.partial_return($1,$2,$3,$4,1,'Wrong route')", [b, sale, id(3), p]), /receivable reversal/);

    // 1 of 4 units: value 250 < balance 600, so only the receivable shrinks
    const ret = () => rows("select public.partial_credit_return($1,$2,$3,$4,1,'Damaged','cash') id", [b, sale, id(4), p]);
    const first = await ret();
    assert.deepEqual(await ret(), first, 'same request replays the same return');
    assert.equal(await stock(), '7.000');
    assert.equal((await book()).total, '350');
    assert.deepEqual((await admin("select kind,amount from commerce_private.debt_entries where kind in ('reversal','refund') order by kind")), [{ kind: 'reversal', amount: 250 }]);

    // remaining 3 units: value 750, balance 350 => reverse 350, pay back the 400 already collected
    await rows("select public.partial_credit_return($1,$2,$3,$4,3,'Rest','cash') id", [b, sale, id(5), p]);
    assert.equal(await stock(), '10.000');
    const after = await book();
    assert.equal(after.total, '0');
    assert.equal(after.rows[0].balance, 0);
    assert.equal(after.rows[0].reversed, 600);
    const kinds = await admin("select kind,sum(amount) amount from commerce_private.debt_entries group by kind order by kind");
    assert.deepEqual(kinds, [{ kind: 'opening', amount: '1000' }, { kind: 'refund', amount: '400' }, { kind: 'repayment', amount: '400' }, { kind: 'reversal', amount: '600' }]);
    await assert.rejects(rows("select public.partial_credit_return($1,$2,$3,$4,1,'Too many','cash')", [b, sale, id(6), p]), /exceeds sold quantity/);
    await assert.rejects(rows("select public.record_debt_payment($1,$2,$3,1,'Late','cash')", [b, id(7), debt]), /exceeds balance/);

    // drawer: 100 opening + 400 repayment - 400 refund; credit returns never touch cash/card tender
    assert.equal((await rows('select public.dashboard_cash($1,$2,now()-interval \'1 hour\',now()+interval \'1 hour\') d', [b, s]))[0].d.cash, 100);
    const report = (await rows('select public.sales_report($1,current_date-1,current_date+2) r', [b]))[0].r;
    assert.deepEqual([report.totals.revenue, report.totals.cash, report.totals.card], [0, 0, 0]);
    await rows('select public.change_shift($1,$2,100,true)', [b, s]);
    await db.exec('reset role');
    assert.deepEqual((await db.query('select expected_cash,cash_variance from public.shifts')).rows, [{ expected_cash: 100, cash_variance: 0 }]);
  } finally { await db.close(); }
});

test('full credit-sale return writes off the open balance, restores stock, and enforces permissions and shifts', async () => {
  const db = new PGlite();
  try {
    const { rows, b, s, p, stock, sell, book, entries } = await setup(db);
    const sale = await sell(id(11), 2); // 500 UZS
    assert.equal(await stock(), '8.000');
    await assert.rejects(rows("select public.return_credit_sale($1,$2,$3,'Bad','voucher')", [b, sale, id(12)]), /invalid refund method/);
    await rows("select public.return_credit_sale($1,$2,$3,'Customer changed mind','cash')", [b, sale, id(12)]);
    await rows("select public.return_credit_sale($1,$2,$3,'Customer changed mind','cash')", [b, sale, id(12)]);
    assert.equal(await stock(), '10.000');
    assert.equal((await book()).total, '0');
    assert.deepEqual((await entries()).map(e => e.kind), ['opening', 'reversal']);
    await rows("select public.return_credit_sale($1,$2,$3,'All back','card')",[b,sale,id(12)]).then(
      ()=>assert.fail('different payload must fail'),error=>assert.match(error.message,/request mismatch/));
    await assert.rejects(rows("select public.return_credit_sale($1,$2,$3,'Again','cash')", [b, sale, id(13)]), /already returned/);
    assert.equal(await stock(), '10.000', 'a rejected replay does not restore stock twice');

    // non-credit sales are not routed through the receivable
    await assert.rejects(rows("select public.partial_credit_return($1,$2,$3,$4,1,'x','cash')", [b, gen(), id(14), p]), /not a credit sale/);

    // cash repayment needs an open shift; card does not
    const sale2 = await sell(id(15), 1);
    const debt2 = (await book()).rows.find(r => r.sale_id === sale2).id;
    await rows('select public.change_shift($1,$2,100,true)', [b, s]);
    await assert.rejects(rows("select public.record_debt_payment($1,$2,$3,50,'Cash','cash')", [b, id(16), debt2]), /open shift required/);
    assert.equal((await book()).total, '250', 'rejected cash repayment leaves no trace');
    await rows("select public.record_debt_payment($1,$2,$3,50,'Card','card')", [b, id(17), debt2]);
    assert.equal((await book()).total, '200');

    // another tenant cannot reverse or see this sale
    await db.exec(login(2));
    await assert.rejects(rows("select public.return_credit_sale($1,$2,$3,'Intrusion','cash')", [b, sale2, id(18)]), /permission denied/);
    await assert.rejects(rows("select public.partial_credit_return($1,$2,$3,$4,1,'Intrusion','cash')", [b, sale2, id(19), p]), /permission denied/);
  } finally { await db.close(); }
});

const gen = () => '30000000-0000-0000-0000-000000000000';

test('legacy cash repayment refuses ambiguous drawers; branch-explicit repayment remains idempotent', async () => {
  const db = new PGlite();
  try {
    const { rows, admin, b, s, c, book } = await setup(db);
    await admin("update public.subscriptions set plan='PLUS',paid_until=now()+interval '1 month' where business_id=$1",[b]);
    const [{id: second}] = await admin("insert into public.stores(business_id,name) values($1,'Second') returning id",[b]);
    await rows('select public.change_shift($1,$2,20,false)',[b,second]);
    await rows("select public.write_debt($1,$2,100,'Opening',$3,current_date+1,null)",[b,id(90),c]);
    const debt=(await book()).rows[0].id;
    await assert.rejects(rows("select public.record_debt_payment($1,$2,$3,25,'Cash','cash')",[b,id(91),debt]),/branch required/);
    assert.equal((await book()).total,'100');
    const explicit=()=>rows("select public.repay_debt_at_store($1,$2,$3,$4,25,'Cash','cash') id",[b,s,id(92),debt]);
    assert.deepEqual(await explicit(),await explicit());
    assert.equal((await book()).total,'75');
    const [{shift_id}]=await admin("select shift_id from commerce_private.debt_entries where request_id=$1",[id(92)]);
    const [{id:expected}]=await admin('select id from public.shifts where business_id=$1 and store_id=$2',[b,s]);
    assert.equal(shift_id,expected);
    assert.equal((await admin("select count(*)::int n from commerce_private.debt_entries where request_id=$1",[id(92)]))[0].n,1);
  } finally { await db.close(); }
});
