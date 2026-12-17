import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
import { deliver, matchesTelegramSecret, readPairing } from './protocol.ts';

type Notice = { id: string; chat_id: number; event: string; detail: Record<string, unknown> };
const titles: Record<string, string> = {
  daily: 'Kunlik savdo hisoboti', weekly: 'Haftalik savdo hisoboti', low_stock: 'Omborda mahsulot kam qoldi',
  shift: 'Kassa smenasi yopildi', discount: 'Chegirma qo‘llandi', refund: 'Savdo qaytarildi', debt: 'Yangi mijoz qarzi',
};

function message(notice: Notice) {
  const { event, detail } = notice;
  const amount = (value: unknown) => typeof value === 'number' && Number.isFinite(value)
    ? new Intl.NumberFormat('uz').format(value) : '—';
  const title = 'TOVARIX · ' + (titles[event] ?? 'Bildirishnoma');
  if (event === 'daily' || event === 'weekly') {
    return title + '\nDavr oxiri: ' + detail.day + '\nSavdolar: ' + amount(detail.count) + '\nTushum: ' + amount(detail.revenue) + ' UZS';
  }
  if (event === 'low_stock') return title + '\nQoldiq: ' + amount(detail.quantity);
  if (event === 'shift') return title + '\nYopilish: ' + amount(detail.closing) + ' UZS';
  return typeof detail.amount === 'number' ? title + '\nSumma: ' + amount(detail.amount) + ' UZS' : title;
}

async function boundedJson(request: Request) {
  const stream = request.body?.getReader();
  if (!stream) return null;
  const decoder = new TextDecoder();
  let size = 0, body = '';
  try {
    for (;;) {
      const chunk = await stream.read();
      if (chunk.done) return JSON.parse(body + decoder.decode());
      size += chunk.value.byteLength;
      if (size > 16_384) { await stream.cancel(); return null; }
      body += decoder.decode(chunk.value, { stream: true });
    }
  } finally { stream.releaseLock(); }
}

Deno.serve(async request => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const dispatch = new URL(request.url).pathname.endsWith('/dispatch');
  if (!matchesTelegramSecret(request.headers.get(dispatch ? 'X-Tovarix-Dispatch-Secret' : 'X-Telegram-Bot-Api-Secret-Token'),
    Deno.env.get(dispatch ? 'TELEGRAM_DISPATCH_SECRET' : 'TELEGRAM_WEBHOOK_SECRET'))) return new Response(null, { status: 401 });
  const token = Deno.env.get('TELEGRAM_BOT_TOKEN');
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!token || !/^\d+:[A-Za-z0-9_-]+$/.test(token) || !url || !key) return new Response(null, { status: 503 });
  const client = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  try {
    if (!dispatch) {
      const pairing = readPairing(await boundedJson(request));
      if (!pairing) return new Response(null, { status: 204 });
      const accepted = await client.rpc('telegram_accept', pairing);
      return new Response(null, { status: accepted.error ? 502 : 204 });
    }
    const claimed = await client.rpc('telegram_dispatch');
    if (claimed.error) return new Response(null, { status: 502 });
    const results = await Promise.all((claimed.data as Notice[]).map(async notice => {
      let sent = false;
      try {
        sent = await deliver(async()=>{
          const permission=await client.rpc('telegram_allowed',{p_id:notice.id,p_chat:notice.chat_id});
          return !permission.error&&permission.data===true;
        },()=>fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: notice.chat_id, text: message(notice) }), signal: AbortSignal.timeout(7000),
        }));
      } catch { /* A provider timeout can mean accepted delivery. Do not send again automatically. */ }
      const updated = await client.rpc('telegram_delivery', { p_id: notice.id, p_sent: sent });
      return { sent: sent && !updated.error };
    }));
    return Response.json({ claimed: results.length, sent: results.filter(item=>item.sent).length },
      { headers: { 'Cache-Control': 'no-store' } });
  } catch { return new Response(null, { status: 400 }); }
});
