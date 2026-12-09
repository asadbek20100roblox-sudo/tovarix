-- Only the Edge handler can record a rejection after a bounded alias attempt.
create function public.control_password_rejected(p_alias text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  insert into commerce_private.platform_audit(actor,action)
    select a.user_id,'control.password.rejected'
    from commerce_private.platform_admins a
    join commerce_private.control_login_limits l on l.user_id=a.user_id
    where a.login_alias=p_alias and a.role='SUPER_ADMIN'
      and l.window_start=date_bin(interval '5 minutes',now(),timestamptz '2026-01-01 00:00:00+00');
  return found;
end $$;
revoke all on function public.control_password_rejected(text) from public,anon,authenticated;
grant execute on function public.control_password_rejected(text) to service_role;
