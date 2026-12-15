create function commerce_private.control_integration_health()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not commerce_private.is_super_admin() then raise exception 'permission denied' using errcode='42501'; end if;
  return jsonb_build_object('observed_at',statement_timestamp(),
    'telegram_pending',(select count(*) from commerce_private.telegram_outbox where status='pending'),
    'telegram_uncertain',(select count(*) from commerce_private.telegram_outbox where status='uncertain'
      or (status='sending' and created_at<now()-interval '5 minutes')),
    'backup_status','unreported');
end
$$;
create function public.control_integration_health()
returns jsonb language sql stable security invoker set search_path='' as $$
  select commerce_private.control_integration_health()
$$;
revoke all on function public.control_integration_health(),commerce_private.control_integration_health() from public,anon;
grant execute on function public.control_integration_health(),commerce_private.control_integration_health() to authenticated;
