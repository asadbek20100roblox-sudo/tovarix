import Markdown from 'react-markdown';
import checklist from './control-legal-checklist.md?raw';
import {resolveDocument, legalRevision} from './legal/catalog';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Language } from './labels';

const documents = ['privacy','terms','cookies','refunds','subscriptions','acceptable-use','disclaimer','copyright',
  'retention','security','offer','contacts','dpa','subprocessors','ai'] as const;

const copy = {
  uz: {
    requests: 'Hisobni o‘chirish so‘rovlari', drafts: 'Huquqiy hujjatlar loyihalari',
    pending: 'Yuklanmoqda…', error: 'Ma’lumotni olish yoki saqlashda xato.', empty: 'Yozuvlar yo‘q.',
    inspect: 'Ko‘rib chiqildi deb belgilash', reviewed: 'Ko‘rib chiqilgan', new: 'Yangi',
    account: 'Hisob', document: 'Hujjat', language: 'Til', text: 'Loyiha matni', save: 'Yangi tahrirni saqlash',
    draftOnly: 'Loyihalar faqat CONTROL’da ko‘rinadi. Nashr uchun yuridik tasdiq kerak.',
    previous: 'Oldingi', next: 'Keyingi', retry: 'Qayta urinish',
    documents: ['Maxfiylik','Shartlar','Cookie','Qaytarish','Obuna','Qabul qilinadigan foydalanish','Mas’uliyat','Mualliflik huquqi',
      'Saqlash muddati','Xavfsizlik','Oferta','Huquqiy aloqa','DPA','Xizmat ko‘rsatuvchilar','AI'],
  },
  ru: {
    requests: 'Запросы на удаление аккаунта', drafts: 'Черновики юридических документов',
    pending: 'Загрузка…', error: 'Не удалось загрузить или сохранить данные.', empty: 'Записей нет.',
    inspect: 'Отметить как рассмотренный', reviewed: 'Рассмотрен', new: 'Новый',
    account: 'Аккаунт', document: 'Документ', language: 'Язык', text: 'Текст черновика', save: 'Сохранить новую редакцию',
    draftOnly: 'Черновики видны в CONTROL. Публикация требует юридического утверждения.',
    previous: 'Назад', next: 'Далее', retry: 'Повторить',
    documents: ['Конфиденциальность','Условия','Cookie','Возврат','Подписка','Допустимое использование','Ответственность','Авторское право',
      'Хранение данных','Безопасность','Оферта','Юридические контакты','DPA','Поставщики услуг','ИИ'],
  },
  en: {
    requests: 'Account deletion requests', drafts: 'Legal document drafts',
    pending: 'Loading…', error: 'Could not load or save data.', empty: 'No records.',
    inspect: 'Mark as reviewed', reviewed: 'Reviewed', new: 'New',
    account: 'Account', document: 'Document', language: 'Language', text: 'Draft text', save: 'Save new revision',
    draftOnly: 'Drafts are visible in CONTROL. Publishing requires legal approval.',
    previous: 'Previous', next: 'Next', retry: 'Retry',
    documents: ['Privacy','Terms','Cookies','Refunds','Subscriptions','Acceptable use','Disclaimer','Copyright',
      'Retention','Security','Public offer','Legal contacts','DPA','Subprocessors','AI'],
  },
};
const bundled = import.meta.glob<string>('./legal/*.md', {query:'?raw',import:'default'});
const work = {
  uz:['Ichki nashr tekshiruvi','Hujjatlarga qaytish','UZ loyihasini yuklash','Loyihani yuklab olish','Serverda saqlash mavjud emas. Tahrirni Markdown fayli sifatida yuklab oling.'],
  ru:['Внутренняя проверка публикации','Вернуться к документам','Загрузить узбекский проект','Скачать проект','Сохранение на сервере недоступно. Скачайте редакцию в формате Markdown.'],
  en:['Internal release checklist','Back to documents','Load Uzbek draft','Download draft','Server saving is unavailable. Download your revision as a Markdown file.'],
} as const;

type DeletionRequest = { id: string; account_id: string; created_at: string; reviewed_at: string | null };
type Revision = { id: number; body: string; created_at: string };

export function ControlPrivacy({ client, lang }: { client: SupabaseClient; lang: Language }) {
  const t = copy[lang];
  const [document, setDocument] = useState<(typeof documents)[number]>('privacy');
  const [language, setLanguage] = useState<Language>(lang);
  const [checklistOpen,showChecklist]=useState(()=>location.hash==='#legal-release-checklist');
  useEffect(()=>{
    const sync=()=>showChecklist(location.hash==='#legal-release-checklist');
    window.addEventListener('hashchange',sync);
    return ()=>window.removeEventListener('hashchange',sync);
  },[]);
  function openChecklist(open:boolean) {
    history.replaceState(null,'',location.pathname+location.search+(open?'#legal-release-checklist':''));
    showChecklist(open);
  }
  if(checklistOpen)return <section>
    <button type="button" onClick={()=>openChecklist(false)}>{work[lang][1]}</button>
    <h3>{work[lang][0]}</h3>
    <div lang="uz"><Markdown>{checklist}</Markdown></div>
  </section>;
  return <>
    <h3>{t.requests}</h3>
    <DeletionRequests client={client} lang={lang}/>
    <h3>{t.drafts}</h3>
    <p>{t.draftOnly} · {legalRevision}</p>
    <button type="button" onClick={()=>openChecklist(true)}>{work[lang][0]}</button>
    <div className="toolbar">
      <label>{t.document}<select value={document} onChange={event => setDocument(event.target.value as typeof document)}>
        {documents.map((value, index) => <option key={value} value={value}>{t.documents[index]}</option>)}
      </select></label>
      <label>{t.language}<select value={language} onChange={event => setLanguage(event.target.value as Language)}>
        {Object.keys(copy).map(value => <option key={value}>{value}</option>)}
      </select></label>
    </div>
    <LegalDrafts key={`${document}:${language}`} {...{ client, lang, document, language }}/>
  </>;
}

function RowList<Row>({ lang, size, load, children }: {
  lang: Language; size: number;
  load: (offset: number) => PromiseLike<{ data: Row[] | null; error: unknown }>;
  children: (rows: Row[], offset: number, setRows: (rows: Row[]) => void) => ReactNode;
}) {
  const t = copy[lang];
  const [offset, setOffset] = useState(0);
  const [retry, setRetry] = useState(0);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void Promise.resolve(load(offset)).then(({ data, error }) => {
      if (!active) return;
      const valid=Array.isArray(data)&&data.every(row=>row!==null&&typeof row==='object'&&!Array.isArray(row));
      setFailed(Boolean(error||!valid));
      setRows(!error&&valid?data:null);
    }).catch(() => { if (active) {setRows(null);setFailed(true);} });
    return () => { active = false; };
  }, [load, offset, retry]);
  function page(next: number) {
    setRows(null);
    setFailed(false);
    setOffset(next);
  }
  if (failed) return <><p role="alert">{t.error}</p><button onClick={() => {
    setRows(null);
    setFailed(false);
    setRetry(value => value + 1);
  }}>{t.retry}</button></>;
  if (rows === null) return <p role="status">{t.pending}</p>;
  return <>
    {rows.length === 0 && <p>{t.empty}</p>}
    {children(rows.slice(0, size), offset, nextRows => {
      setRows(current => current === rows ? nextRows : current);
    })}
    {(offset > 0 || rows.length > size) && <div className="toolbar">
      <button disabled={offset === 0} onClick={() => page(offset - size)}>{t.previous}</button>
      <button disabled={rows.length <= size} onClick={() => page(offset + size)}>{t.next}</button>
    </div>}
  </>;
}

function DeletionRequests({ client, lang }: { client: SupabaseClient; lang: Language }) {
  const t = copy[lang];
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const load = useCallback((offset: number) => client.rpc('control_privacy_requests', { p_offset: offset }), [client]);
  async function review(id: string, offset: number, setRows: (rows: DeletionRequest[]) => void) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setFailed(false);
    try {
      const { data, error } = await client.rpc('control_privacy_requests', { p_review: id, p_offset: offset });
      if (error || !Array.isArray(data)) setFailed(true);
      else setRows(data);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return <>
    <span hidden data-update-blocked={pending}/>
    {failed && <p role="alert">{t.error}</p>}
    <RowList<DeletionRequest> lang={lang} size={25} load={load}>{(rows, offset, setRows) =>
      rows.map(row => <article className="control-record" key={row.id}>
        <small style={{ overflowWrap: 'anywhere' }}>{t.account} · {row.account_id}</small>
        <time dateTime={row.created_at}>{new Date(row.created_at).toLocaleString(lang, { timeZone: 'Asia/Tashkent' })}</time>
        <span>{row.reviewed_at ? t.reviewed : t.new}</span>
        {!row.reviewed_at && <button disabled={pending} onClick={() => void review(row.id, offset, setRows)}>{t.inspect}</button>}
      </article>)
    }</RowList>
  </>;
}

function LegalDrafts({ client, lang, document, language }: {
  client: SupabaseClient; lang: Language; document: (typeof documents)[number]; language: Language;
}) {
  const t = copy[lang];
  const [body, setBody] = useState('');
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [serverAvailable, setServerAvailable] = useState<boolean|null>(null);
  const [refresh, setRefresh] = useState(0);
  const busy = useRef(false);
  const load = useCallback(async (offset: number) => {
    try{
      const response = await client.rpc('control_legal_drafts', {p_document: document, p_language: language, p_offset: offset});
      setServerAvailable(!response.error && Array.isArray(response.data));
      return response;
    }catch(error){setServerAvailable(false);throw error;}
  }, [client, document, language]);
  async function loadUzbekDraft() {
    const slug=resolveDocument(document);
    if (!slug) return;
    try{const text=await bundled['./legal/'+slug+'.md']?.();
    if(text){setFailed(false);setBody(text)}else setFailed(true)}catch{setFailed(true)}
  }
  function download() {
    const url=URL.createObjectURL(new Blob([body],{type:'text/markdown;charset=utf-8'}));
    const link=window.document.createElement('a');
    link.href=url;
    link.download='tovarix-'+document+'-'+language+'-draft.md';
    link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function save() {
    if (busy.current || !serverAvailable || !body.trim()) return;
    busy.current = true;
    setPending(true);
    setFailed(false);
    try {
      const result = await client.rpc('control_legal_drafts', { p_document: document, p_language: language, p_body: body });
      if (result.error) setFailed(true);
      else {
        setBody('');
        setRefresh(value => value + 1);
      }
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return <>
    <form data-update-blocked={pending||!!body.trim()} onSubmit={event => { event.preventDefault(); void save(); }}>
      <label>{t.text}<textarea required maxLength={20000} disabled={pending} value={body} onChange={event => setBody(event.target.value)}/></label>
      {language==='uz'&&<button type="button" disabled={Boolean(body)||pending} onClick={()=>void loadUzbekDraft()}>{work[lang][2]}</button>}
      <button type="button" disabled={pending || !body.trim()} onClick={download}>{work[lang][3]}</button>
      {serverAvailable&&<button disabled={pending || !body.trim()}>{t.save}</button>}
    </form>
    {serverAvailable===false&&<p>{work[lang][4]}</p>}
    {pending && <p role="status">{t.pending}</p>}
    {failed && <p role="alert">{t.error}</p>}
    <RowList<Revision> key={refresh} lang={lang} size={10} load={load}>{rows =>
      rows.map(row => <details className="control-record" key={row.id}>
        <summary>#{row.id} · {new Date(row.created_at).toLocaleString(lang, { timeZone: 'Asia/Tashkent' })}</summary>
        <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{row.body}</p>
      </details>)
    }</RowList>
  </>;
}
