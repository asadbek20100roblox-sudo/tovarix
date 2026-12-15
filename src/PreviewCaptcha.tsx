import { useEffect, useRef, useState } from 'react';

type Widget = {
  render: (node: HTMLElement, options: { sitekey: string; callback: (token:string)=>void;
    'expired-callback': ()=>void; 'error-callback': ()=>void }) => string;
  remove: (id:string)=>void;
};
const endpoint='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading:Promise<Widget>|undefined;
function loadWidget() {
  if (loading) return loading;
  loading=new Promise<Widget>((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=endpoint; script.async=true;
    script.onload=()=>{
      const widget=(window as Window & {turnstile?:Widget}).turnstile;
      if(widget)resolve(widget);else { script.remove();reject(new Error('challenge unavailable')); }
    };
    script.onerror=()=>{script.remove();reject(new Error('challenge unavailable'));};
    document.head.append(script);
  }).catch(error=>{loading=undefined;throw error;});
  return loading;
}

export function PreviewCaptcha({siteKey,onToken,errorText}:{siteKey:string;onToken:(token:string)=>void;errorText:string}) {
  const node=useRef<HTMLDivElement>(null);
  const [failed,setFailed]=useState(false);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true; let widget:Widget|undefined; let id:string|undefined;
    const unavailable=()=>{if(active){onToken('');setFailed(true);}};
    void loadWidget().then(api=>{
      if(!active || !node.current) return;
      widget=api;
      id=api.render(node.current,{sitekey:siteKey,callback:token=>{if(active)onToken(token);},
        'expired-callback':()=>{if(active)onToken('');},'error-callback':unavailable});
    }).catch(unavailable);
    return ()=>{active=false;if(id!==undefined)widget?.remove(id);};
  },[siteKey,onToken,attempt]);
  return <><div ref={node}/>{failed&&<button type="button" onClick={()=>{setFailed(false);setAttempt(value=>value+1);}}>{errorText}</button>}</>;
}
