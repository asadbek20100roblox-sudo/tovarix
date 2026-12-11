import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const cookie = '__Host-tovarix-control';
const lifetime = 7 * 24 * 60 * 60;
const bodyLimit = 8192;

function readKey(env) {
  const value = env.CONTROL_DEVICE_SEAL_KEY ?? '';
  return /^[a-fA-F0-9]{64}$/.test(value) ? Buffer.from(value, 'hex') : null;
}

function unpack(req, key, origin) {
  try {
    const tag = (req.headers.cookie ?? '').split(';').map(item => item.trim()).find(item => item.startsWith(cookie+'='));
    if (!tag || tag.length > 3900) return null;
    const [iv, body, mac] = tag.slice(cookie.length+1).split('.').map(part => Buffer.from(part,'base64url'));
    if (iv.length !== 12 || mac.length !== 16) return null;
    const decipher = createDecipheriv('aes-256-gcm',key,iv);
    decipher.setAAD(Buffer.from(origin));
    decipher.setAuthTag(mac);
    const value = JSON.parse(Buffer.concat([decipher.update(body),decipher.final()]));
    return value.deadline > Date.now() ? value : null;
  } catch { return null; }
}

function pack(value, key, origin) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm',key,iv);
  cipher.setAAD(Buffer.from(origin));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value)),cipher.final()]);
  return [iv,encrypted,cipher.getAuthTag()].map(part => part.toString('base64url')).join('.');
}

function credentials(source) {
  const { access_token, refresh_token, expires_at } = source ?? {};
  if (typeof access_token !== 'string' || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(access_token) ||
      typeof refresh_token !== 'string' || !/^[\w-]{10,512}$/.test(refresh_token) || !Number.isSafeInteger(expires_at)) return null;
  try {
    const claims = JSON.parse(Buffer.from(access_token.split('.')[1], 'base64url'));
    if (claims.aal !== 'aal2' || typeof claims.session_id !== 'string' || typeof claims.sub !== 'string' ||
        !Number.isSafeInteger(claims.exp) || claims.exp <= Date.now()/1000) return null;
    return { access_token, refresh_token, expires_at:claims.exp, identity: claims.session_id, user: {id:claims.sub} };
  } catch { return null; }
}

async function body(req) {
  if (Number(req.headers['content-length']) > bodyLimit) return null;
  if (req.body !== undefined) {
    const raw = typeof req.body === 'string' || Buffer.isBuffer(req.body) ? req.body : JSON.stringify(req.body);
    return raw && Buffer.byteLength(raw) <= bodyLimit ? JSON.parse(String(raw)) : null;
  }
  let bytes = 0;
  const chunks = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > bodyLimit) return null;
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function createDeviceHandler(env, fetcher = fetch) {
  return async (req, res) => {
    res.setHeader('Cache-Control','no-store, private');
    res.setHeader('X-Content-Type-Options','nosniff');
    const send = (status, value) => {
      res.statusCode = status;
      if (value === undefined) { res.end(); return; }
      res.setHeader('Content-Type','application/json');
      res.end(JSON.stringify(value));
    };
    const key = readKey(env);
    const backend = env.CONTROL_SUPABASE_URL;
    const publishable = env.CONTROL_SUPABASE_PUBLISHABLE_KEY;
    const origin = env.CONTROL_DEVICE_ORIGIN || (env.VERCEL_URL ? 'https://'+env.VERCEL_URL : '');
    if (!key || !/^https:\/\/[a-z0-9.-]+$/.test(origin) ||
        !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(backend ?? '') ||
        !/^sb_publishable_[\w-]+$/.test(publishable ?? '')) return send(503);
    if (req.headers.host !== new URL(origin).host || req.headers['x-tovarix-control'] !== '1' ||
        (req.headers.origin && req.headers.origin !== origin) ||
        (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) return send(403);

    const set = (value,maxAge) => res.setHeader('Set-Cookie',
      cookie+'='+value+'; Path=/; Max-Age='+maxAge+'; Secure; HttpOnly; SameSite=Strict');
    if (req.method === 'DELETE') {
      if (req.headers.origin !== origin) return send(403);
      set('',0);
      return send(204);
    }

    const scope = origin + '|' + backend;
    const previous = unpack(req,key,scope);
    if (req.method === 'GET') return previous ? send(200,previous.session) : send(204);
    if (req.method !== 'POST') return send(405);
    if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') return send(403);
    try {
      const { session: source, enable } = await body(req) ?? {};
      const session = credentials(source);
      if (!session || (previous ? previous.identity !== session.identity : enable !== true)) return send(403);
      const checked = await fetcher(backend+'/rest/v1/rpc/control_platform',{
        method:'POST',headers:{apikey:publishable,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
        body:JSON.stringify({p_area:'flags'}),signal:AbortSignal.timeout(8000),
      });
      if (!checked.ok) return send(checked.status >= 500 ? 503 : 403);
      const {identity,...tokens} = session;
      const deadline = previous?.deadline ?? Date.now() + lifetime*1000;
      const encoded = pack({deadline,identity,session:{...tokens,token_type:'bearer'}},key,scope);
      if (encoded.length > 3700) return send(413);
      set(encoded,Math.max(1,Math.floor((deadline-Date.now())/1000)));
      return send(204);
    } catch { return send(503); }
  };
}

export default createDeviceHandler(process.env);
