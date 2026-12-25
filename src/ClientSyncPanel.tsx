import {AlertCircle,CheckCircle2,Clock3,Cloud,RefreshCw,Wifi,WifiOff} from 'lucide-react';
import type {Language} from './labels';
import {syncPanelView,syncQueueCounts,type QueueStatusEntry,type SyncPanelInput,type SyncPanelState} from './client-sync-view';
import './client-sync-panel.css';

const copy={
 uz:{
  title:'Shu qurilmadagi savdolar navbati',scope:'Shu qurilmadagi joriy hisob, biznes va filial.',online:'Qurilma tarmoqda',offline:'Qurilma tarmoqdan uzilgan',
  states:{loading:'Mahalliy navbat o‘qilmoqda',unavailable:'Mahalliy navbatni o‘qib bo‘lmadi',offline:'Tarmoq yo‘q — yuborish to‘xtatilgan',syncing:'Saqlangan savdolar yuborilmoqda',error:'Oxirgi sinxronlash urinishida xatolik',waiting:'Server tasdig‘i kutilayotgan savdolar bor',review:'Almashtirilmagan rad etilgan urinishlar bor',idle:'O‘qilgan navbatda server tasdig‘ini kutayotgan savdo yo‘q'},
  pending:'Server tasdig‘i kutilmoqda',pendingHelp:'Qurilmada saqlangan, server tasdig‘i hali olinmagan.',
  rejected:'Rad etilgan urinishlar',unresolved:'Almashtirilmagan',rejectedHelp:'Tarixdagi rad etilgan so‘rovlar, shu jumladan almashtirilganlari.',
  confirmed:'Server tasdiqlagan',confirmedHelp:'Mahalliy tarixdagi tasdiqlangan savdolar (odatda oxirgi 50 tagacha).',
  counts:'Oxirgi o‘qilgan mahalliy navbat',unknown:'Mahalliy navbat o‘qilmaguncha sonlar noma’lum.',
  retry:'Navbatni qayta yuborish',history:'Oxirgi sinxronlash tarixini ochish',
  recovery:'Ilova ochiq paytda va aloqa tiklanganda saqlangan so‘rovlarni yuborishga urinadi. Savdoni boshidan qayta kiritmang.',
  preserve:'Tasdiqlanmagan yoki tekshirilmagan urinishlar bor ekan, brauzer yoki ilova ma’lumotlarini o‘chirmang.',
  check:'Kassa va telefonni tekshirish',checkText:'Tarmoqda bo‘lish ombor yoki boshqa qurilma ma’lumotlari yangilanganini tasdiqlamaydi. Boshqa qurilmada ayni biznes va filialni oching, server tasdiqlagach savdo ro‘yxatida o‘sha savdo borligini tekshiring. Bu ekran boshqa qurilmalarni tekshirmaydi.',
 },
 ru:{
  title:'Очередь продаж этого устройства',scope:'Текущий аккаунт, бизнес и филиал на этом устройстве.',online:'Устройство в сети',offline:'Устройство вне сети',
  states:{loading:'Читаем локальную очередь',unavailable:'Не удалось прочитать локальную очередь',offline:'Нет сети — отправка приостановлена',syncing:'Отправляем сохранённые продажи',error:'Последняя попытка синхронизации завершилась ошибкой',waiting:'Есть продажи, ожидающие подтверждения сервера',review:'Есть отклонённые попытки без замены',idle:'В прочитанной очереди нет продаж, ожидающих подтверждения'},
  pending:'Ожидают подтверждения сервера',pendingHelp:'Сохранены на устройстве, подтверждение сервера пока не получено.',
  rejected:'Отклонённые попытки',unresolved:'Без оформленной замены',rejectedHelp:'Записи отклонённых запросов в истории, в том числе заменённых.',
  confirmed:'Подтверждены сервером',confirmedHelp:'Подтверждённые продажи в локальной истории (обычно до 50 последних).',
  counts:'Последняя прочитанная локальная очередь',unknown:'Количество неизвестно, пока очередь не прочитана.',
  retry:'Повторить отправку очереди',history:'Открыть недавнюю историю синхронизации',
  recovery:'Пока приложение открыто и при восстановлении связи оно пытается отправить сохранённые запросы. Не вводите ту же продажу заново.',
  preserve:'Не очищайте данные браузера или приложения, пока есть неподтверждённые продажи или попытки, требующие проверки.',
  check:'Проверка кассы и телефона',checkText:'Наличие сети не подтверждает актуальность остатков и данных другого устройства. Откройте тот же бизнес и филиал на другом устройстве и после подтверждения сервером проверьте, появилась ли продажа в списке. Этот экран не проверяет другие устройства.',
 },
 en:{
  title:'Sales queue on this device',scope:'The current account, business and branch on this device.',online:'Device is online',offline:'Device is offline',
  states:{loading:'Reading the local queue',unavailable:'The local queue could not be read',offline:'No network — sending paused',syncing:'Sending saved sales',error:'The last synchronization attempt failed',waiting:'Sales are waiting for server confirmation',review:'Some rejected attempts have no replacement',idle:'No sales awaiting confirmation in the loaded queue'},
  pending:'Awaiting server confirmation',pendingHelp:'Stored on this device; server confirmation has not been received.',
  rejected:'Rejected attempts',unresolved:'Without a recorded replacement',rejectedHelp:'Rejected requests in local history, including replaced ones.',
  confirmed:'Server confirmed',confirmedHelp:'Confirmed sales retained locally (normally up to the latest 50).',
  counts:'Most recently loaded local queue',unknown:'Counts are unknown until the queue can be read.',
  retry:'Retry sending the queue',history:'Open recent sync history',
  recovery:'While the app is open and when connectivity returns, it attempts to send saved requests. Do not enter the same sale again.',
  preserve:'Do not clear browser or app data while sales remain unconfirmed or attempts need review.',
  check:'Check your POS and phone',checkText:'Network access does not verify inventory freshness or data on another device. Open the same business and branch on the other device, then check its sales list for the sale after server confirmation. This screen does not verify other devices.',
 }
} as const satisfies Record<Language,{
 title:string;scope:string;online:string;offline:string;states:Record<SyncPanelState,string>;
 pending:string;pendingHelp:string;rejected:string;unresolved:string;rejectedHelp:string;
 confirmed:string;confirmedHelp:string;counts:string;unknown:string;retry:string;history:string;
 recovery:string;preserve:string;check:string;checkText:string;
}>;

export function ClientSyncPanel({lang,queue,queueReady,online,syncState,busy,retry,showHistory}:Omit<SyncPanelInput,'counts'>&{
 lang:Language;queue:readonly QueueStatusEntry[];retry:()=>void;showHistory:()=>void;
}){
 const t=copy[lang],counts=syncQueueCounts(queue);
 const view=syncPanelView({queueReady,online,syncState,busy,counts});
 const format=new Intl.NumberFormat(lang);
 const StateIcon=view.state==='idle'?CheckCircle2:view.state==='error'||view.state==='unavailable'||view.state==='review'?AlertCircle:view.state==='syncing'?RefreshCw:Clock3;
 const NetworkIcon=online?Wifi:WifiOff;
 return <section className="tvx-sync-panel" aria-label={t.title}>
  <header className="tvx-sync-header">
   <div className="tvx-sync-cloud"><Cloud size={24} aria-hidden="true"/></div>
   <div><h3>{t.title}</h3><p>{t.scope}</p></div>
  </header>
  <div className="tvx-sync-network"><NetworkIcon size={18} aria-hidden="true"/><span>{online?t.online:t.offline}</span></div>
  <div className="tvx-sync-state" data-state={view.state} role="status">
    <StateIcon aria-hidden="true" size={20}/><strong>{t.states[view.state]}</strong>
  </div>
  <div className="tvx-sync-counts-title">{view.showCounts?t.counts:t.unknown}</div>
  <div className="tvx-sync-metrics">
    {([
      {key:'pending',label:t.pending,help:t.pendingHelp},
      {key:'rejected',label:t.rejected,help:t.rejectedHelp},
      {key:'confirmed',label:t.confirmed,help:t.confirmedHelp},
    ] as const).map(row=><article className="tvx-sync-metric" data-kind={row.key} key={row.key}>
     <span>{row.label}</span><strong>{view.showCounts?format.format(counts[row.key]):'—'}</strong>
     <small>{row.help}</small>
     {row.key==='rejected'&&view.showCounts&&counts.unresolved>0&&<small>{t.unresolved}: {format.format(counts.unresolved)}</small>}
    </article>)}
  </div>
  <div className="tvx-sync-actions">
    <button type="button" disabled={!view.canRetry} className="primary-button" onClick={()=>{if(view.canRetry)retry()}}><RefreshCw size={18} aria-hidden="true"/>{t.retry}</button>
    {view.showCounts&&queue.length>0&&<button type="button" aria-controls="sale-queue" onClick={showHistory}>{t.history}</button>}
  </div>
  <p className="tvx-sync-note">{t.recovery}</p>
  {view.showCounts&&(counts.pending>0||counts.unresolved>0)&&<p className="tvx-sync-warning"><AlertCircle size={18} aria-hidden="true"/><span>{t.preserve}</span></p>}
  <details className="tvx-sync-explain"><summary>{t.check}</summary><p>{t.checkText}</p></details>
 </section>;
}
