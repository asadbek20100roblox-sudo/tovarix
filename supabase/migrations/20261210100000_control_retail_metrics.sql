-- Index the time window used by the platform-wide sales rollup.
create index if not exists sales_platform_date on public.sales (created_at desc);

create or replace function commerce_private.control_integration_health()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  v_sale_count bigint;
  v_gross numeric;
  v_from timestamptz := (((statement_timestamp() at time zone 'Asia/Tashkent')::date - 6)::timestamp at time zone 'Asia/Tashkent');
  v_until timestamptz := ((((statement_timestamp() at time zone 'Asia/Tashkent')::date + 1)::timestamp) at time zone 'Asia/Tashkent');
begin
  if not commerce_private.is_super_admin() then
    raise exception 'permission denied' using errcode='42501';
  end if;

  select count(*), coalesce(sum(total), 0)
    into v_sale_count, v_gross
    from public.sales
    where created_at >= v_from and created_at < v_until;

  return jsonb_build_object(
    'observed_at', statement_timestamp(),
    'sales_from', v_from,
    'sales_until', v_until,
    'sales_count', v_sale_count,
    'gross_sales_uzs', v_gross::text,
    'telegram_pending', (select count(*) from commerce_private.telegram_outbox where status='pending'),
    'telegram_uncertain', (select count(*) from commerce_private.telegram_outbox where status='uncertain'
      or (status='sending' and created_at<now()-interval '5 minutes')),
    'backup_status', 'unreported'
  );
end
$$;
