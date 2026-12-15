import { useEffect, useRef } from 'react';

export function Counter({amount,format}: {amount:number;format:(n:number)=>string}) {
  const node=useRef<HTMLSpanElement>(null);
  const previous=useRef(amount);
  useEffect(()=>{
    const el=node.current;
    const from=previous.current;
    previous.current=amount;
    if (!el || from===amount || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame:number;
    const start=performance.now();
    function draw(now:number) {
      const t=Math.min(1,Math.max(0,(now-start)/260));
      if (el) el.textContent=format(t===1 ? amount : Math.round(amount+(from-amount)*(1-t)**3));
      if (t<1) frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
    return ()=>{ cancelAnimationFrame(frame); el.textContent=format(amount); };
  },[amount,format]);
  return <span aria-label={format(amount)}><span aria-hidden ref={node}>{format(amount)}</span></span>;
}
