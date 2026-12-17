export type Velocity={since?:string;q7?:number;q30?:number;q90?:number;outstanding?:number};
export function recommend(v:Velocity|undefined,onHand:number,floor:number,weighted:boolean,lead:number,reserve:number,today:string){
 if(!v?.since||!v.q30||Date.parse(today)-Date.parse(v.since)<29*86400000)return null;
 const daily=v.q30/30;
 const scale=weighted?1000:1;
 const needed=Math.max(floor,daily*(lead+reserve))-onHand-(v.outstanding??0);
 return {daily,days:Math.max(0,Math.floor(onHand/daily)),order:Math.max(0,Math.ceil(needed*scale-1e-8)/scale)};
}
