import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displayDate,displayInteger,emptyNotice,noticeTemplates,validNotice,quotaUsage,filterRequests } from '../src/control-operations.ts';

test('dashboard formatting preserves large integer precision and marks malformed payload values unknown',()=>{
 assert.equal(displayInteger('9007199254740993219','en'),'9,007,199,254,740,993,219');
 assert.equal(displayInteger(0,'en'),'0');
 for(const value of [undefined,null,'','unknown',1.5,Number.MAX_SAFE_INTEGER+1,{bad:1},NaN])assert.equal(displayInteger(value,'en'),'—');
 const date=new Intl.DateTimeFormat('en',{timeZone:'Asia/Tashkent',dateStyle:'medium'});
 assert.equal(displayDate('2026-12-25T21:00:00Z',date),'Dec 26, 2026');
 for(const value of [undefined,null,'invalid',''])assert.equal(displayDate(value,date),'—');
});
test('announcement draft rejects whitespace, invalid category and oversized strings; templates contain prompts only',()=>{
 const draft=emptyNotice();
 assert.equal(validNotice(draft),false);
 assert.equal(validNotice({...draft,title:' ',message:'content'}),false);
 assert.equal(validNotice({...draft,title:'title',message:' \n\t'}),false);
 assert.equal(validNotice({...draft,title:'a'.repeat(121),message:'body'}),false);
 assert.equal(validNotice({...draft,title:'title',message:'a'.repeat(2001)}),false);
 assert.equal(validNotice({title:'a',message:'b',kind:'unknown'}),false);
 assert.equal(validNotice({...draft,title:'title',message:'body'}),true);
 for(const lang of ['uz','ru','en'])for(const kind of ['maintenance','update','subscription']){
   const template=noticeTemplates[lang][kind];
   assert.ok(template.title.trim()&&template.prompt.trim());
   assert.equal(validNotice({...draft,title:template.title,kind}),false);
 }
});
test('AI quota displays remaining and handles zero, overage and invalid values safely',()=>{
 assert.deepEqual(quotaUsage(7,10),{remaining:3,percent:70,progress:7});
 assert.deepEqual(quotaUsage(12,10),{remaining:0,percent:120,progress:10});
 assert.deepEqual(quotaUsage(0,0),{remaining:0,percent:null,progress:0});
 for(const [used,cap] of [[-1,10],[0,-1],[NaN,2],[1.6,3],[0,Infinity]])assert.equal(quotaUsage(used,cap),null);
});
test('request queue filters statuses in existing server order without mutating the response',()=>{
 const rows=['ACTIVATED','PENDING','CANCELLED','PAYMENT_VERIFIED','WAITING','REJECTED','CONTACTED','AWAITING_PAYMENT'].map((status,id)=>({id,status}));
 assert.deepEqual(filterRequests(rows,'all').map(row=>row.id),[0,1,2,3,4,5,6,7]);
 assert.deepEqual(filterRequests(rows,'open').map(row=>row.id),[1,3,6,7]);
 assert.deepEqual(filterRequests(rows,'ACTIVATED').map(row=>row.id),[0]);
 assert.deepEqual(rows.map(row=>row.id),[0,1,2,3,4,5,6,7]);
});
