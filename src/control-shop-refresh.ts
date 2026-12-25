// Keep only the opaque selected row identity across a same-scope wallet refresh.
export type ShopIdentity = { id:string; businessId:string|null };
type ShopRow = {id:string;business_id?:string|null};
export function shopIdentity(shop:ShopRow):ShopIdentity {
 return {id:shop.id,businessId:shop.business_id??null};
}
export function sameShopIdentity(selection:ShopIdentity|undefined,row:ShopRow):boolean {
 return Boolean(selection&&selection.id===row.id&&selection.businessId===(row.business_id??null));
}
export function retainShopDetails<T extends ShopRow>(selection:ShopIdentity|undefined,rows:readonly T[],visible:(row:T)=>boolean=()=>true):ShopIdentity|undefined {
 // Row 26 is a look-ahead sentinel, not an actionable record on this page.
 return selection&&rows.slice(0,25).some(row=>sameShopIdentity(selection,row)&&visible(row))?selection:undefined;
}
export type ShopDirectoryScope<C>={client:C;epoch:number};
export function isCurrentShopScope<C>(expected:ShopDirectoryScope<C>|null,current:ShopDirectoryScope<C>|null):boolean {
 return Boolean(expected&&current&&expected.client===current.client&&expected.epoch===current.epoch);
}
