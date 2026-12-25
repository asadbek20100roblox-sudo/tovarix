#!/usr/bin/env bash
# Run exclusively on a disposable CI runner. No linked or hosted Supabase projects.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
work=$(mktemp -d)
edge=''
cli=(npx --yes supabase@2.122.0)
cleanup() {
  [[ -z "$edge" ]] || kill "$edge" 2>/dev/null || true
  # The unique temporary, unlinked project and its containers are disposable.
  (cd "$work" && "${cli[@]}" stop --no-backup) >/dev/null 2>&1 || true
  rm -rf -- "$work"
}
trap cleanup EXIT
mkdir "$work/supabase"
# App migrations are applied after the real local services start, using the same
# transactional SQL batches as the existing beta and restore tests.
# Explicitly set local ports and leave only the test stack services active.
cat > "$work/supabase/config.toml" <<'TOML'
project_id = "tovarix-product-model-ci"
[api]
port = 54321
[db]
port = 54322
major_version = 17
[db.seed]
enabled = false
[storage]
enabled = true
file_size_limit = "5MiB"
TOML
cd "$work"
"${cli[@]}" start -x realtime,imgproxy,studio,postgres-meta,edge-runtime,logflare,vector,supavisor
# CLI emits only its self-generated local credentials. Never echo or save to artifacts.
"${cli[@]}" status -o json > "$work/status.json"
cd "$root"
node --input-type=module - "$work/status.json" "$work/env" <<'JS'
import fs from 'node:fs';
const [,,status,env]=process.argv;const s=JSON.parse(fs.readFileSync(status,'utf8'));
if(!['http://127.0.0.1:54321','http://localhost:54321'].includes(s.API_URL))throw Error('Non-loopback API');
const db=new URL(s.DB_URL);if(!['127.0.0.1','localhost'].includes(db.hostname)||db.port!=='54322')throw Error('Non-loopback DB');
db.hostname='127.0.0.1';
const v={SUPABASE_URL:'http://127.0.0.1:54321',SUPABASE_ANON_KEY:s.ANON_KEY,SUPABASE_SERVICE_ROLE_KEY:s.SERVICE_ROLE_KEY,TOVARIX_MODEL_TEST_DB:db.href};
for(const x of Object.values(v))if(typeof x!=='string'||!x||/[\s'"$]/.test(x))throw Error('Invalid local env');
fs.writeFileSync(env,Object.entries(v).map(([k,x])=>`export ${k}='${x}'`).join('\n')+'\n',{mode:0o600});
JS
source "$work/env"
node --input-type=module <<'JS'
import pg from 'pg';
import {readdir,readFile} from 'node:fs/promises';
const local=new URL(process.env.TOVARIX_MODEL_TEST_DB);
if(local.hostname!=='127.0.0.1'||local.port!=='54322'||local.pathname!=='/postgres')throw Error('Non-loopback DB');
const db=new pg.Client({connectionString:local.href});await db.connect();
try{
 const {rows:[schema]}=await db.query("select to_regclass('public.businesses') as businesses,to_regclass('storage.objects') as objects,to_regclass('storage.buckets') as buckets");
 if(schema.businesses||!schema.objects||!schema.buckets)throw Error('Expected empty local app schema and actual Storage tables');
 for(const name of (await readdir('supabase/migrations')).filter(x=>x.endsWith('.sql')).sort()){
  console.log('Applying transactional migration',name);
  await db.query(await readFile('supabase/migrations/'+name,'utf8'));
 }
 await db.query("notify pgrst, 'reload schema'");
}finally{await db.end()}
// Wait until the real REST schema includes our migration, not merely until TCP opens.
for(let n=0;n<60;n++){
 const k=process.env.SUPABASE_SERVICE_ROLE_KEY;
 try{const r=await fetch(process.env.SUPABASE_URL+'/rest/v1/products?select=id&limit=0',{headers:{apikey:k,Authorization:'Bearer '+k}});if(r.ok)process.exit(0)}catch{}
 await new Promise(r=>setTimeout(r,500));
}
throw Error('PostgREST schema did not reload after transactional migrations');
JS
deno run --allow-env --allow-net=127.0.0.1:54321,0.0.0.0:8000 supabase/functions/product-model/index.ts & edge=$!
node --input-type=module <<'JS'
for(let n=0;n<120;n++){try{if((await fetch('http://127.0.0.1:8000')).status===401)process.exit(0)}catch{}await new Promise(r=>setTimeout(r,500))}
throw Error('Local Edge handler did not start');
JS
timeout --kill-after=10s 180s node --test --test-reporter=tap tests/integration/product-model-storage.mjs
