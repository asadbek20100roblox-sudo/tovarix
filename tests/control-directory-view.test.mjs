import test from 'node:test';
import assert from 'node:assert/strict';
import {loginBucket,visibleAccountIds,needsInvitationAttention,tashkentDatePreset,validPaidDay} from '../src/control-directory-view.ts';

const now=Date.parse('2026-12-25T20:30:00Z'); // 26 December in Tashkent.
test('last login buckets distinguish missing, invalid, future and recent timestamps',()=>{
 assert.equal(loginBucket(null,now),'never');
 assert.equal(loginBucket(undefined,now),'unknown');
 assert.equal(loginBucket('garbage',now),'unknown');
 assert.equal(loginBucket('2027-01-01T00:00:00Z',now),'unknown');
 assert.equal(loginBucket('2026-12-18T20:30:00Z',now),'recent');
 assert.equal(loginBucket('2026-12-18T20:29:59Z',now),'older');
});
test('selection is restricted to the first 25 unique visible rows, no stale or extra lookahead identifiers',()=>{
 const entries=Array.from({length:27},(_,i)=>({id:String(i)}));
 entries[1].id='0';
 assert.deepEqual(visibleAccountIds(entries),['0',...Array.from({length:23},(_,i)=>String(i+2))]);
});
test('invitation triage includes failed nonactivated and expired invitations, excludes existing and sent pending',()=>{
 assert.equal(needsInvitationAttention({status:'pending',delivery:'failed'}),true);
 assert.equal(needsInvitationAttention({status:'expired',delivery:'sent'}),true);
 assert.equal(needsInvitationAttention({status:'active',delivery:'failed'}),false);
 assert.equal(needsInvitationAttention({status:'setup',delivery:'sent'}),false);
});
test('presets use Tashkent calendar days, include leap dates and reject malformed or rolled-over expiry input',()=>{
 assert.equal(tashkentDatePreset(7,now),'2027-01-02');
 assert.equal(tashkentDatePreset(30,now),'2027-01-25');
 assert.equal(tashkentDatePreset(1,Date.parse('2028-02-28T01:00:00Z')),'2028-02-29');
 assert.equal(validPaidDay('2028-02-29'),'2028-02-29T23:59:59+05:00');
 assert.equal(validPaidDay('2027-02-29'),null);
 assert.equal(validPaidDay(''),null);
 assert.equal(validPaidDay('2027-01-02T00:00:00Z'),null);
});

test('directory read discards superseded responses and distinguishes malformed or rejected replies from a real empty page',async()=>{
 const {readDirectoryPage}=await import('../src/control-directory-view.ts');
 let current=true,complete;
 const pending=readDirectoryPage(()=>new Promise(resolve=>{complete=resolve}),()=>current);
 current=false;
 complete({data:[{id:'old'}],error:null});
 assert.deepEqual(await pending,{kind:'stale'});
 current=true;
 assert.deepEqual(await readDirectoryPage(async()=>({data:[],error:null}),()=>current),{kind:'ready',rows:[]});
 assert.deepEqual(await readDirectoryPage(async()=>({data:null,error:null}),()=>current),{kind:'failed'});
 assert.deepEqual(await readDirectoryPage(async()=>{throw Error('offline')},()=>current),{kind:'failed'});
 assert.deepEqual(await readDirectoryPage(async()=>({data:[{id:'wrong'}],error:{code:'42501'}}),()=>current),{kind:'failed'});
});
