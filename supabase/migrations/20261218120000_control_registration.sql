-- Independent of wallet, directory and trial changes. Explicit desired state, never invert on retry.
create function public.control_registration(p_enabled boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare current_mode boolean;
begin
 if not coalesce(commerce_private.is_super_admin(),false) then
   raise exception 'permission denied' using errcode='42501';
 end if;
 if p_enabled is null then raise exception 'mode required'; end if;
 select public_signup_enabled into strict current_mode from commerce_private.platform_settings where singleton for update;
 if current_mode is distinct from p_enabled then
   update commerce_private.platform_settings set public_signup_enabled=p_enabled where singleton;
   insert into commerce_private.platform_audit(actor,action,detail)
   values(auth.uid(),'control.registration',jsonb_build_object('before',current_mode,'after',p_enabled));
 end if;
 return commerce_private.registration_open();
end $$;
revoke all on function public.control_registration(boolean) from public,anon;
grant execute on function public.control_registration(boolean) to authenticated;
