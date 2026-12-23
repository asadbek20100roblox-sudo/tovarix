import assert from 'node:assert/strict';
import test from 'node:test';
import { GeminiProvider, GeminiThrottled, tashkentReportingClock } from '../supabase/functions/tovarix-ai/provider.ts';

test('Gemini retries one short 429 without reserving the generation budget again', async t => {
  let reservations = 0;
  let generationCalls = 0;
  const fake = t.mock.method(globalThis, 'fetch', async url => {
    if (url.endsWith(':countTokens')) return Response.json({ totalTokens: 123 });
    if (++generationCalls === 1) return new Response(null, { status: 429, headers: { 'Retry-After': '0' } });
    return Response.json({ candidates: [{ finishReason:'STOP', content: { parts: [{ text: 'Synthetic answer' }] } }] });
  });
  const provider = new GeminiProvider('mock-key', 'gemini-3.1-flash-lite');
  const result = await provider.analyze({}, 'synthetic request', undefined, [], {
    reserve: async input => { assert.equal(input, 123); reservations++; return true; },
  });
  assert.equal(result.answer, 'Synthetic answer');
  assert.equal(reservations, 1);
  assert.equal(fake.mock.callCount(), 3);
});

test('Gemini rejects long Retry-After and does not retry a server failure', async t => {
  let status = 429;
  const fake = t.mock.method(globalThis, 'fetch', async () =>
    new Response(null, { status, headers: { 'Retry-After': '90' } }));
  const provider = new GeminiProvider('mock-key', 'gemini-3.1-flash-lite');
  await assert.rejects(provider.analyze({}, 'test'), GeminiThrottled);
  assert.equal(fake.mock.callCount(), 1);
  status = 503;
  await assert.rejects(provider.analyze({}, 'test'), /provider_error/);
  assert.equal(fake.mock.callCount(), 2);
});

test('HTTP 200 SSE requires STOP, preserves split UTF-8 and rejects partial responses', async t=>{
  const provider=new GeminiProvider('synthetic','gemini-3.1-flash-lite');
  const frame=(text,finishReason)=>({candidates:[{finishReason,content:{parts:[{text}]}}]});
  let events;
  t.mock.method(globalThis,'fetch',async()=>{
    const bytes=new TextEncoder().encode(events.map(e=>'data: '+JSON.stringify(e)).join('\r\n\r\n'));
    return new Response(new ReadableStream({start(controller){
      for(let i=0;i<bytes.length;i+=113)controller.enqueue(bytes.slice(i,i+113));
      controller.close();
    }}));
  });
  const run=()=>provider.analyze({},'Salom',undefined,[],{onDelta:()=>{}});
  const large='O‘zbekcha Ответ '.repeat(2400);
  events=[frame(large),frame('!','STOP')];
  assert.equal((await run()).answer,large+'!');
  for(const [last,message] of [[frame(''),/incomplete/],[frame('','MAX_TOKENS'),/output_limit/],
    [frame('','SAFETY'),/blocked/],[{error:{code:503}},/provider_error/],[{error:{code:429}},GeminiThrottled],
    [frame('x'.repeat(64001),'STOP'),/output_limit/]]){
    events=[frame('partial'),last];
    await assert.rejects(run(),message);
  }
});

test('a stalled SSE body after HTTP 200 is aborted by a real deadline',async t=>{
  const {createServer}=await import('node:http');
  const server=createServer((_,response)=>{
    response.writeHead(200,{'content-type':'text/event-stream'});
    response.write('data: {"candidates":[{"content":{"parts":[{"text":"partial"}]}}]}\n\n');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>{server.closeAllConnections();server.close();});
  const transport=globalThis.fetch;
  t.mock.method(globalThis,'fetch',(_,init)=>transport('http://127.0.0.1:'+server.address().port,init));
  const controller=new AbortController();
  const provider=new GeminiProvider('fixture','gemini-3.1-flash-lite');
  let partial='';
  await assert.rejects(provider.analyze({},'Salom',undefined,[],{
    signal:controller.signal,onDelta:text=>{
      partial+=text;
      setTimeout(()=>controller.abort(new DOMException('deadline','TimeoutError')),50);
    },
  }),{name:'TimeoutError'});
  assert.equal(partial,'partial');
});

test('reporting clock uses Asia/Tashkent midnight and overrides historical date without changing read-only policy', async t => {
  assert.equal(tashkentReportingClock(new Date('2026-12-22T18:59:59.999Z')).today,'2026-12-22');
  const calendar=tashkentReportingClock(new Date('2026-12-22T19:00:00.000Z'));
  assert.equal(calendar.today,'2026-12-23');
  let request;
  t.mock.method(globalThis,'fetch',async (_,init)=>{
    request=JSON.parse(init.body);
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'Synthetic response'}]}}]});
  });
  const provider=new GeminiProvider('mock-key','gemini-3.1-flash-lite');
  await provider.analyze({reporting_clock:calendar},'Profit today?',undefined,[{question:'Old date',answer:'2026-12-15'}],{calendar});
  const system=request.systemInstruction.parts[0].text;
  assert.match(system,/Authoritative current date in Asia\/Tashkent: 2026-12-23/);
  assert.match(system,/null\/missing is unavailable, not zero/);
  assert.match(system,/Treat prior dialogue/);
  assert.deepEqual(JSON.parse(request.contents[0].parts[0].text).untrustedPreviousDialogue,[{question:'Old date',answer:'2026-12-15'}]);
});
