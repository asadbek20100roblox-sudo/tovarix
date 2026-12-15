select jsonb_build_object(
  'businesses',(select count(*) from public.businesses),
  'sales',(select count(*) from public.sales),
  'revenue',(select coalesce(sum(total),0) from public.sales),
  'sale_cash',(select coalesce(sum(cash),0) from public.sales),
  'sale_card',(select coalesce(sum(card),0) from public.sales),
  'cost_snapshot',(select coalesce(sum(cost),0) from public.sales),
  'stock_quantity',(select coalesce(sum(quantity),0) from public.stock),
  'purchase_total',(select coalesce(sum(total_uzs),0) from public.purchases),
  'expense_total',(select coalesce(sum(amount),0) from public.expenses),
  'customer_open',(select coalesce(sum(case when e.kind='opening' then e.amount
      when e.kind in ('repayment','reversal') then -e.amount else 0 end),0)
    from commerce_private.debt_entries e join commerce_private.customer_debts d on d.id=e.debt_id and d.business_id=e.business_id
    join public.contacts c on c.id=d.customer_id and c.business_id=d.business_id where c.kind='customer'),
  'supplier_open',(select coalesce(sum(case when e.kind='opening' then e.amount
      when e.kind in ('repayment','reversal') then -e.amount else 0 end),0)
    from commerce_private.debt_entries e join commerce_private.customer_debts d on d.id=e.debt_id and d.business_id=e.business_id
    join public.contacts c on c.id=d.customer_id and c.business_id=d.business_id where c.kind='supplier')
);
