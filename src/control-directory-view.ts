export type LoginBucket='recent'|'older'|'never'|'unknown';
const dayMs=86_400_000;
const tashkentOffsetMs=5*60*60*1000;

export function loginBucket(last:unknown,now=Date.now()):LoginBucket{
 if(last===null)return 'never';
 const date=typeof last==='string'?Date.parse(last):NaN;
 if(!Number.isFinite(date)||date>now)return 'unknown';
 return now-date<=7*dayMs?'recent':'older';
}

// The 26th row is only a pagination sentinel; never select or count it.
export function visibleAccountIds(rows:readonly {id:string}[]):string[]{
 return [...new Set(rows.slice(0,25).map(row=>row.id))];
}

export function needsInvitationAttention(row:{status:string;delivery:string}):boolean{
 return row.status!=='active'&&(row.delivery==='failed'||row.status==='expired');
}

// Business dates use Asia/Tashkent (UTC+05:00), regardless of browser timezone.
export function tashkentDatePreset(days:number,now=Date.now()):string{
 return new Date(now+tashkentOffsetMs+days*dayMs).toISOString().slice(0,10);
}

export function validPaidDay(day:string):string|null{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return null;
 const parsed=new Date(day+'T00:00:00Z');
 if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==day)return null;
 return day+'T23:59:59+05:00';
}

export type DirectoryPage<T>={kind:'ready';rows:T[]}|{kind:'failed'}|{kind:'stale'};
export async function readDirectoryPage<T>(read:()=>PromiseLike<{data:unknown;error:unknown}>,current:()=>boolean):Promise<DirectoryPage<T>>{
 try{
  const result=await read();
  if(!current())return {kind:'stale'};
  if(result.error||!Array.isArray(result.data))return {kind:'failed'};
  return {kind:'ready',rows:result.data};
 }catch{
  return current()?{kind:'failed'}:{kind:'stale'};
 }
}
