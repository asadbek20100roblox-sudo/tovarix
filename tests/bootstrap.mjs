import { readFile, readdir } from 'node:fs/promises';

export const user = index => '00000000-0000-0000-0000-00000000000' + index;
export const login = index => `set role authenticated; set request.jwt.claim.sub = '${user(index)}'`;

export async function bootstrap(execute, until) {
  await execute(`
    do $$ begin
      if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if;
      if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
      if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role; end if;
    end $$;
    create schema auth;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,encrypted_password text,invited_at timestamptz,raw_user_meta_data jsonb,created_at timestamptz,updated_at timestamptz,banned_until timestamptz,last_sign_in_at timestamptz);
    create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id));
    create function auth.uid() returns uuid language sql stable as
      'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
    create function auth.jwt() returns jsonb language sql stable as
      'select coalesce(nullif(current_setting(''request.jwt.claims'',true),''''),''{}'')::jsonb';
    grant usage on schema auth to authenticated;
    insert into auth.users(id,email_confirmed_at) values ('${user(1)}',now()), ('${user(2)}',null), ('${user(3)}',null), ('${user(4)}',null);
  `);
  await migrate(execute, { until });
}

export async function migrate(execute, { after = '', until = '99999999999999' } = {}) {
  for (const name of (await readdir('supabase/migrations')).sort()) {
    const version = name.slice(0, 14);
    if (version > after && version <= until) {
      await execute(await readFile('supabase/migrations/' + name, 'utf8'));
    }
  }
}
