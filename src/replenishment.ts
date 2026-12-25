/** Read-only attention rows for one already-loaded branch snapshot. */
export type ReplenishmentProduct={id:string;name:string;barcode:string;attributes?:Record<string,string>|null};
export type ReplenishmentStock={product_id:string;quantity:unknown};
export type ReplenishmentStatus='out'|'low'|'at'|'unknown';
export type ReplenishmentFilter='all'|ReplenishmentStatus;
export type ReplenishmentRow={
  id:string;name:string;barcode:string;unit?:string;quantity:number|null;minimum:number;gap:number|null;status:ReplenishmentStatus;
};
export type ReorderLine={name:string;barcode:string;quantity:number;unit?:string};

// Match numeric(15,3): exact nonnegative thousandths, without converting
// null, blank text, missing rows, negatives or malformed cache values to zero.
function stockMilli(raw:unknown):number|null {
  if(typeof raw!=='number'&&typeof raw!=='string')return null;
  const match=/^(\d{1,12})(?:\.(\d{1,3}))?$/.exec(String(raw));
  if(!match)return null;
  const milli=Number(match[1])*1000+Number((match[2]??'').padEnd(3,'0'));
  return Number.isSafeInteger(milli)?milli:null;
}

export function replenishmentRows(products:readonly ReplenishmentProduct[],stock:readonly ReplenishmentStock[],floor:(value?:string)=>number):ReplenishmentRow[] {
  const quantities=new Map<string,number|null>();
  for(const row of stock){
    if(!row||typeof row.product_id!=='string')continue;
    // A repeated product ID in a supposedly branch-scoped stock snapshot is
    // ambiguous; do not sum it or trust the latest duplicate.
    quantities.set(row.product_id,quantities.has(row.product_id)?null:stockMilli(row.quantity));
  }
  const result:ReplenishmentRow[]=[];
  const seen=new Set<string>();
  for(const p of products){
    if(!p||typeof p.id!=='string'||!p.id||seen.has(p.id)||typeof p.name!=='string')continue;
    seen.add(p.id);
    const minimumMilli=stockMilli(floor(p.attributes?.minimum));
    if(minimumMilli===null)continue; // The existing stockFloor policy returns valid thousandths.
    const currentMilli=quantities.get(p.id)??null;
    if(currentMilli!==null&&currentMilli>minimumMilli)continue;
    const status:ReplenishmentStatus=currentMilli===null?'unknown':currentMilli===0?'out':currentMilli<minimumMilli?'low':'at';
    result.push({
      id:p.id,name:p.name,barcode:typeof p.barcode==='string'?p.barcode:'',
      unit:typeof p.attributes?.unit==='string'?p.attributes.unit:undefined,quantity:currentMilli===null?null:currentMilli/1000,
      minimum:minimumMilli/1000,gap:currentMilli===null?null:Math.max(0,minimumMilli-currentMilli)/1000,status,
    });
  }
  return result;
}

const priority:Record<ReplenishmentStatus,number>={out:0,low:1,at:2,unknown:3};
export function filterReplenishment(rows:readonly ReplenishmentRow[],search:string,filter:ReplenishmentFilter,normalize:(value:string)=>string):ReplenishmentRow[] {
  const query=normalize(search.trim());
  return rows.filter(r=>(filter==='all'||r.status===filter)&&normalize(r.name+' '+r.barcode).includes(query))
    .sort((a,b)=>priority[a.status]-priority[b.status]); // Never sort/sum unlike unit quantities.
}

export function selectedReorderLines(rows:readonly ReplenishmentRow[],ids:readonly string[]):ReorderLine[] {
  const selected=new Set(ids);
  return rows.filter(r=>selected.has(r.id)&&r.status!=='unknown'&&r.gap!==null&&r.gap>0)
    .map(r=>({name:r.name,barcode:r.barcode,quantity:r.gap!,unit:r.unit}));
}

const lineText=(value:string)=>value.replace(/[\r\n\t]+/g,' ').trim();
export function reorderText(lines:readonly ReorderLine[],title:string,context:string,format:(n:number)=>string,unit:(value?:string)=>string):string {
  return [lineText(title),lineText(context),...lines.map(r=>
    '• '+lineText(r.name)+(r.barcode?' · '+lineText(r.barcode):'')+' — '+lineText(format(r.quantity))+' '+lineText(unit(r.unit))
  )].join('\n');
}
