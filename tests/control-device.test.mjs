import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import test from 'node:test';
import { createDeviceHandler } from '../api/control-device.mjs';

const origin = 'https://control.example.test';
const env = {
  CONTROL_DEVICE_ORIGIN: origin,
  CONTROL_DEVICE_SEAL_KEY: 'ab'.repeat(32),
  CONTROL_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
  CONTROL_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic',
};
const makeSession = (aal = 'aal2', id = 'synthetic-session') => {
  const expires_at = Math.floor(Date.now()/1000)+600;
  const payload = Buffer.from(JSON.stringify({aal,session_id:id,sub:'synthetic-admin',exp:expires_at})).toString('base64url');
  return { expires_at,access_token:'header.'+payload+'.signature',refresh_token:'synthetic_refresh_only' };
};

async function request(handler, method, {value, cookie, source=origin, site='same-origin'}={}) {
  const req = Readable.from(value ? [Buffer.from(JSON.stringify(value))] : []);
  Object.assign(req,{method,headers:{host:new URL(origin).host,origin:source,'x-tovarix-control':'1',
    'content-type':'application/json','sec-fetch-site':site,cookie}});
  const headers = {};
  const result = {};
  await handler(req,{
    setHeader:(key,value)=>{headers[key]=value;},
    set statusCode(status){result.status=status;},
    end:data=>{result.data=data?JSON.parse(data):undefined;},
  });
  return {...result,headers};
}

test('only a current AAL2 admin can opt in, tokens are sealed and sign-out expires the cookie', async () => {
  let calls = 0;
  const handler = createDeviceHandler(env, async (url,options) => {
    calls++;
    assert.equal(url,env.CONTROL_SUPABASE_URL+'/rest/v1/rpc/control_platform');
    assert.equal(JSON.parse(options.body).p_area,'flags');
    return new Response(null,{status:200});
  });
  assert.equal((await request(handler,'POST',{value:{enable:true,session:makeSession('aal1')}})).status,403);
  assert.equal(calls,0);
  const session=makeSession();
  const created=await request(handler,'POST',{value:{session,enable:true}});
  assert.equal(created.status,204);
  assert.match(created.headers['Set-Cookie'],/^__Host-tovarix-control=.*Path=\/; Max-Age=\d+; Secure; HttpOnly; SameSite=Strict$/);
  assert.ok(!created.headers['Set-Cookie'].includes(session.refresh_token));
  const cookie=created.headers['Set-Cookie'].split(';')[0];
  const retrieved=await request(handler,'GET',{cookie});
  assert.equal(retrieved.data.access_token,session.access_token);
  assert.equal(retrieved.data.user.id,'synthetic-admin');
  assert.match(retrieved.headers['Cache-Control'],/no-store/);
  assert.equal((await request(handler,'POST',{cookie,value:{session:makeSession('aal2','different-session')}})).status,403);
  assert.equal((await request(handler,'GET',{cookie,source:'https://foreign.example.test',site:'cross-site'})).status,403);
  const corrupt=cookie.replace(/=(.)/,(_,char)=>'='+(char==='A'?'B':'A'));
  assert.equal((await request(handler,'GET',{cookie:corrupt})).status,204);
  const ended=await request(handler,'DELETE',{cookie});
  assert.match(ended.headers['Set-Cookie'],/Max-Age=0/);
});

test('broker fails closed when the active administrator role is revoked or configuration is absent', async () => {
  const session=makeSession();
  const denied=createDeviceHandler(env,async()=>new Response(null,{status:403}));
  const rejected=await request(denied,'POST',{value:{enable:true,session}});
  assert.equal(rejected.status,403);
  assert.equal(rejected.headers['Set-Cookie'],undefined);
  assert.equal((await request(createDeviceHandler({}),'GET')).status,503);
});
