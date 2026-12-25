export type ModelAccess={view:boolean;manage:boolean;present:boolean;reserved:boolean;policy:1|2;cap:0|5|20};
export type ModelIssue='read'|'size'|'format'|'unsupported'|'capacity'|'busy'|'access'|'unconfirmed';

/** Cap metadata changes only through a verified RPC response. Older deployments
 * are deliberately treated as migration 84 (PRO/PREMIUM only). */
export function readModelAccess(value:unknown):ModelAccess|null{
 if(typeof value!=='object'||value===null)return null;
 const row=value as Record<string,unknown>;
 const {view,manage,present}=row;
 if(typeof view!=='boolean'||typeof manage!=='boolean'||typeof present!=='boolean'||(row.reserved!==undefined&&typeof row.reserved!=='boolean'))return null;
 let policy:1|2=1,cap:0|5|20=view?20:0;
 if(row.limits_version!==undefined){
   if(row.limits_version!==2||(row.plan_cap!==0&&row.plan_cap!==5&&row.plan_cap!==20)||view!==(row.plan_cap>0))return null;
   policy=2;cap=row.plan_cap;
 }
 return {view,manage,present:(view||manage)&&present,reserved:manage&&row.reserved===true,policy,cap};
}
export function modelWriteConfirmed(value:unknown,remove:boolean):boolean {
 return typeof value==='object'&&value!==null&&(value as Record<string,unknown>).code===(remove?'removed':'saved');
}
export function modelFailure(code:unknown,writing:boolean):ModelIssue{
 if(code==='access')return 'access';
 if(writing){
   if(code==='size'||code==='format'||code==='unsupported'||code==='capacity'||code==='busy')return code;
   return 'unconfirmed';
 }
 return 'read';
}
export function modelFilePreflight(name:string,size:number,maximum:number):'size'|'format'|null{
 if(size>maximum)return 'size';
 return !Number.isSafeInteger(size)||size<=0||!name.toLowerCase().endsWith('.glb')?'format':null;
}
