// Common UZS counting denominations. A manual cash amount remains available
// for any other amount; this helper never changes a sale or shift on its own.
export const cashDenominations=[200000,100000,50000,20000,10000,5000,2000,1000,500,200,100,50] as const;
type CashCountResult={valid:boolean;entered:boolean;amount:number;items:number};
export function countCash(raw:Readonly<Record<string,string>>):CashCountResult {
 let amount=0n,items=0,entered=false;
 const invalid={valid:false,entered,amount:0,items:0};
 for(const [denomination,value] of Object.entries(raw)){
  const unit=Number(denomination);
  if(String(unit)!==denomination||!cashDenominations.some(n=>n===unit)||typeof value!=='string')return invalid;
  if(value==='')continue;
  if(!/^\d{1,7}$/.test(value)||Number(value)>1000000)return invalid;
  const count=Number(value);entered=true;items+=count;amount+=BigInt(unit)*BigInt(count);
 }
 if(amount>BigInt(Number.MAX_SAFE_INTEGER)||!Number.isSafeInteger(items))return invalid;
 return {valid:true,entered,amount:Number(amount),items};
}
