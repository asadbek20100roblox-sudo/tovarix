/** Presentation only: derives state from the already-loaded device sale queue.
 * Network availability does not prove a successful server request, nor current data
 * on another device. Never count records from another scope. */
import type {QueueEntry} from './sale-queue';

export type QueueStatusEntry=Pick<QueueEntry,'status'|'replacementId'>;
export type SyncCounts={pending:number;rejected:number;unresolved:number;confirmed:number};
export type SyncPanelState='loading'|'unavailable'|'offline'|'syncing'|'error'|'waiting'|'review'|'idle';
export type SyncPanelInput={
 queueReady:boolean;online:boolean;syncState:'idle'|'syncing'|'error';busy:boolean;counts:SyncCounts;
};
export function syncQueueCounts(entries:readonly QueueStatusEntry[]):SyncCounts {
 const counts={pending:0,rejected:0,unresolved:0,confirmed:0};
 for(const entry of entries) {
   if(entry.status==='pending')counts.pending++;
   else if(entry.status==='confirmed')counts.confirmed++;
   else if(entry.status==='conflict'){counts.rejected++;if(!entry.replacementId)counts.unresolved++;}
 }
 return counts;
}
export function syncPanelView({queueReady,online,syncState,busy,counts}:SyncPanelInput){
 const state:SyncPanelState=!queueReady?(syncState==='error'?'unavailable':'loading'):
   !online?'offline':
   syncState==='syncing'?'syncing':
   syncState==='error'?'error':
   counts.pending>0?'waiting':
   counts.unresolved>0?'review':'idle';
 return {state,showCounts:queueReady,
   canRetry:queueReady&&online&&!busy&&syncState!=='syncing'&&counts.pending>0};
}
