import {useEffect,useEffectEvent,useRef} from 'react';
import {printConfirmedReceipt} from './automatic-receipts';
// The ref is armed only by a fresh confirmed checkout, not by history, background sync or a render.
export function useConfirmedReceipt(id:string|undefined,job:{current:string},systemAuto:boolean,direct:(()=>Promise<void>)|null,failed:(id:string)=>void){
  const node=useRef<HTMLElement>(null);
  const dispatch=useEffectEvent(()=>printConfirmedReceipt(true,systemAuto,direct,()=>window.print()));
  const report=useEffectEvent(failed);
  useEffect(()=>{
    if(!id||job.current!==id)return;
    let active=true;
    const frame=requestAnimationFrame(()=>{
      job.current='';
      if(!node.current||document.visibilityState!=='visible'||document.querySelector('dialog[open],.label-print'))return;
      node.current.focus({preventScroll:true});node.current.scrollIntoView({block:'start',behavior:'instant'});
      void dispatch().then(result=>{if(active&&result==='failed')report(id)});
    });
    return ()=>{active=false;cancelAnimationFrame(frame)};
  },[id,job]);
  return node;
}
