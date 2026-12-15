-- GoTrue's Admin invite inserts auth.users before it records invited_at.
-- Permit only a server-issued, short-lived, single-use proof bound to the mailbox.
create table commerce_private.control_invite_permits (
  email text primary key check (email = pg_catalog.lower(pg_catalog.btrim(email)) and email <> ''),
  proof_digest bytea not null check (pg_catalog.octet_length(proof_digest) = 32),
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (expires_at > issued_at and expires_at <= issued_at + interval '5 minutes')
);
alter table commerce_private.control_invite_permits enable row level security;
revoke all on commerce_private.control_invite_permits from public, anon, authenticated, service_role;

create or replace function commerce_private.require_auth_invitation()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  proof text := new.raw_user_meta_data->>'tovarix_control_invite_proof';
begin
  new.raw_user_meta_data := new.raw_user_meta_data - 'tovarix_control_invite_proof';
  if new.invited_at is not null or commerce_private.registration_open() then
    return new;
  end if;
  if proof ~ '^[0-9a-f]{64}$' then
    delete from commerce_private.control_invite_permits
    where email = pg_catalog.lower(new.email)
      and expires_at > pg_catalog.clock_timestamp()
      and proof_digest = pg_catalog.sha256(pg_catalog.convert_to(proof, 'UTF8'));
    if found then return new; end if;
  end if;
  raise exception 'Registration is by invitation only' using errcode='42501';
end
$$;
