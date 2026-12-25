import type {SupabaseClient} from '@supabase/supabase-js';
import type {Criteria} from './filtering';

const receiptUuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function normalizeReceiptId(raw:string):string|null {
 const id=raw.trim();
 return receiptUuid.test(id)?id.toLowerCase():null;
}
function tashkentDay(value:string):string {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('Invalid receipt filter date');
 const stamp=Date.parse(value+'T00:00:00Z');
 if(!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==value)throw Error('Invalid receipt filter date');
 return value+'T00:00:00+05:00';
}
const columns={
 history:'business_id,store_id,id,total,cost,created_at,items,credit,cash,card,operator_id,sale_returns(sale_id),partial_returns(product_id,quantity,total)',
 export:'business_id,store_id,id,created_at,total,cash,card,credit,sale_returns(sale_id),partial_returns(total)'
} as const;
type ScopeRow={id:string;business_id:string;store_id:string};
// Read-only exact lookup of a receipt from the currently authorized branch.
// Server RLS and security-invoker sales_access are still the authority.
export async function lookupExactReceipt<T extends {id:string}>(client:SupabaseClient,business:string,store:string,raw:string,
 filters:Criteria,mode:keyof typeof columns,signal?:AbortSignal):Promise<T[]> {
 const id=normalizeReceiptId(raw);
 if(!id||!business.trim()||!store.trim())throw Error('Receipt ID and scope required');
 signal?.throwIfAborted();
 const from=filters.from?tashkentDay(filters.from):undefined;
 const to=filters.to?new Date(Date.parse(tashkentDay(filters.to))+86400000).toISOString():undefined;
 for(const amount of [filters.min,filters.max])if(amount&&(!Number.isFinite(Number(amount))||Number(amount)<0))throw Error('Invalid receipt filter amount');
 let request=client.from('sales_access').select(columns[mode])
   .eq('business_id',business).eq('store_id',store).eq('id',id).limit(1);
 if(from)request=request.gte('created_at',from);
 if(to)request=request.lt('created_at',to);
 if(filters.min)request=request.gte('total',filters.min);
 if(filters.max)request=request.lte('total',filters.max);
 if(signal)request=request.abortSignal(signal);
 const {data,error}=await request.overrideTypes<(T&ScopeRow)[],{merge:false}>();
 signal?.throwIfAborted();
 if(error)throw error;
 // Defense in depth: a mismatched response is not displayed or exported.
 return (data??[]).filter(row=>row.business_id===business&&row.store_id===store&&typeof row.id==='string'&&normalizeReceiptId(row.id)===id).slice(0,1);
}
