import {markIdentity} from './retail105';
import { useEffect, useRef, useState } from 'react';
import type { Language } from './labels';

const copy = {
  uz: ['Uskunalar', 'Kamerani tekshirish', 'To‘xtatish', 'HID tekshiruvi', 'Kodni skanerlang va Enter tugmasini bosing', 'Test sahifasini chop etish', 'Kameraga ruxsat bering va qayta urinib ko‘ring.', 'Kamerani ishga tushirib bo‘lmadi.', 'Chop etish oynasini ochib bo‘lmadi. Brauzer sozlamalarini tekshiring.'],
  ru: ['Оборудование', 'Проверить камеру', 'Остановить', 'Проверка HID', 'Отсканируйте код и нажмите Enter', 'Печать тестовой страницы', 'Разрешите доступ к камере и повторите.', 'Не удалось запустить камеру.', 'Не удалось открыть окно печати. Проверьте настройки браузера.'],
  en: ['Hardware', 'Test camera', 'Stop', 'HID test', 'Scan a code and press Enter', 'Print test page', 'Allow camera access and retry.', 'Could not start the camera.', 'Could not open the print window. Check browser settings.'],
} as const;

// Opens only a synthetic test document on an explicit user action.
export function openSystemPrintTest(width:58|80,description:string):boolean {
  try{
    const page = window.open('', '_blank', 'popup');
    if (!page) return false;
    page.opener = null;
    page.document.title = 'TOVARIX · ' + description;
    const style = page.document.createElement('style');
    style.textContent = `@page{margin:0}body{box-sizing:border-box;width:${width}mm;margin:0;padding:3mm;font:11px system-ui;color:#000;overflow-wrap:anywhere}h1{font-size:15px}`;
    page.document.head.append(style);
    const title = page.document.createElement('h1');
    title.textContent = 'TOVARIX';
    page.document.body.append(title, description);
    page.print();
    return true;
  }catch{return false}
}

export function HardwareDiagnostics({ lang,paper=80 }: { lang: Language;paper?:58|80 }) {
  const t = copy[lang];
  const video = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [width, setWidth] = useState<58 | 80>(paper);
  useEffect(() => {
    const element = video.current;
    if (!active || !element) return;
    let disposed = false;
    let stop: (() => void) | undefined;
    const failed = (problem: unknown) => {
      if (disposed) return;
      setError(problem instanceof DOMException && problem.name === 'NotAllowedError' ? t[6] : t[7]);
      setActive(false);
    };
    void import('./hardware').then(async ({ openScanner }) => {
      if (disposed) return;
      const handle = await openScanner(element, value => {
        if (disposed) return;
        setCode(value);
        setActive(false);
      }, failed);
      if (disposed) handle();
      else stop = handle;
    }).catch(failed);
    return () => { disposed = true; stop?.(); };
  }, [active]);

  function printTest() {
    setError(openSystemPrintTest(width,t[5])?'':t[8]);
  }

  return <details><summary>{t[0]}</summary>
    <div className="controls">
      <button onClick={() => { setError(''); setActive(!active); }} aria-pressed={active}>{t[active ? 2 : 1]}</button>
      <select aria-label="mm" value={width} onChange={event => setWidth(Number(event.target.value) as 58 | 80)}>
        <option value={58}>58 mm</option><option value={80}>80 mm</option>
      </select>
      <button onClick={printTest}>{t[5]}</button>
      <form onSubmit={e => {
        e.preventDefault();
        const form = e.currentTarget;
        setCode(String(new FormData(form).get('hid')).trim());
        form.reset();
      }}>
        <input name="hid" aria-label={t[3]} placeholder={t[4]} required maxLength={1024} autoComplete="off" />
      </form>
    </div>
    {active && <video ref={video} muted playsInline />}
    {code && <output>{markIdentity(code)?'GTIN · '+markIdentity(code)?.gtin+' · ASL BELGISI — '+({uz:'tekshirilmagan',ru:'не проверено',en:'unverified'})[lang]:code.slice(0,24)}</output>}
    {error && <p role="alert">{error}</p>}
  </details>;
}
