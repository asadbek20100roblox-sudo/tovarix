-- Synthetic local-only fixture. This file is consumed by scripts/restore-drill.sh.
\set ON_ERROR_STOP on
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select public.open_business('Restore drill store', 'Main') as business \gset
select id as store from public.stores where business_id=:'business' \gset
insert into public.products(business_id,name,barcode,price,cost)
values (:'business','Synthetic tea','RESTORE-001',5000,3000) returning id as product \gset
select public.adjust_stock(:'business',:'store',:'product',3,'Synthetic opening') ;
select public.change_shift(:'business',:'store',0,false);
select public.checkout(:'business',:'store','91000000-0000-0000-0000-000000000001',
  format('[{"product_id":"%s","quantity":1}]',:'product')::jsonb,3000,2000,0,5000);

reset role;
update public.subscriptions set plan='START',paid_until=now()+interval '1 month' where business_id=:'business';
set role authenticated;
insert into public.contacts(business_id,kind,name)
values (:'business','customer','Synthetic customer') returning id as customer \gset
select public.checkout_on_account(:'business',:'store','91000000-0000-0000-0000-000000000002',
  format('[{"product_id":"%s","quantity":1}]',:'product')::jsonb,0,0,0,5000,:'customer',current_date+7);
reset role;
select id as debt from commerce_private.customer_debts where business_id=:'business' limit 1 \gset
set role authenticated;
select public.repay_debt_at_store(:'business',:'store','91000000-0000-0000-0000-000000000003',
  :'debt',1000,'Synthetic partial repayment','cash');
select public.create_debt_supplier(:'business','Synthetic supplier') as supplier \gset
select public.purchase_on_account(:'business',:'store','91000000-0000-0000-0000-000000000004',
  :'supplier','RESTORE-PO',format('[{"product_id":"%s","quantity":1,"total":1000}]',:'product')::jsonb,current_date+7);
select public.expense_paid(:'business',:'store','91000000-0000-0000-0000-000000000005',
  250,'Synthetic expense','cash');
