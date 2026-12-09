import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
import { readBoundedBody } from '../payment-webhook/body.ts';

Deno.serve(async request => {
  const origin = request.headers.get('Origin');
  const controlOrigins = (Deno.env.get('TOVARIX_SHOP_CONTROL_ORIGINS') ?? 'https://tovarix-cloud-control-midpl2lgj-pixel-forge-d3e8.vercel.app').split(',').map(value => value.trim()).filter(Boolean);
  const headers = new Headers({ 'Cache-Control': 'no-store', 'Vary': 'Origin' });
  if (origin && !controlOrigins.includes(origin)) return new Response(null, { status: 403, headers });
  if (origin) {
    headers.set('Access-Control-Allow-Origin',origin);
    headers.set('Access-Control-Allow-Headers','authorization, apikey, content-type, x-client-info');
    headers.set('Access-Control-Allow-Methods','POST, OPTIONS');
  }
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  const reply = (status: number, code: string) => Response.json({ code }, { status, headers });
  if (request.method !== 'POST') return reply(405,'method');
  const authorization = request.headers.get('Authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) return reply(401,'access');
  const url = Deno.env.get('SUPABASE_URL');
  const pub = Deno.env.get('SUPABASE_ANON_KEY');
  const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const landing = Deno.env.get('TOVARIX_SHOP_INVITE_ORIGIN') ?? 'https://tovarix-cloud-i918k0bxs-pixel-forge-d3e8.vercel.app';
  if (!url || !pub || !secret || !landing) return reply(503,'configuration');
  try {
    const callback = new URL(landing);
    if (callback.origin !== landing || (callback.protocol !== 'https:' && callback.hostname !== '127.0.0.1')) return reply(503,'configuration');
    const raw = await readBoundedBody(request,4096);
    if (!raw) return reply(400,'fields');
    let input;
    try { input = JSON.parse(raw); } catch { return reply(400,'fields'); }
    const id = input?.id;
    if (typeof id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)
        || !['create','resend'].includes(input.action) || (input.action === 'create' && (!input.shop || typeof input.shop !== 'object'))) return reply(400,'fields');
    const options = { auth: { persistSession:false,autoRefreshToken:false },
      global: { fetch: (resource: RequestInfo | URL, init?: RequestInit) =>
        fetch(resource,{...init,signal:AbortSignal.timeout(12000)}) } };
    const caller = createClient(url,pub,{...options,global:{...options.global,headers:{Authorization:authorization}}});
    const { data: identity,error: authError } = await caller.auth.getUser(authorization.slice(7));
    if (authError || !identity.user) return reply(401,'access');
    const hex = (bytes: Uint8Array) => Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
    const proof = hex(crypto.getRandomValues(new Uint8Array(32)));
    const digest = hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(proof))));
    const { data: pending,error } = await caller.rpc('control_shop_invite_prepare',{
      p_id:id,p_proof_digest:digest,p_shop:input.action==='create'?input.shop:null,
    });
    if (error || !pending) {
      switch (error?.code) {
        case '42501': return reply(403,'access');
        case '23505': return reply(409,'duplicate');
        case 'P0001': return reply(429,'retry');
        case '22023': return reply(400,'fields');
        default: return reply(503,'unavailable');
      }
    }
    if (!pending.dispatch) return reply(200,'existing');
    callback.searchParams.set('shop-invite',id);
    const admin = createClient(url,secret,options);
    let owner: string | null = null;
    try {
      if (pending.recovery_owner) {
        const authentication = createClient(url,pub,options);
        const reset = await authentication.auth.resetPasswordForEmail(pending.email,{redirectTo:callback.href});
        if (!reset.error) owner = pending.recovery_owner;
      } else {
        const sent = await admin.auth.admin.inviteUserByEmail(pending.email,{
          redirectTo:callback.href,data:{tovarix_control_invite_proof:proof},
        });
        owner = sent.error ? null : (sent.data.user?.id ?? null);
      }
    } catch { /* Keep a retryable delivery record. */ }
    const recorded = await admin.rpc('control_shop_invite_result',{p_id:id,p_attempt:pending.attempt,p_digest:digest,p_owner:owner});
    if (recorded.error || recorded.data !== true) return reply(503,'unavailable');
    return owner ? reply(200,'sent') : reply(502,'delivery');
  } catch {
    return reply(503,'unavailable');
  }
});
