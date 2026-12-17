type Term={name?:string;id:string;plan:string;paid_until:string|null;trial_until?:string|null};
export const businessId=(s:string)=>/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s.trim());

// Legacy CONTROL exposes a paginated directory without an id filter.
// Bound the lookup and fail closed on a missing or incomplete page.
export async function findTerm(id:string,page:(offset:number)=>Promise<Term[]|null>){
 if(!businessId(id))return null;
 for(let offset=0;offset<500;offset+=25){
  const rows=await page(offset);
  if(!Array.isArray(rows))return null;
  const match=rows.find(row=>row.id===id.trim().toLowerCase());
  if(match)return match;
  if(rows.length<26)break;
 }
 return null;
}
export function activationRisk(term:Term|null,target:string,time=Date.now()){
 if(!term||!term.plan||term.paid_until!==null&&!Number.isFinite(Date.parse(term.paid_until)))return 'unknown';
 if(term.paid_until&&Date.parse(term.paid_until)>time&&term.plan!==target)return 'paid';
 if(term.trial_until&&Date.parse(term.trial_until)>time&&target!=='PREMIUM')return 'trial';
 return null;
}
