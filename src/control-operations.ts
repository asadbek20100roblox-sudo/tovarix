import type { Language } from './labels';

export type NoticeKind = 'update'|'maintenance'|'subscription';
export type NoticeDraft = { title:string; message:string; kind:NoticeKind };
export type RequestStatus = 'PENDING'|'CONTACTED'|'AWAITING_PAYMENT'|'PAYMENT_VERIFIED'|'ACTIVATED'|'REJECTED'|'CANCELLED';

export function emptyNotice():NoticeDraft {
  return {title:'',message:'',kind:'update'};
}
/** Titles are suggestions only. Body prompts must be replaced with the actual details before publication. */
export const noticeTemplates: Record<Language,Record<NoticeKind,{title:string;prompt:string}>>={
  uz:{
    update:{title:'Yangilanish haqida',prompt:'Yangilanishdagi o‘zgarishlar va foydalanuvchilar uchun muhim ma’lumotlarni yozing.'},
    maintenance:{title:'Texnik xizmat haqida',prompt:'Boshlanish va tugash vaqtini, ta’sir qiladigan xizmatlarni yozing.'},
    subscription:{title:'Obuna haqida',prompt:'Kimga taalluqli ekanini va qanday harakat qilish kerakligini yozing.'},
  },
  ru:{
    update:{title:'О новом обновлении',prompt:'Опишите изменения и важную информацию для пользователей.'},
    maintenance:{title:'Техническое обслуживание',prompt:'Укажите время начала и окончания и затронутые сервисы.'},
    subscription:{title:'Информация о подписке',prompt:'Укажите, кого касается сообщение и что нужно сделать.'},
  },
  en:{
    update:{title:'Product update',prompt:'Describe the changes and important information for users.'},
    maintenance:{title:'Maintenance notice',prompt:'Enter the start and end times and affected services.'},
    subscription:{title:'Subscription notice',prompt:'Explain who is affected and what action is needed.'},
  },
};
export function validNotice(draft:NoticeDraft):boolean {
  return draft.title.trim().length>0&&draft.title.length<=120&&draft.message.trim().length>0&&draft.message.length<=2000&&['update','maintenance','subscription'].includes(draft.kind);
}
/** Large integer RPC values are often strings. Never round monetary BigInts, and never display an invalid response as zero. */
export function displayInteger(value:unknown,lang:Language):string {
  if(typeof value==='bigint')return value.toLocaleString(lang);
  if(typeof value==='number'&&Number.isSafeInteger(value))return value.toLocaleString(lang);
  if(typeof value==='string'&&/^-?\d+$/.test(value))return BigInt(value).toLocaleString(lang);
  return '—';
}
export function displayDate(value:unknown,formatter:Intl.DateTimeFormat):string {
  if(typeof value!=='string')return '—';
  const time=Date.parse(value);
  return Number.isFinite(time)?formatter.format(time):'—';
}
export function quotaUsage(used:number,cap:number) {
  if(!Number.isSafeInteger(used)||!Number.isSafeInteger(cap)||used<0||cap<0)return null;
  return {remaining:Math.max(0,cap-used),percent:cap===0?null:Math.round(used/cap*100),progress:Math.min(used,cap)};
}
export function filterRequests<T extends {status:RequestStatus}>(rows:readonly T[],status:RequestStatus|'all'|'open'):T[] {
  if(status==='all')return [...rows];
  if(status==='open')return rows.filter(row=>['PENDING','CONTACTED','AWAITING_PAYMENT','PAYMENT_VERIFIED'].includes(row.status));
  return rows.filter(row=>row.status===status);
}
