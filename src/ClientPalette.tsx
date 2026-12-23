import {useState,useCallback} from 'react';
import {Check,Palette} from 'lucide-react';
import type {Language} from './labels';
import {palettes,readPalette,selectPalette,type ClientPalette} from './client-palette';
export type PaletteControls={palette:ClientPalette;choosePalette:(value:ClientPalette)=>void};
const colors={green:'#216c52',blue:'#285ce1',red:'#a9363f',gray:'#576371',black:'#171b1d'};
const names={uz:['Yashil','Ko‘k','Qizil','Kulrang','Qora'],ru:['Зелёный','Синий','Красный','Серый','Чёрный'],en:['Green','Blue','Red','Gray','Black']};
const label={uz:'Rang mavzusi',ru:'Цветовая тема',en:'Color theme'};
export function useClientPalette(dark:boolean,setDark:(value:boolean)=>void):PaletteControls{
 const [palette,setPalette]=useState(()=>readPalette(localStorage,dark));
 const choosePalette=useCallback((value:ClientPalette)=>{setPalette(value);setDark(selectPalette(localStorage,value));},[setDark]);
 return {palette,choosePalette};
}
export function PalettePicker({lang,palette,choosePalette}:{lang:Language}&PaletteControls){
 return <div className="client-palette-picker" role="group" aria-label={label[lang]}><div className="client-palette-label"><Palette size={19} aria-hidden="true"/><div><strong>{label[lang]}</strong><small>{names[lang][palettes.indexOf(palette)]}</small></div></div><div className="client-palette-swatches">{palettes.map((p,i)=><button key={p} type="button" className="client-palette-swatch" style={{'--swatch':colors[p]} as React.CSSProperties} aria-label={names[lang][i]} title={names[lang][i]} aria-pressed={palette===p} onClick={()=>choosePalette(p)}>{palette===p&&<Check size={16} aria-hidden="true"/>}</button>)}</div></div>;
}
