import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {plans} from '../src/plans.ts';
import {planLimits,aiDefault,planGates,planStory,model3dPlanCap} from '../src/plan-presentation.ts';

test('card limits follow catalog and disclose premium technical ceilings, not infinity',()=>{
 assert.deepEqual(plans.map(p=>planLimits(p)),[
  {products:100,employees:0,branches:1},
  {products:500,employees:0,branches:1},
  {products:2000,employees:3,branches:1},
  {products:10000,employees:10,branches:3},
  {products:50000,employees:50,branches:10},
  {products:250000,employees:500,branches:1000},
 ]);
});
test('legacy and Smart AI presentation must not mix daily and weekly seeds',()=>{
 assert.deepEqual(plans.map(p=>aiDefault(p,false)),[5,15,30,60,150,300].map(requests=>({requests,period:'day',mode:'legacy'})));
 assert.deepEqual(plans.map(p=>aiDefault(p,true)),[1,3,5,5,20,50].map((requests,i)=>({requests,period:i<2?'week':'day',mode:'smart'})));
 const sql=readFileSync(new URL('../supabase/migrations/20261223090100_smart_ai.sql',import.meta.url),'utf8');
 const match=sql.match(/smart_limit=case plan([\s\S]*?)else 0 end/);
 const seeds=Object.fromEntries([...match[1].matchAll(/when '([A-Z]+)' then (\d+)/g)].map(([,id,n])=>[id,Number(n)]));
 assert.deepEqual(plans.map(p=>aiDefault(p,true).requests),plans.map(p=>seeds[p.id]));
});
test('server-gated tools never appear on ineligible tiers',()=>{
 assert.deepEqual(plans.map(p=>planGates(p.id).includes('staff')), [false,false,true,true,true,true]);
 assert.deepEqual(plans.map(p=>planGates(p.id).includes('forecast')), [false,false,true,true,true,true]);
 assert.deepEqual(plans.map(p=>planGates(p.id).includes('product')), [false,false,false,false,true,true]);
 assert.deepEqual(plans.map(p=>planGates(p.id).includes('model3d')), [false,false,false,true,true,true]);
 assert.deepEqual(plans.map(p=>model3dPlanCap(p.id)), [0,0,0,5,20,20]);
 const sql=readFileSync(new URL('../supabase/migrations/20261225140000_product_models_plus.sql',import.meta.url),'utf8');
 const limits=Object.fromEntries([...sql.matchAll(/when '([A-Z]+)' then (\d+)/g)].map(([,id,cap])=>[id,Number(cap)]));
 assert.deepEqual(plans.map(p=>model3dPlanCap(p.id)),plans.map(p=>limits[p.id]??0));
 assert.deepEqual(plans.map(p=>planGates(p.id).includes('retailImport')), [false,true,true,true,true,true]);
 assert.deepEqual(plans.map(p=>planGates(p.id).includes('retailPrices')), [false,false,true,true,true,true]);
});
test('each tariff has distinct real audience and benefit descriptions in each language',()=>{
 for(const lang of ['uz','ru','en']){
  const stories=plans.map(p=>planStory(p.id,lang));
  assert.equal(new Set(stories.map(s=>s.audience)).size,6);
  for(const s of stories) assert.ok(s.audience.length>8&&s.benefit.length>30);
 }
 assert.match(planStory('START','ru').benefit,/склад|закуп/);
 assert.match(planStory('PRO','ru').benefit,/касс|магазин/);
});

test('PLUS 3D plan copy matches released pilot and directs user to the actual availability check',()=>{
 const source=readFileSync(new URL('../src/PlanCarousel.tsx',import.meta.url),'utf8');
 const notes=[...source.matchAll(/modelNote:'([^']+)'/g)].map(x=>x[1]);
 assert.equal(notes.length,3);
 for(const note of notes){assert.match(note,/PLUS.{0,4}5/);assert.match(note,/20/);assert.match(note,/100/);assert.doesNotMatch(note,/PLUS uchun server yangilanishi|Для PLUS требуется обновление сервера|PLUS requires the server update/);}
 assert.match(notes[0],/mahsulot kartasida/);assert.match(notes[1],/карточке товара/);assert.match(notes[2],/product details/);
});
