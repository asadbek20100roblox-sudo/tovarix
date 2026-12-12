create table commerce_private.privacy_events (
  id bigint generated always as identity primary key,
  account_id uuid not null references auth.users(id) on delete cascade,
  analytics boolean not null,
  marketing boolean not null,
  created_at timestamptz not null default now()
);
create index privacy_events_account on commerce_private.privacy_events(account_id, id desc);

create table commerce_private.account_deletion_requests (
  account_id uuid primary key references auth.users(id) on delete cascade,
  id uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);

alter table commerce_private.privacy_events enable row level security;
alter table commerce_private.account_deletion_requests enable row level security;
revoke all on commerce_private.privacy_events, commerce_private.account_deletion_requests from public, anon, authenticated;
revoke all on sequence commerce_private.privacy_events_id_seq from public, anon, authenticated;

create function public.privacy_account(p_action text, p_account uuid, p_analytics boolean default null, p_marketing boolean default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  account_id uuid := auth.uid();
  session_claim text := auth.jwt()->>'session_id';
  previous_analytics boolean;
  previous_marketing boolean;
  result jsonb;
begin
  if account_id is null or p_account is distinct from account_id or session_claim is null
    or session_claim !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'session required' using errcode = '42501';
  end if;
  if not exists (
    select 1 from auth.sessions s join auth.users u on u.id = s.user_id
    where s.id = session_claim::uuid and s.user_id = account_id
      and (u.banned_until is null or u.banned_until <= now())
  ) then
    raise exception 'session required' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('read', 'set_preferences', 'request_deletion', 'export')
    or (p_action = 'set_preferences' and (p_analytics is null or p_marketing is null))
    or (p_action <> 'set_preferences' and (p_analytics is not null or p_marketing is not null)) then
    raise exception 'invalid privacy request' using errcode = '22023';
  end if;

  if p_action = 'set_preferences' then
    -- Serialize preference changes for this account so simultaneous retries share one event.
    perform pg_advisory_xact_lock(hashtextextended('tovarix:privacy:' || account_id::text, 0));
    select e.analytics, e.marketing into previous_analytics, previous_marketing
      from commerce_private.privacy_events e where e.account_id = p_account order by e.id desc limit 1;
    if (previous_analytics, previous_marketing) is distinct from (p_analytics, p_marketing) then
      insert into commerce_private.privacy_events(account_id, analytics, marketing)
        values (p_account, p_analytics, p_marketing);
    end if;
  elsif p_action = 'request_deletion' then
    insert into commerce_private.account_deletion_requests(account_id) values (p_account)
      on conflict do nothing;
  end if;

  select jsonb_build_object(
    'analytics', coalesce(e.analytics, false), 'marketing', coalesce(e.marketing, false),
    'deletion', (select jsonb_build_object('id', d.id, 'created_at', d.created_at)
      from commerce_private.account_deletion_requests d where d.account_id = p_account),
    'history', (select coalesce(jsonb_agg(to_jsonb(h) order by h.id desc), '[]')
      from (select id, analytics, marketing, created_at from commerce_private.privacy_events
        where privacy_events.account_id = p_account order by id desc
        limit (case when p_action = 'export' then null else 50 end)) h)
  ) || case when p_action = 'export'
    then jsonb_build_object('account', jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at))
    else '{}'::jsonb end
  into result from auth.users u
  left join lateral (
    select analytics, marketing from commerce_private.privacy_events e
    where e.account_id = p_account order by e.id desc limit 1
  ) e on true
  where u.id = p_account;
  return result;
end
$$;
revoke all on function public.privacy_account(text, uuid, boolean, boolean) from public, anon;
grant execute on function public.privacy_account(text, uuid, boolean, boolean) to authenticated;
