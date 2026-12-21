export const extraction = {
 product:'Extract ONE product. Return JSON {name,brand,category,unit,barcode}. Use unit dona, kg or litr only when clear. Barcode must be fully printed and readable. Never infer a barcode.',
 invoice:'Extract all invoice rows. Return JSON {rows:[{name,quantity,cost}]}. Quantity is a decimal with up to 3 decimal places. Cost is a WHOLE UZS purchase price per unit, never a line total. If currency is not UZS, invoice is incomplete, or more than 20 rows, return {}.'
};
function field(v:unknown){
 return typeof v==='string'&&v.trim().length<=120&&!/[\u0000-\u001f\u202a-\u202e]/.test(v)?v.trim():'';
}
export function parseScan(kind:string,raw:string){
 const data=JSON.parse(raw);
 if(kind==='product'){
  const name=field(data?.name),barcode=field(data?.barcode);
  if(!name)throw Error('unreadable');
  const numeric=/^(?:\d{8}|\d{12,13})$/.test(barcode);
  const valid=numeric?[...barcode].reverse().reduce((n,c,i)=>n+Number(c)*(i%2?3:1),0)%10===0:/^[A-Za-z0-9._-]{2,64}$/.test(barcode);
  return {name,brand:field(data.brand),category:field(data.category),unit:['kg','litr','dona'].includes(data.unit)?data.unit:'',barcode:valid?barcode:''};
 }
 if(kind!=='invoice'||!Array.isArray(data?.rows)||!data.rows.length||data.rows.length>20)throw Error('unreadable');
 return {rows:data.rows.map((row:Record<string,unknown>)=>{
  const name=field(row.name);
  const quantity=String(row.quantity).replace(',','.');
  const cost=String(row.cost);
  if(!name||!/^\d{1,7}(?:\.\d{1,3})?$/.test(quantity)||Number(quantity)<=0||Number(quantity)>1000000||
   !/^\d{1,13}$/.test(cost)||Number(cost)>1e12||Number(cost)<=0)throw Error('incomplete');
  return {name,quantity,cost};
 })};
}
