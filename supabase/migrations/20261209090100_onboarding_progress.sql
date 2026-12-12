create function commerce_private.onboarding_progress(p_business uuid,p_store uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare b public.businesses;
begin
  select * into b from public.businesses where id=p_business and owner_id=auth.uid();
  if not found or not exists(select 1 from public.stores where id=p_store and business_id=p_business) then
    raise exception 'permission denied' using errcode='42501';
  end if;
  return jsonb_build_object(
    'email',exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null),
    'branch',true,
    'category',b.business_type<>'other',
    'catalog',exists(select 1 from public.products where business_id=p_business),
    'staff',exists(select 1 from public.members where business_id=p_business and blocked_at is null),
    'register',b.register_name is not null,
    'telegram',exists(select 1 from commerce_private.telegram_accounts where business_id=p_business and owner_id=auth.uid() and enabled),
    'first_sale',exists(select 1 from public.sales where business_id=p_business and store_id=p_store));
end
$$;
create function public.onboarding_progress(p_business uuid,p_store uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select commerce_private.onboarding_progress(p_business,p_store)
$$;
revoke all on function public.onboarding_progress(uuid,uuid),commerce_private.onboarding_progress(uuid,uuid) from public,anon;
grant execute on function public.onboarding_progress(uuid,uuid),commerce_private.onboarding_progress(uuid,uuid) to authenticated;
