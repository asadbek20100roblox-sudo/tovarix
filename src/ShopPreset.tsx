import type {Language} from './labels';

const names={
 uz:['Supermarket','Oziq-ovqat do‘koni','Elektronika','Kiyim va poyabzal','Ulgurji savdo','Qurilish mollari','Avto ehtiyot qismlar','Kosmetika','Dorixona','Boshqa','Bozor','Mato do‘koni','Kanselyariya'],
 ru:['Супермаркет','Продуктовый магазин','Электроника','Одежда и обувь','Оптовая торговля','Стройматериалы','Автозапчасти','Косметика','Аптека','Другой','Базар','Магазин тканей','Канцтовары'],
 en:['Supermarket','Grocery','Electronics','Clothing and footwear','Wholesale','Construction supplies','Auto parts','Cosmetics','Pharmacy','Other','Bazaar','Textiles','Stationery']
};
const types=['supermarket','grocery','electronics','apparel','wholesale','construction','auto','cosmetics','pharmacy','other','bazaar','textiles','stationery'];
const suggested=['dona kg litr','kg dona litr','dona to‘plam','dona juft','quti blok qop','m m² m³ kg','dona to‘plam','dona ml','qadoq dona','dona kg','kg qop dona','m cm rulon','dona quti'];
export function serverType(type:string){return types.slice(0,10).includes(type)?type:'other'}
export function presetUnits(type:string){return (suggested[types.indexOf(type)]||'dona').split(' ')}
export function rememberPreset(user:string,business:string,type:string){
 try{localStorage.setItem('tv.preset.'+user+'.'+business,type)}catch{/* device preference */}
}
export function readPreset(user:string,business:string){
 try{return localStorage.getItem('tv.preset.'+user+'.'+business)||'other'}catch{return 'other'}
}
export function ShopPreset({lang,value,change}:{lang:Language;value:string;change:(type:string)=>void}){
 return <label>{{uz:'Do‘kon shabloni · shu qurilma',ru:'Шаблон магазина на этом устройстве',en:'Shop preset on this device'}[lang]}
 <select name="businessType" value={value} onChange={e=>change(e.target.value)}>
 {types.map((type,i)=><option key={type} value={type}>{names[lang][i]}</option>)}
 </select><small>{presetUnits(value).join(' · ')} · {['electronics','apparel','cosmetics','stationery'].includes(value)?'40 × 30':'50 × 30'} mm</small></label>
}
