import pg from 'pg';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {createHmac} from 'node:crypto';
// Deliberately fixed to this loopback disposable DB. No remote URL is accepted.
const db=new pg.Client({connectionString:'postgresql://postgres:local-beta-only@127.0.0.1:55433/postgres'});
await db.connect();
try{
 if(process.argv[2]==='init'){
  await db.query(`create schema auth;
   create extension if not exists pgcrypto;
   create role anon; create role authenticated; create role service_role;
   grant usage on schema auth to anon,authenticated,service_role;
   create function auth.jwt() returns jsonb language sql stable as
    'select coalesce(nullif(current_setting(''request.jwt.claims'',true),''''),''{}'')::jsonb';
   create function auth.uid() returns uuid language sql stable as
    'select (auth.jwt()->>''sub'')::uuid';`);
 }else if(process.argv[2]==='migrate'){
  if((await db.query("select to_regclass('public.businesses') found")).rows[0].found)throw new Error('Refusing to migrate a nonempty test database');
  for(const name of (await readdir('supabase/migrations')).sort())await db.query(await readFile('supabase/migrations/'+name,'utf8'));
  // ONLY the loopback test gate opens. Hosted flags are never accessed.
  await db.query('update commerce_private.platform_settings set public_signup_enabled=true');
  await db.query("notify pgrst, 'reload schema'");
  const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const jwt=role=>{
   const body=encode({alg:'HS256',typ:'JWT'})+'.'+encode({role,iss:'supabase',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+86400});
   return body+'.'+createHmac('sha256','local-only-jwt-secret-never-use-for-hosted-projects-2026').update(body).digest('base64url');
  };
  const key=jwt('anon');
  await writeFile('dist/tovarix-config.json',JSON.stringify({url:'http://127.0.0.1:54321',publishableKey:key}));
  await writeFile(process.env.TOVARIX_TEST_EDGE_ENV,`SUPABASE_URL=http://127.0.0.1:54321\nSUPABASE_ANON_KEY=${key}\nSUPABASE_SERVICE_ROLE_KEY=${jwt('service_role')}\nTOVARIX_ALLOWED_ORIGINS=http://127.0.0.1:4173\n`,{mode:0o600});
  await writeFile('/tmp/tovarix-beta-env.sh',`export VITE_SUPABASE_URL=http://127.0.0.1:54321\nexport VITE_SUPABASE_PUBLISHABLE_KEY=${key}\nexport TOVARIX_TEST_WEB=http://127.0.0.1:4173\nexport TOVARIX_TEST_MAIL=http://127.0.0.1:54324\n`);
 }else if(process.argv[2]==='preview-signup'){
  await db.query('update commerce_private.platform_settings set public_signup_enabled=false,preview_self_signup=true where singleton');
 }else throw new Error('Use init, migrate or preview-signup');
}finally{await db.end();}
