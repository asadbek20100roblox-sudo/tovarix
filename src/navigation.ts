import { Boxes, ChartNoAxesCombined, CircleHelp, ClipboardList, Grid2X2, House, Package, ReceiptText, Settings, Sparkles, Store, Truck, Users, Wallet } from 'lucide-react';
import type { Language } from './labels';

export const groups = [
  { id:'home', icon:House, tabs:[0], labels:['Bosh sahifa','Главная','Overview'] },
  { id:'sales', icon:ReceiptText, tabs:[1,14], labels:['Savdo','Продажи','Sales'] },
  { id:'products', icon:Package, tabs:[2,3,10,7], labels:['Mahsulotlar','Товары','Products'] },
  { id:'finance', icon:Wallet, tabs:[15,12], labels:['Moliya','Финансы','Finance'] },
  { id:'analytics', icon:ChartNoAxesCombined, tabs:[11], labels:['Tahlil','Аналитика','Analytics'] },
  { id:'tools', icon:Grid2X2, tabs:[6,8,4,9,13,5], labels:['Barcha funksiyalar','Все функции','All tools'] },
] as const;
export const icons = [House,ReceiptText,Package,Boxes,Store,Settings,Users,Truck,Users,Sparkles,ClipboardList,ChartNoAxesCombined,Wallet,CircleHelp,ReceiptText,Wallet];
export const settingsTab = 5;
export const languageIndex = {uz:0,ru:1,en:2} satisfies Record<Language,number>;
export type Group = typeof groups[number];
export type Access = 'open'|'plan'|'hidden';

const requirements: Record<number,readonly string[]> = {
  1:['sell'], 4:['stores'], 6:['customer'], 7:['supplier'], 8:['staff'], 9:['ai'], 10:['inventory'],
  11:['analytics'], 12:['analytics'], 14:['sell','analytics'], 15:['customer'],
};
export function toolAccess(tab:number,owner:boolean,permissions:readonly string[],limitedToStores:boolean,purchases?:boolean,suppliers?:boolean):Access {
  if (!owner && (tab===9||tab===15)&&limitedToStores) return 'hidden';
  if (!owner && requirements[tab] && !requirements[tab].some(permission=>permissions.includes(permission))) return 'hidden';
  return (tab===10 && purchases===false)||(tab===7 && suppliers===false) ? 'plan' : 'open';
}

// Navigation history is a device preference only: store numeric tool IDs,
// never record customer, product, transaction, page query or amount data.
const recentToolsLimit=4;
const recentKey=(scope:string)=>'tovarix.recent-tools.'+scope;
function normalizeRecentTools(input:unknown):number[] {
  if(!Array.isArray(input))return [];
  const result:number[]=[];
  for(const id of input){
    if(typeof id!=='number'||!Number.isInteger(id)||id<1||id>=icons.length||result.includes(id))continue;
    result.push(id);
    if(result.length===recentToolsLimit)break;
  }
  return result;
}
export function readRecentToolIds(raw:string|null):number[] {
  try{return normalizeRecentTools(JSON.parse(raw??'[]'))}catch{return []}
}
export function recordRecentTool(input:readonly number[],id:number):number[] {
  if(!Number.isInteger(id)||id<1||id>=icons.length)return normalizeRecentTools(input);
  return normalizeRecentTools([id,...input]);
}
export function readRecentTools(storage:Pick<Storage,'getItem'>,scope:string):number[] {
  try{return scope?readRecentToolIds(storage.getItem(recentKey(scope))):[]}catch{return []}
}
export function writeRecentTools(storage:Pick<Storage,'setItem'|'removeItem'>,scope:string,input:readonly number[]):void {
  const ids=normalizeRecentTools(input);
  if(!scope)return;
  try{if(ids.length)storage.setItem(recentKey(scope),JSON.stringify(ids));else storage.removeItem(recentKey(scope))}
  catch{/* Optional preference storage must not block navigation. */}
}
export function hubToolVisible(title:string|undefined,access:Access,onlyMyPlan:boolean):boolean {
  return Boolean(title)&&access!=='hidden'&&(!onlyMyPlan||access==='open');
}

// A shortened label still begins the accessible name (WCAG Label in Name).
// Include the original tool title to preserve context for screen-reader users.
export function footerToolLabels(lang:Language,group:Group['id'],title:string,warehouseStock=false) {
  const shortTitle=warehouseStock?(lang==='en'?'Stock':title):lang==='uz'&&group==='products'?'Tovarlar':
    lang==='en'&&group==='home'?'Home':lang==='en'&&group==='sales'?'Sales':title;
  return {shortTitle,accessibleTitle:shortTitle===title?undefined:shortTitle+' ('+title+')'};
}

// A local display preference, not a server role, capability or entitlement.
export type MobileWorkspace='all'|'warehouse';
const mobileWorkspaceKey=(operator:string)=>'tovarix.mobile-workspace.'+operator;
export function readMobileWorkspace(storage:Pick<Storage,'getItem'>,operator:string):MobileWorkspace {
  try{return operator&&storage.getItem(mobileWorkspaceKey(operator))==='warehouse'?'warehouse':'all'}
  catch{return 'all'}
}
export function writeMobileWorkspace(storage:Pick<Storage,'setItem'|'removeItem'>,operator:string,mode:MobileWorkspace):void {
  if(!operator)return;
  try{if(mode==='warehouse')storage.setItem(mobileWorkspaceKey(operator),mode);else storage.removeItem(mobileWorkspaceKey(operator))}
  catch{/* Storage is optional. The in-session preference still applies. */}
}
export function warehouseShortcutIds(pages:readonly string[],access:(id:number)=>Access):number[] {
  return [3,2,10,7].filter(id=>Boolean(pages[id])&&access(id)==='open');
}
export function mobileProductTarget(mode:MobileWorkspace,pages:readonly string[],access:(id:number)=>Access):2|3 {
  return mode==='warehouse'&&Boolean(pages[3])&&access(3)==='open'?3:2;
}
