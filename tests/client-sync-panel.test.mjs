import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as status from '../src/client-sync-view.ts';

test('queue values are not displayed as zero before local storage is ready',()=>{
 const view=status.syncPanelView({queueReady:false,online:true,syncState:'idle',busy:false,counts:{pending:0,rejected:0,unresolved:0,confirmed:0}});
 assert.equal(view.state,'loading');
 assert.equal(view.showCounts,false);
 assert.equal(view.canRetry,false);
});
test('offline queued sales are waiting for server confirmation, not confirmed or retried',()=>{
 const view=status.syncPanelView({queueReady:true,online:false,syncState:'syncing',busy:false,counts:{pending:3,rejected:0,unresolved:0,confirmed:7}});
 assert.equal(view.state,'offline');
 assert.equal(view.canRetry,false);
 assert.equal(view.showCounts,true);
});
test('count retained conflicts separately from conflicts without replacement',()=>{
 const counts=status.syncQueueCounts([
   {status:'pending'},{status:'confirmed'},{status:'confirmed'},
   {status:'conflict'},{status:'conflict',replacementId:'fixture-replacement'}
 ]);
 assert.deepEqual(counts,{pending:1,rejected:2,unresolved:1,confirmed:2});
});
test('retry is only permitted when local queue is known, online, pending and not busy',()=>{
 const input={queueReady:true,online:true,syncState:'error',busy:false,counts:{pending:2,rejected:1,unresolved:1,confirmed:8}};
 assert.equal(status.syncPanelView(input).state,'error');
 assert.equal(status.syncPanelView(input).canRetry,true);
 assert.equal(status.syncPanelView({...input,busy:true}).canRetry,false);
 assert.equal(status.syncPanelView({...input,syncState:'syncing'}).canRetry,false);
 assert.equal(status.syncPanelView({...input,online:false}).canRetry,false);
 assert.equal(status.syncPanelView({...input,queueReady:false}).canRetry,false);
 assert.equal(status.syncPanelView({...input,counts:{...input.counts,pending:0}}).canRetry,false);
});
test('idle only describes this device, not global or inventory synchronization',()=>{
 const input={queueReady:true,online:true,syncState:'idle',busy:false,counts:{pending:0,rejected:2,unresolved:0,confirmed:10}};
 assert.equal(status.syncPanelView(input).state,'idle');
 assert.equal(status.syncPanelView({...input,counts:{...input.counts,unresolved:1}}).state,'review');
 assert.equal(status.syncPanelView({...input,counts:{...input.counts,pending:1}}).state,'waiting');
 assert.equal(status.syncPanelView({...input,syncState:'error',queueReady:false}).state,'unavailable');
});
