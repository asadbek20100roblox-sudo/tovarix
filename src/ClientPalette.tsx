import {useState,useCallback,useLayoutEffect} from 'react';
import {Check,Palette} from 'lucide-react';
import type {Language} from './labels';
import {palettes,readPalette,selectPalette,type ClientPalette} from './client-palette';
export type PaletteControls={palette:ClientPalette;choosePalette:(value:ClientPalette)=>void};
const colors={green:'#216c52',blue:'#285ce1',red:'#a9363f',gray:'#576371',black:'#171b1d'};
const names={uz:['Yashil','Ko‘k','Qizil','Kulrang','Qora'],ru:['Зелёный','Синий','Красный','Серый','Чёрный'],en:['Green','Blue','Red','Gray','Black']};
const label={uz:'Rang mavzusi',ru:'Цветовая тема',en:'Color theme'};
const description={uz:'Rangni tanlang. Ekranning yorug‘ yoki qorong‘i rejimini quyida alohida sozlashingiz mumkin.',ru:'Выберите цвет. Светлый или тёмный режим экрана можно настроить отдельно ниже.',en:'Choose a color. Adjust light or dark screen mode separately below.'};
export function useClientPalette(dark:boolean,setDark:(value:boolean)=>void):PaletteControls{
 const [palette,setPalette]=useState(()=>readPalette(localStorage,dark));
 // Attach the palette above the React shell so browser chrome and sibling PWA notices match it.
 useLayoutEffect(()=>{
   const root=document.documentElement;
   const meta=document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
   const previous=meta?.content;
   root.dataset.tvxPalette=palette;
   root.dataset.tvxMode=dark?'dark':'light';
   const canvas=getComputedStyle(root).getPropertyValue('--tx-canvas').trim();
   if(meta && canvas)meta.content=canvas;
   return ()=>{
     delete root.dataset.tvxPalette;
     delete root.dataset.tvxMode;
     if(meta && previous!==undefined)meta.content=previous;
   };
 },[palette,dark]);
 const choosePalette=useCallback((value:ClientPalette)=>{setPalette(value);setDark(selectPalette(localStorage,value));},[setDark]);
 return {palette,choosePalette};
}
export function PalettePicker({lang,palette,choosePalette}:{lang:Language}&PaletteControls){
 return <div className="client-palette-picker" role="group" aria-label={label[lang]}><div className="client-palette-label"><Palette size={19} aria-hidden="true"/><div><strong>{label[lang]}</strong><small>{names[lang][palettes.indexOf(palette)]}</small></div></div><p className="client-palette-description">{description[lang]}</p><div className="client-palette-swatches">{palettes.map((p,i)=><button key={p} type="button" className="client-palette-swatch" style={{'--swatch':colors[p]} as React.CSSProperties} aria-label={names[lang][i]} title={names[lang][i]} aria-pressed={palette===p} onClick={()=>choosePalette(p)}><span className="client-palette-color" aria-hidden="true">{palette===p&&<Check size={18}/>}</span><span>{names[lang][i]}</span></button>)}</div></div>;
}
