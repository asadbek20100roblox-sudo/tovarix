import test from 'node:test';
import assert from 'node:assert/strict';
import * as helper from '../src/analytics-stats.ts';

test('AI starter period follows stable meaning across all locales, not display index',()=>{
  assert.equal(typeof helper.promptSelection,'function');
  const now='2026-12-25';
  for (const lang of ['uz','ru','en']) {
    const today=helper.promptSelection('today-sales',lang,now);
    const month=helper.promptSelection('month-revenue',lang,now);
    assert.equal(today.period,'today');
    assert.equal(month.period,'custom');
    assert.equal(month.from,'2026-12-01');
    assert.equal(month.through,now);
    assert.ok(month.prompt.length>12);
  }
  assert.equal(helper.promptSelection('forecast','ru',now).period,'week');
});
test('AI draft insertion preserves existing draft; explicit replace is distinct',()=>{
  assert.equal(typeof helper.insertPrompt,'function');
  assert.equal(helper.insertPrompt('User draft','Starter','append'),'User draft\n\nStarter');
  assert.equal(helper.insertPrompt('User draft','Starter','replace'),'Starter');
  assert.equal(helper.insertPrompt('  ','Starter','append'),'Starter');
});
test('AI comparison preserves signed amounts, nulls, and zero denominator',()=>{
  assert.equal(typeof helper.aiContextRows,'function');
  const rows=helper.aiContextRows({current_7_days:{revenue:712,profit:-20},previous_7_days:{revenue:302,profit:100},recorded_expenses_7_days:0});
  assert.deepEqual(rows,[{key:'revenue',current:712,previous:302,delta:(712-302)/302},{key:'profit',current:-20,previous:100,delta:-1.2},{key:'expenses',current:0,previous:null,delta:null}]);
  assert.deepEqual(helper.aiContextRows({current_7_days:{revenue:0,profit:null},previous_7_days:{revenue:0,profit:100}}),[{key:'revenue',current:0,previous:0,delta:null},{key:'expenses',current:null,previous:null,delta:null}]);
  assert.deepEqual(helper.aiContextRows({current_7_days:{revenue:NaN}}),[{key:'revenue',current:null,previous:null,delta:null},{key:'expenses',current:null,previous:null,delta:null}]);
});
test('analytics search uses only display name and sorting uses numeric value without mutating input',()=>{
  assert.equal(typeof helper.filterReportRows,'function');
  const rows=[{id:'internal-private',label:'Olma',value:'2 dona',rank:2},{id:'id2',label:'Qahva',value:'100 dona',rank:100},{id:'id3',label:'OLMA sharbat',value:'11 dona',rank:11}];
  assert.deepEqual(helper.filterReportRows(rows,'olma','high').map(r=>r.id),['id3','internal-private']);
  assert.deepEqual(helper.filterReportRows(rows,'internal-private','original'),[]);
  assert.deepEqual(helper.filterReportRows(rows,'','low').map(r=>r.id),['internal-private','id3','id2']);
  assert.equal(rows[1].id,'id2');
});
test('dashboard daily points include negative revenue and best day from displayed series',()=>{
  assert.equal(typeof helper.dailyChart,'function');
  const data=[{date:new Date('2026-12-23'),value:-50},{date:new Date('2026-12-24'),value:100},{date:new Date('2026-12-25'),value:0}];
  const result=helper.dailyChart(data);
  assert.equal(result.baseline,100/1.5);
  assert.deepEqual(result.points.map(p=>[p.top,p.height]),[[100/1.5,100/3],[0,100/1.5],[100/1.5,0]]);
  assert.equal(result.best.value,100);
  assert.equal(helper.dailyChart([]).best,undefined);
  assert.equal(helper.dailyChart([{date:new Date('2026-12-23'),value:-50}]).best.value,-50);
});
