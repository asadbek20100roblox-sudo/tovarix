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
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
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
    'deletion', (select jsonb_build_object('id', d.id, 'created_at', d.created_at, 'reviewed_at', d.reviewed_at)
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

create function public.control_privacy_requests(p_review uuid default null, p_offset integer default 0)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not commerce_private.is_super_admin() then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  if p_offset is null or p_offset < 0 then
    raise exception 'invalid offset' using errcode = '22023';
  end if;
  if p_review is not null then
    update commerce_private.account_deletion_requests set reviewed_at = now()
      where id = p_review and reviewed_at is null;
    if found then
      insert into commerce_private.platform_audit(actor, action, detail)
        values (auth.uid(), 'privacy.deletion.reviewed', jsonb_build_object('request', p_review));
    elsif not exists (select 1 from commerce_private.account_deletion_requests where id = p_review) then
      raise exception 'request unavailable' using errcode = '22023';
    end if;
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc, r.id desc), '[]')
    from (select id, account_id, created_at, reviewed_at from commerce_private.account_deletion_requests
      order by created_at desc, id desc limit 26 offset p_offset) r);
end
$$;
revoke all on function public.control_privacy_requests(uuid, integer) from public, anon;
grant execute on function public.control_privacy_requests(uuid, integer) to authenticated;

create table commerce_private.legal_draft_revisions (
  id bigint generated always as identity primary key,
  document text not null check (document in ('privacy','terms','cookies','refunds','subscriptions','acceptable-use',
    'disclaimer','copyright','retention','security','offer','contacts','dpa','subprocessors','ai')),
  language text not null check (language in ('uz','ru','en')),
  body text not null check (char_length(btrim(body)) between 1 and 20000),
  created_at timestamptz not null default now()
);
create index legal_draft_revisions_document on commerce_private.legal_draft_revisions(document, language, id desc);
alter table commerce_private.legal_draft_revisions enable row level security;
revoke all on commerce_private.legal_draft_revisions from public, anon, authenticated;
revoke all on sequence commerce_private.legal_draft_revisions_id_seq from public, anon, authenticated;

create function public.control_legal_drafts(p_document text, p_language text, p_body text default null, p_offset integer default 0)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  revision_id bigint;
begin
  if not commerce_private.is_super_admin() then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  if p_offset is null or p_offset < 0 or p_document is null or p_language is null
    or p_document not in ('privacy','terms','cookies','refunds','subscriptions','acceptable-use',
       'disclaimer','copyright','retention','security','offer','contacts','dpa','subprocessors','ai')
    or p_language not in ('uz','ru','en') then
    raise exception 'invalid document options' using errcode = '22023';
  end if;
  if p_body is not null then
    insert into commerce_private.legal_draft_revisions(document, language, body)
      values (p_document, p_language, p_body) returning id into revision_id;
    insert into commerce_private.platform_audit(actor, action, detail) values (
      auth.uid(), 'legal.draft.created', jsonb_build_object('revision', revision_id, 'document', p_document, 'language', p_language)
    );
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(r) order by r.id desc), '[]')
    from (select id, body, created_at from commerce_private.legal_draft_revisions
      where document = p_document and language = p_language order by id desc limit 11 offset p_offset) r);
end
$$;
revoke all on function public.control_legal_drafts(text, text, text, integer) from public, anon;
grant execute on function public.control_legal_drafts(text, text, text, integer) to authenticated;
