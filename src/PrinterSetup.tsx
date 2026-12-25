import {useEffect,useRef,useState} from 'react';
import {browserPrinterUsb,connectUsbPrinter,listAuthorizedPrinters,pairUsbPrinter,readPrinterTransport,rememberPrinterTransport,receiptBands,sendUsbReceipt,type PrinterTransport,type ReceiptDevice,type UsbDevice} from './automatic-receipts';
import type {Language} from './labels';
import {defaults,type PrintOptions} from './retail105';
import {HardwareDiagnostics,openSystemPrintTest} from './HardwareDiagnostics';

const copy={
 uz:['Uskunalar va chek','Manzil','Telefon','Logotip','USB ulanmagan bo‘lsa, tasdiqlangan savdodan keyin tizim chop etish oynasini ochish','Saqlash','Shu qurilmada saqlandi','Fayl yoki xotirani tekshiring','USB / Bluetooth skaner · klaviatura rejimi. Kassa tortmasi uchun mos drayver kerak.','Olib tashlash'],
 ru:['Оборудование и чек','Адрес','Телефон','Логотип','Открывать системную печать после подтверждённой продажи, если USB-принтер не подключён','Сохранить','Сохранено на этом устройстве','Проверьте файл или доступ к памяти','USB / Bluetooth-сканер в режиме клавиатуры. Для денежного ящика нужен совместимый драйвер.','Убрать'],
 en:['Hardware and receipts','Address','Phone','Logo','Open the system print dialog after confirmed checkout when no USB printer is connected','Save','Saved on this device','Check file or local storage','USB / Bluetooth keyboard scanners. Cash drawer requires a compatible driver.','Remove']
};
const usbCopy={
 uz:['USB ESC/POS printerni ulash','Ulanishni uzish','Shu seansda faqat tasdiqlangan savdo cheki ushbu termoprinterga avtomatik yuboriladi. Faqat 58/80 mm ESC/POS (GS v 0) printerini tanlang.','Printer ulanmagan. Elektron chek baribir tayyor bo‘ladi.','WebUSB bu brauzerda mavjud emas. Tizim orqali chop eting yoki PDF saqlang.'],
 ru:['Подключить USB-принтер ESC/POS','Отключить','В этом сеансе только чеки подтверждённых продаж автоматически отправляются на этот термопринтер. Выберите ESC/POS (GS v 0), 58 или 80 мм.','USB-принтер не подключён. Электронный чек останется доступен.','WebUSB недоступен в этом браузере. Используйте системную печать или PDF.'],
 en:['Connect USB ESC/POS printer','Disconnect','Only confirmed sale receipts automatically print on this thermal printer for the current session. Select a 58/80 mm ESC/POS (GS v 0) printer only.','USB printer not connected. Your digital receipt remains available.','WebUSB is unavailable in this browser. Use system printing or PDF.']
};
const printerCopy={
 uz:{heading:'Printerni tanlash',usb:'USB termoprinter',system:'Tizim orqali chop etish / PDF',systemInfo:'Wi-Fi, USB yoki Bluetooth printerini Android yoki kompyuter chop etish xizmatiga avval qo‘shing. Model va xizmat mos bo‘lsa, tizim oynasidan tanlaysiz. TOVARIX Bluetooth printerini bevosita qidirmaydi.',chooseSystem:'Tizim chop etish usulini tanlash',testSystem:'Tizim printerini tanlash · test',last:'Oxirgi tanlangan usul',permission:'Brauzer USB ruxsatini so‘rashi mumkin. Androidda USB OTG kabeli kerak bo‘lishi mumkin.',authorized:'Ruxsat berilgan USB printerlarini ko‘rish',onlyAuthorized:'Faqat shu saytga oldin ruxsat berilgan va hozir ulangan mos USB qurilmalar. Yangi qurilmani brauzer tanlovida toping.',search:'Nom bo‘yicha izlash',select:'Printerni tanlang',connect:'Tanlangan printerni ulash',empty:'Ruxsat berilgan mos USB printer topilmadi. Printerni ulang va brauzer tanlovini oching.',noMatch:'Qidiruv bo‘yicha printer topilmadi.',busy:'Band',switchFirst:'Boshqa printerni tanlashdan oldin amaldagini uzing.',testUsb:'USB test cheki (savdosiz)',testTitle:'TEST · FISKAL CHEK EMAS',testBody:'Qog‘ozni va matnni tekshiring.',testInfo:'Test tanlangan qog‘oz kengligidan foydalanadi; savdo uchun yangi kenglikni saqlang.',testSent:'Test ma’lumoti USB orqali yuborildi. Qog‘ozda chiqqanini tekshiring.',testFailed:'Test tasdiqlanmadi. Qayta urinishdan oldin qog‘ozni tekshiring; avtomatik takror yuborilmaydi.',loaded:'Ro‘yxat yangilandi.',loadFailed:'Ruxsat berilgan qurilmalar ro‘yxatini olib bo‘lmadi.',connected:'USB printer shu seansga ulandi. Chop etish hali sinovdan o‘tmagan.',pairCancelled:'Printer tanlanmadi.',pairFailed:'USB printer ulanib bo‘lmadi. ESC/POS mosligi, kabel, USB ruxsati va drayverni tekshiring.',detached:'USB qurilma uzildi. Qayta ulashni o‘zingiz tanlang.',disconnected:'USB seans uzildi. Elektron chek mavjud.',systemChosen:'Tizim chop etish usuli tanlandi. Avtomatik oyna uchun belgilashni saqlang.',systemOpened:'Tizim chop etish oynasi ochildi. Printerni yoki PDF ni tanlang.',systemFailed:'Tizim chop etish oynasini ochib bo‘lmadi. Brauzer va chop etish xizmatini tekshiring.',demo:'Demo rejimida faqat tizim chop etish testi mavjud.',loading:'Bajarilmoqda…',unnamed:'USB printer'},
 ru:{heading:'Выбор принтера',usb:'USB-термопринтер',system:'Системная печать / PDF',systemInfo:'Сначала добавьте Wi-Fi, USB или Bluetooth-принтер в службу печати Android или компьютера. Если модель и служба совместимы, выберите его в системном окне. TOVARIX не ищет Bluetooth-принтеры напрямую.',chooseSystem:'Выбрать системную печать',testSystem:'Выбрать системный принтер · тест',last:'Последний выбранный способ',permission:'Браузер может запросить разрешение USB. На Android может потребоваться USB OTG-кабель.',authorized:'Показать разрешённые USB-принтеры',onlyAuthorized:'Только подключённые совместимые USB-устройства, которым ранее разрешили доступ с этого сайта. Новый принтер ищите через выбор браузера.',search:'Поиск по названию',select:'Выберите принтер',connect:'Подключить выбранный принтер',empty:'Разрешённых совместимых USB-принтеров нет. Подключите принтер и откройте выбор браузера.',noMatch:'По запросу ничего не найдено.',busy:'Занят',switchFirst:'Сначала отключите текущий USB-принтер, чтобы выбрать другой.',testUsb:'Тестовый USB-чек (без продажи)',testTitle:'ТЕСТ · НЕФИСКАЛЬНЫЙ ЧЕК',testBody:'Проверьте бумагу и читаемость текста.',testInfo:'Тест использует выбранную ширину бумаги. Для продаж сохраните новую ширину.',testSent:'Данные теста отправлены по USB. Проверьте, вышел ли чек на бумаге.',testFailed:'Печать теста не подтверждена. Проверьте бумагу перед повтором; автоматически ничего не отправляется.',loaded:'Список обновлён.',loadFailed:'Не удалось получить список разрешённых устройств.',connected:'USB-принтер подключён на этот сеанс. Печать ещё не проверена.',pairCancelled:'Принтер не выбран.',pairFailed:'Не удалось подключить USB-принтер. Проверьте ESC/POS, кабель, разрешение USB и драйвер.',detached:'USB-устройство отключено. Для повторного подключения выберите его вручную.',disconnected:'USB-сеанс завершён. Электронный чек доступен.',systemChosen:'Выбрана системная печать. Для автооткрытия окна сохраните флажок ниже.',systemOpened:'Системное окно печати вызвано. Выберите принтер или PDF.',systemFailed:'Не удалось открыть системное окно печати. Проверьте браузер и службу печати.',demo:'В деморежиме доступен только тест системной печати.',loading:'Выполняется…',unnamed:'USB-принтер'},
 en:{heading:'Choose a printer',usb:'USB thermal printer',system:'System printing / PDF',systemInfo:'First add your Wi-Fi, USB or Bluetooth printer to the Android or computer print service. If the service and model are compatible, select it in the system dialog. TOVARIX does not discover Bluetooth printers directly.',chooseSystem:'Use system printing',testSystem:'Choose system printer · test',last:'Last selected method',permission:'The browser may request USB permission. Android may require a USB OTG cable.',authorized:'Show authorized USB printers',onlyAuthorized:'Only attached compatible USB devices previously authorized for this site. Use the browser chooser to find a new device.',search:'Search by name',select:'Choose a printer',connect:'Connect selected printer',empty:'No authorized compatible USB printers found. Attach a printer and open the browser chooser.',noMatch:'No matching printer.',busy:'Busy',switchFirst:'Disconnect the current USB printer before choosing another.',testUsb:'USB test receipt (no sale)',testTitle:'TEST · NON-FISCAL RECEIPT',testBody:'Check the paper and text readability.',testInfo:'This test uses the selected paper width; save the new width before using it for sales.',testSent:'Test data sent over USB. Check whether the paper printed.',testFailed:'Test printing was not confirmed. Check the paper before retrying; nothing is retried automatically.',loaded:'List refreshed.',loadFailed:'Could not read the authorized devices.',connected:'USB printer connected for this session. Printing has not been verified yet.',pairCancelled:'No printer selected.',pairFailed:'Could not connect the USB printer. Check ESC/POS compatibility, cable, USB permission and driver.',detached:'USB device disconnected. Reconnect it manually if needed.',disconnected:'USB session ended. The digital receipt remains available.',systemChosen:'System printing selected. Save the checkbox below to auto-open the dialog.',systemOpened:'System print dialog requested. Choose a printer or PDF.',systemFailed:'Could not open the system print dialog. Check your browser and print service.',demo:'Only system printing tests are available in demo mode.',loading:'Working…',unnamed:'USB printer'}
} as const;
type PrinterMessage='testSent'|'testFailed'|'loaded'|'loadFailed'|'connected'|'pairCancelled'|'pairFailed'|'detached'|'disconnected'|'systemChosen'|'systemOpened'|'systemFailed';

export function PrinterSetup({scope,lang,value=defaults,update,usbPrinter,onUsb}:{usbPrinter?:ReceiptDevice;onUsb?:(d?:ReceiptDevice)=>void;scope:string;lang:Language;value?:PrintOptions;update:(v:PrintOptions)=>void}){
 const [draft,set]=useState(value),[msg,report]=useState(''),[busy,lock]=useState(false);
 const [devices,setDevices]=useState<UsbDevice[]>(),[query,search]=useState(''),[selected,select]=useState('');
 const [deviceMessage,setDeviceMessage]=useState<PrinterMessage>(),[last,setLast]=useState(()=>readPrinterTransport(scope));
 const live=useRef(false),running=useRef(false);
 useEffect(()=>{live.current=true;return ()=>{live.current=false}},[]);
 useEffect(()=>{
  if(!usbPrinter)return;
  return usbPrinter.onDisconnect?.(()=>{
    if(live.current){onUsb?.(undefined);setDevices(undefined);select('');setDeviceMessage('detached')}
  });
 },[usbPrinter,onUsb]);
 const t=copy[lang],u=usbCopy[lang],w=printerCopy[lang];
 const usb=browserPrinterUsb();
 function start(){if(running.current)return false;running.current=true;lock(true);return true}
 function stop(){running.current=false;if(live.current)lock(false)}
 function remember(mode:PrinterTransport){rememberPrinterTransport(scope,mode);setLast(mode)}
 function deviceLabel(device:UsbDevice,index:number){
  const model=[device.vendorId,device.productId].every(id=>Number.isInteger(id))?
    ' · '+device.vendorId!.toString(16).padStart(4,'0')+':'+device.productId!.toString(16).padStart(4,'0'):'';
  return (device.productName?.trim().slice(0,120)||w.unnamed)+' · '+String(index+1)+model+(device.opened?' · '+w.busy:'');
 }
 const visible=(devices??[]).map((device,index)=>({device,index,label:deviceLabel(device,index)}))
  .filter(row=>row.label.toLocaleLowerCase(lang).includes(query.trim().toLocaleLowerCase(lang)));
 const pick=visible.find(row=>String(row.index)===selected&&!row.device.opened)?.device;
 async function refresh(){
  if(!usb?.getDevices||!onUsb||usbPrinter||!start())return;
  setDeviceMessage(undefined);setDevices(undefined);select('');search('');
  try{const result=await listAuthorizedPrinters(usb);if(live.current){setDevices(result);setDeviceMessage('loaded')}}
  catch{if(live.current)setDeviceMessage('loadFailed')}
  finally{stop()}
 }
 async function pair(device?:UsbDevice){
  if(!usb||!onUsb||usbPrinter||!start())return;
  setDeviceMessage(undefined);
  try{
   // The chooser call happens directly in the click handler, before any await.
   const session=await (device?connectUsbPrinter(usb,device):pairUsbPrinter(usb));
   if(live.current){onUsb(session);remember('usb');setDevices(undefined);select('');search('');setDeviceMessage('connected')}
   else await session.disconnect();
  }catch(error){
   if(live.current)setDeviceMessage(!device&&error instanceof DOMException&&['NotFoundError','AbortError'].includes(error.name)?'pairCancelled':'pairFailed');
  }finally{stop()}
 }
 async function disconnect(useSystem=false){
  if(!start())return;
  try{
    // End only this app's session. Browser permission is not silently revoked.
    if(usbPrinter){onUsb?.(undefined);await usbPrinter.disconnect()}
    if(live.current){
      if(useSystem)remember('system');
      setDevices(undefined);select('');search('');
      setDeviceMessage(useSystem?'systemChosen':'disconnected');
    }
  }finally{stop()}
 }
 async function testUsb(){
  if(!usbPrinter||!start())return;
  setDeviceMessage(undefined);
  try{
   // Synthetic text only: no real store/customer/sale data, drawer, cut or fiscal command.
   await sendUsbReceipt(usbPrinter,receiptBands('TOVARIX\n'+w.testTitle+'\n'+draft.width+' mm\n'+w.testBody,draft.width));
   if(live.current)setDeviceMessage('testSent');
  }catch{
   // A failed/partial transfer is uncertain; never retry or silently route to the OS.
   if(live.current){onUsb?.(undefined);setDeviceMessage('testFailed')}
   await usbPrinter.disconnect();
  }finally{stop()}
 }
 function testSystem(){
  if(running.current)return;
  setDeviceMessage(openSystemPrintTest(draft.width,w.testTitle+' · '+draft.width+' mm')?'systemOpened':'systemFailed');
 }
 async function logo(file:File){
  if(!start())return;
  try{
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>3000000)throw Error();
   const bitmap=await createImageBitmap(file);
   try{
    const c=document.createElement('canvas'),ratio=Math.min(1,280/bitmap.width,140/bitmap.height);
    c.width=Math.max(1,Math.round(bitmap.width*ratio));c.height=Math.max(1,Math.round(bitmap.height*ratio));
    c.getContext('2d')!.drawImage(bitmap,0,0,c.width,c.height);
    if(live.current){set(o=>({...o,logo:c.toDataURL()}));report('')}
   }finally{bitmap.close()}
  }catch{if(live.current)report(t[7])}finally{stop()}
 }
 return <section className="print-setup"><h3>{t[0]}</h3>
 <p>{t[8]}</p>
 <div className="printer-connection no-print">
  <h3>{w.heading}</h3>
  {last&&<small>{w.last}: {w[last]}</small>}
  {onUsb?<div className="printer-transport">
    <h4>{w.usb}</h4>
    {usb?<><p className="printer-status">{usbPrinter?u[2]:u[3]}</p>
    <small>{w.permission}</small>
    {usbPrinter?<><strong className="printer-device-name">{usbPrinter.productName||w.unnamed}</strong>
      <button type="button" disabled={busy} onClick={()=>void disconnect()}>{u[1]} · {usbPrinter.productName||'USB'}</button>
      <small>{w.switchFirst}</small>
      <button type="button" disabled={busy} onClick={()=>void testUsb()}>{w.testUsb}</button>
      <small>{w.testInfo}</small></>:<>
      <button type="button" className="primary-button" disabled={busy} onClick={()=>void pair()}>{u[0]}</button>
      {usb.getDevices&&<>
        <button type="button" disabled={busy} onClick={()=>void refresh()}>{w.authorized}</button>
        <small>{w.onlyAuthorized}</small>
        {devices!==undefined&&(devices.length?<>
          <label>{w.search}<input type="search" value={query} maxLength={120} disabled={busy} onChange={e=>{search(e.target.value);select('')}}/></label>
          {visible.length?<><label>{w.select}<select value={selected} disabled={busy} onChange={e=>select(e.target.value)}>
            <option value="">{w.select}</option>
            {visible.map(row=><option key={row.index} value={String(row.index)} disabled={row.device.opened}>{row.label}</option>)}
          </select></label>
          <button type="button" disabled={busy||!pick} onClick={()=>{if(pick)void pair(pick)}}>{w.connect}</button></>:<p>{w.noMatch}</p>}
        </>:<p>{w.empty}</p>)}
      </>}
    </>}</>:<p>{u[4]}</p>}
  </div>:<p>{w.demo}</p>}
  <div className="printer-transport">
    <h4>{w.system}</h4><p>{w.systemInfo}</p>
    <button type="button" disabled={busy} onClick={()=>void disconnect(true)}>{w.chooseSystem}</button>
    <button type="button" disabled={busy} onClick={testSystem}>{w.testSystem}</button>
  </div>
  {busy&&<p role="status">{w.loading}</p>}
  {deviceMessage&&<p role={['loadFailed','pairFailed','testFailed','systemFailed','detached'].includes(deviceMessage)?'alert':'status'} className="printer-status">{w[deviceMessage]}</p>}
 </div>
 <label>{t[1]}<input maxLength={160} value={draft.address} onChange={e=>set({...draft,address:e.target.value})}/></label>
 <label>{t[2]}<input type="tel" maxLength={32} value={draft.phone} onChange={e=>set({...draft,phone:e.target.value})}/></label>
 <label>{t[3]}<input type="file" disabled={busy} accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void logo(f);e.target.value=''}}/></label>
 {draft.logo&&<div><img className="slip-logo" alt={t[3]} src={draft.logo}/><button onClick={()=>set({...draft,logo:''})}>{t[9]}</button></div>}
 <select aria-label={t[0]+" · mm"} value={draft.width} onChange={e=>set({...draft,width:Number(e.target.value) as 58|80})}><option value={58}>58 mm</option><option value={80}>80 mm</option></select>
 <label><input type="checkbox" checked={draft.auto} onChange={e=>set({...draft,auto:e.target.checked})}/> {t[4]}</label>
 <button disabled={busy} className="primary-button" onClick={()=>{
  try{localStorage.setItem('tvx.print.'+scope,JSON.stringify(draft));update(draft);report(t[6])}catch{report(t[7])}
 }}>{t[5]}</button>
 {msg&&<output>{msg}</output>}
 <HardwareDiagnostics key={draft.width} lang={lang} paper={draft.width}/>
 </section>
}
