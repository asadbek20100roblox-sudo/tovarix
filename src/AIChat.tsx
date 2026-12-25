import {AITools} from './AITools';
import {AIStarterLibrary} from './AIStarterLibrary';
import {insertPrompt,promptSelection,type PromptStarterId} from './analytics-stats';
import {smartAI,allowance,modeNames,prompts,type Access} from './SmartAI';
import {attachment} from './ai-image';
import { demoCount } from './demo-products';
import { DemoProducts } from './DemoProducts';
import { extendedRetail } from './capabilities';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ArrowUp, Copy, FilePlus, History, Pencil, Plus, RotateCcw, Sparkles, Square, Trash2 } from 'lucide-react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Language } from './labels';
import { reportPeriod, tashkentDate } from './report-period';

const copy = {
  uz: {
    intro: 'Biznesingizni birgalikda rivojlantiramiz.', new: 'Yangi chat', history: 'Suhbatlar tarixi', search: 'Suhbatlarni qidirish', legacy: 'Avvalgi xabarlar',
    input: 'Savolingizni yozing', attach: 'Rasm yoki PDF biriktirish', send: 'Yuborish', stop: 'To‘xtatish', wait: 'Javob tayyorlanmoqda',
    rename: 'Nomini o‘zgartirish', remove: 'Suhbatni o‘chirish', remaining: 'Bugun qolgan so‘rovlar', disabled: 'AI hozircha o‘chiq',
    failure: 'Amal bajarilmadi. Ulanish va ruxsatlaringizni tekshiring.', size: '1,4 MB gacha JPEG, PNG, WebP yoki PDF tanlang.',
    copy: 'Nusxalash', copied: 'Nusxalandi', retry: 'Qayta yuborish', sales: 'Kunlik tushum', profit: 'Yalpi foyda',
    proposal: 'Narx bo‘yicha taklif', confirm: 'Tasdiqlash', cancel: 'Bekor qilish', status: ['Kutilmoqda','Bajarildi','Bekor qilindi','Muddati o‘tdi'],
  },
  ru: {
    intro: 'Поможем вашему бизнесу расти.', new: 'Новый чат', history: 'История чатов', search: 'Поиск по чатам', legacy: 'Предыдущие сообщения',
    input: 'Напишите вопрос', attach: 'Прикрепить изображение или PDF', send: 'Отправить', stop: 'Остановить', wait: 'Готовится ответ',
    rename: 'Переименовать', remove: 'Удалить диалог', remaining: 'Запросов осталось сегодня', disabled: 'AI пока отключён',
    failure: 'Операция не выполнена. Проверьте подключение и права доступа.', size: 'Выберите JPEG, PNG, WebP или PDF размером до 1,4 МБ.',
    copy: 'Копировать', copied: 'Скопировано', retry: 'Повторить запрос', sales: 'Дневная выручка', profit: 'Валовая прибыль',
    proposal: 'Предложение изменить цену', confirm: 'Подтвердить', cancel: 'Отменить', status: ['На подтверждении','Выполнено','Отменено','Срок истёк'],
  },
  en: {
    intro: 'Let’s grow your business together.', new: 'New chat', history: 'Chat history', search: 'Search chats', legacy: 'Previous messages',
    input: 'Ask a question', attach: 'Attach an image or PDF', send: 'Send', stop: 'Stop', wait: 'Preparing a response',
    rename: 'Rename chat', remove: 'Delete chat', remaining: 'Requests remaining today', disabled: 'AI is currently disabled',
    failure: 'The operation failed. Check your connection and permissions.', size: 'Choose JPEG, PNG, WebP, or PDF up to 1.4 MB.',
    copy: 'Copy', copied: 'Copied', retry: 'Retry request', sales: 'Daily revenue', profit: 'Gross profit',
    proposal: 'Price change proposal', confirm: 'Confirm', cancel: 'Cancel', status: ['Pending','Applied','Cancelled','Expired'],
  },
};
const delivery = {
  uz: { disabled:'AI yordamchi hozircha faol emas.', quota:'AI limitingiz tugadi.', offline:'Internet bilan bog‘lanishda xatolik yuz berdi.', auth:'Sessiya tugagan. Qayta kiring.', forbidden:'Bu korxonada AI uchun ruxsat yo‘q.', retry:'Xabar yuborilmadi. Qayta urinib ko‘ring.', check:'Qayta tekshirish' },
  ru: { disabled:'AI-помощник пока отключён.', quota:'Лимит AI исчерпан.', offline:'Нет соединения с интернетом.', auth:'Сессия истекла. Войдите снова.', forbidden:'У вас нет доступа к AI для этого предприятия.', retry:'Сообщение не отправлено. Повторите попытку.', check:'Проверить снова' },
  en: { disabled:'AI is currently disabled.', quota:'Your AI limit has been reached.', offline:'Check your internet connection.', auth:'Your session ended. Sign in again.', forbidden:'You do not have AI access for this business.', retry:'Message not sent. Try again.', check:'Check again' },
} as const;

const accepted = ['image/jpeg','image/png','image/webp','application/pdf'];
const providerBusy = { uz:'AI xizmati band. Birozdan keyin qayta urinib ko‘ring.', ru:'Сервис AI перегружен. Повторите запрос чуть позже.', en:'The AI service is busy. Try again shortly.' };
type Chat = { id: string; title: string };
type Turn = { id: string; question: string; answer: string };
type Point = { day: string; revenue: number; gross_profit: number | null };
type Proposal = { id: string; name: string; old_price: number; new_price: number; status: 'pending'|'applied'|'cancelled'|'expired' };
type SourcePeriod = { from: string; until: string; as_of: string };
const periodLabels = {
  uz: ['Hisobot davri', 'Bugun', 'Kecha', '7 kun', '30 kun', 'Boshqa davr', 'Boshlanish', 'Oxiri', 'Ma’lumot vaqti', 'Bir daqiqadan keyin qayta urinib ko‘ring.'],
  ru: ['Период отчёта', 'Сегодня', 'Вчера', '7 дней', '30 дней', 'Другой период', 'Начало', 'Конец', 'Данные на', 'Повторите запрос через минуту.'],
  en: ['Reporting period', 'Today', 'Yesterday', '7 days', '30 days', 'Custom period', 'Start', 'End', 'Data as of', 'Try again in a minute.'],
};
const presets = ['today','yesterday','week','month','custom'] as const;
type AiEvent = { delta?: string; done?: { answer: string; id: string; chart: Point[]; period?: SourcePeriod }; error?: string };

export function AIChat({ client, business, user, lang,shop,canEdit,updated,notify,scan,plan,analytics }: {scan?:Partial<Record<"product"|"invoice",()=>void>>;plan?:string;analytics?:boolean;notify:(text:string)=>void;shop:string;canEdit:boolean;updated:()=>void; client: SupabaseClient; business: string; user: string; lang: Language }) {
  const t = copy[lang];
  const maxQuestion=smartAI||import.meta.env.VITE_AI_COMPLETION==='1'?16000:2000;
  const storageKey='tvx.ai.chat.'+business+'.'+user;
  const attempt=useRef<{id:string;prompt:string;file?:File;scope:string}|null>(null);
  const errors:Record<string,string>={
    timeout:{ru:'Gemini не успел ответить. Повторите запрос.',uz:'Gemini javob berishga ulgurmadi. Qayta urining.',en:'Gemini timed out. Retry.'}[lang],
    incomplete:{ru:'Ответ прервался. Проверьте историю и повторите запрос.',uz:'Javob uzildi. Tarixni tekshirib, qayta urining.',en:'Response interrupted. Check history and retry.'}[lang],
    output_limit:{ru:'Ответ слишком длинный. Запросите его по частям.',uz:'Javob juda uzun. Qismlarga ajratib so‘rang.',en:'Response too long. Ask in parts.'}[lang],
    blocked:{ru:'Gemini отклонил запрос. Измените формулировку.',uz:'Gemini so‘rovni rad etdi. Boshqacha yozing.',en:'Gemini declined. Rephrase your request.'}[lang],
    history_error:{ru:'Не удалось сохранить ответ. Проверьте историю.',uz:'Javob saqlanmadi. Tarixni tekshiring.',en:'Could not save. Check history.'}[lang],
    duplicate:{ru:'Запрос уже принят. Проверьте историю.',uz:'So‘rov qabul qilingan. Tarixni tekshiring.',en:'Already received. Check history.'}[lang],
    provider_throttled:providerBusy[lang],
    provider_error:{ru:'Ошибка Gemini. Повторите запрос позже.',uz:'Gemini xatosi. Keyinroq qayta urining.',en:'Gemini failed. Try again later.'}[lang],
    budget:{ru:'Общий бюджет AI сейчас недоступен.',uz:'Umumiy AI budjeti hozir mavjud emas.',en:'Shared AI budget unavailable.'}[lang],
    token_count:{ru:'Gemini не смог проверить размер запроса.',uz:'Gemini so‘rov hajmini tekshira olmadi.',en:'Gemini could not check the request size.'}[lang],
  };
  const message = delivery[lang];
  const [online,setOnline]=useState(navigator.onLine);
  const [denied,setDenied]=useState(false);
  const [chats, setChats] = useState<Chat[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [legacy, setLegacy] = useState(false);
  const [messages, setMessages] = useState<Turn[]>([]);
  const [quota, setQuota] = useState<Access>();
  const limitMessage=quota?.weekly
    ? {uz:'Haftalik AI limitingiz tugadi.',ru:'Недельный лимит AI исчерпан.',en:'Your weekly AI limit has been reached.'}[lang]
    : {uz:'Kunlik AI limitingiz tugadi.',ru:'Дневной лимит AI исчерпан.',en:'Your daily AI limit has been reached.'}[lang];
  const [mode,setMode]=useState<'assistant'|'forecast'|'advisor'>('assistant');
  const [question, setQuestion] = useState('');
  const [file, setFile] = useState<File>();
  const hasUnsentDraft=Boolean(question.trim()||file);
  const draftGuard={
    uz:{open:'Yuborilmagan qoralama va biriktirma o‘chiriladi. Boshqa suhbatni ochasizmi?',replace:'Joriy qoralama va biriktirma eski savol bilan almashtiriladi. Davom etasizmi?'},
    ru:{open:'Неотправленный черновик и вложение будут удалены. Открыть другой чат?',replace:'Текущий черновик и вложение будут заменены предыдущим вопросом. Продолжить?'},
    en:{open:'Your unsent draft and attachment will be discarded. Open another chat?',replace:'Replace the current unsent draft and attachment with the previous question?'},
  }[lang];
  function retryPrevious(previous:string){
    if(busy||loading)return;
    if(hasUnsentDraft&&(question!==previous||file)&&!window.confirm(draftGuard.replace))return;
    setQuestion(previous);setFile(undefined);setPendingPrompt(undefined);setPendingMode(undefined);
    if(attachmentInput.current)attachmentInput.current.value='';
  }
  const modes=(['assistant','forecast','advisor'] as const).filter(m=>quota?.features?.includes(m));
  // Do not silently re-route a draft if its selected feature loses entitlement.
  const current=modes.includes(mode)?mode:hasUnsentDraft?undefined:modes[0];
  useEffect(()=>{
    if(smartAI&&!hasUnsentDraft&&current&&current!==mode)setMode(current);
  },[current,hasUnsentDraft,mode]);
  const [pendingMode,setPendingMode]=useState<typeof mode>();
  const modeChoice=useRef<HTMLElement>(null);
  const allowPhoto=!smartAI||(quota?.features?.includes('product')&&quota?.features?.includes('invoice'));

  useEffect(()=>{
    notify(quota?.enabled===false?message.disabled:quota?.remaining===0?limitMessage:'');
    return ()=>notify('');
  },[notify,quota,message,limitMessage]);
  const [search, setSearch] = useState('');
  const [demo,setDemo]=useState<number|null>(null);
  const [pendingPrompt,setPendingPrompt]=useState<PromptStarterId>();
  const promptChoice=useRef<HTMLElement>(null);
  const [preset, setPreset] = useState<typeof presets[number]>('week');
  const [from, setFrom] = useState(tashkentDate);
  const [through, setThrough] = useState(tashkentDate);
  const [sourcePeriod, setSourcePeriod] = useState<SourcePeriod>();
  // Specialized modes use their existing server context and never consume the
  // assistant's saved custom dates. Keep those dates intact for a later switch back.
  const period = smartAI&&current!=='assistant' ? reportPeriod('week','','') : reportPeriod(preset, from, through);
  const periodText = periodLabels[lang];
  const [draft, setDraft] = useState<{ question: string; answer: string }>();
  const [chart, setChart] = useState<Point[]>([]);
  const [proposal, setProposal] = useState<Proposal>();
  const [selectedPoint, setPoint] = useState<Point>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const generation = useRef<AbortController | null>(null);
  const history = useRef<HTMLDialogElement>(null);
  const attachmentInput = useRef<HTMLInputElement>(null);
  const tail = useRef<HTMLDivElement>(null);
  const money = (value: number) => new Intl.NumberFormat(lang === 'uz' ? 'uz-UZ' : lang).format(value) + (lang === 'uz' ? ' so‘m' : ' UZS');

  const refresh = useCallback(async () => {
    const [list, remaining] = await Promise.all([
      client.rpc('ai_conversations',{ p_business: business, p_action: 'list' }),
      smartAI?client.rpc('smart_ai_access',{p_business:business}):client.rpc('ai_remaining',{ p_business: business }),
    ]);
    setDenied(remaining.error?.code==='42501');
    if (remaining.error?.code==='42501') { setQuota(undefined); return; }
    if (list.error || remaining.error) throw list.error ?? remaining.error;
    setChats(list.data ?? []);
    setQuota(remaining.data);
    return (list.data??[]) as Chat[];
  }, [business,client]);

  const load = useCallback(async (id: string | null, isLegacy: boolean) => {
    if (!id && !isLegacy) return [];
    const query = client.from('ai_history').select('id,question,answer').eq('business_id',business).eq('user_id',user);
    const response = await (id ? query.eq('conversation_id',id) : query.is('conversation_id',null))
      .order('created_at',{ ascending: false }).limit(100);
    if (response.error) throw response.error;
    return (response.data ?? []).reverse() as Turn[];
  }, [business, client, user]);

  const handleProposal = useCallback(async (id: string, operation: string) => {
    const result = await client.rpc('ai_price_action', { p_business: business, p_turn: id, p_action: operation });
    if (result.error && operation !== 'get') throw result.error;
    setProposal(result.data ?? undefined);
  }, [business,client]);

  useEffect(() => {
    let active=true;
    void refresh().then(async list=>{
      let last:string|null=null;
      try { last=sessionStorage.getItem(storageKey); } catch { return; }
      if (!last || !list || (last!=='legacy'&&!list.some(chat=>chat.id===last))) return;
      const id=last==='legacy'?null:last;
      const turns=await load(id,!id);
      if(active){setSelected(id);setLegacy(!id);setMessages(turns);}
    }).catch(() => {if(active)setError(t.failure);}).finally(() => {if(active)setLoading(false);});
    return () => {active=false;generation.current?.abort();};
  }, [refresh,t.failure,load,storageKey]);
  useEffect(()=>{
    if(loading)return;
    try {
      if(selected||legacy)sessionStorage.setItem(storageKey,selected??'legacy');
      else sessionStorage.removeItem(storageKey);
    } catch { /* History is still available from the server. */ }
  },[storageKey,selected,legacy,loading]);
  useEffect(() => {
    const connected = () => {
      setOnline(true);
      void refresh().catch(() => setError(t.failure));
      void load(selected,legacy).then(setMessages).catch(() => setError(t.failure));
    };
    const disconnected = () => setOnline(false);
    window.addEventListener('online',connected);
    window.addEventListener('offline',disconnected);
    return () => { window.removeEventListener('online',connected); window.removeEventListener('offline',disconnected); };
  },[legacy,load,refresh,selected,t.failure]);

  function reset(id: string | null, isLegacy = false) {
    attempt.current=null; setDemo(null);
    setSelected(id); setLegacy(isLegacy); setMessages([]); setChart([]); setPoint(undefined);
    setProposal(undefined); setSourcePeriod(undefined); setError(''); setNotice(''); setDraft(undefined); setQuestion(''); setFile(undefined);setPendingPrompt(undefined);setPendingMode(undefined);
    if (attachmentInput.current) attachmentInput.current.value = '';
  }

  async function select(id: string | null, isLegacy = false) {
    if (busy || loading) return;
    if(hasUnsentDraft&&!window.confirm(draftGuard.open))return;
    reset(id,isLegacy);
    history.current?.close();
    setLoading(true);
    try {
      const turns = await load(id,isLegacy);
      setMessages(turns);
      if (id && turns.length) await handleProposal(turns.at(-1)!.id,'get');
    } catch { setError(t.failure); }
    finally { setLoading(false); }
  }

  const blocked = smartAI&&quota?.enabled&&!current?message.forbidden:!online ? message.offline : denied ? message.forbidden : quota?.enabled === false ? message.disabled : quota?.remaining === 0 ? limitMessage : null;
  async function submit(event: FormEvent) {
    event.preventDefault();
    if(question.length>maxQuestion){
      setError({ru:'Максимум 16 000 символов. Разделите запрос.',uz:'Ko‘pi bilan 16 000 belgi. So‘rovni bo‘ling.',en:'Maximum 16,000 characters. Split the request.'}[lang].replace(/16[ ,]000/,String(maxQuestion)));
      return;
    }
    if (loading || pendingMode || !question.trim() || generation.current || blocked || !quota || !period) return;
    const count=demoCount(question);
    if(count!==null&&extendedRetail){
      if(!canEdit){setError(message.forbidden);return;}
      if(file){setError(t.size);return;}
      setDemo(count);setQuestion('');setError('');
      requestAnimationFrame(()=>document.querySelector('.demo-set')?.scrollIntoView({block:'center'}));
      return;
    }
    const prompt = question.trim();
    const request = new AbortController();
    generation.current = request;
    setPendingPrompt(undefined);setPendingMode(undefined);setBusy(true); setError(''); setNotice(''); setChart([]); setSourcePeriod(undefined); setPoint(undefined); setProposal(undefined);
    setDraft({ question: prompt, answer: '' });
    let id = selected;
    let failure: string = message.retry;
    try {
      const session = await client.auth.getSession();
      if (session.error || session.data.session?.user.id !== user) {
        failure = message.auth;
        throw new Error('Session unavailable');
      }
      if (!id) {
        const created = await client.rpc('ai_conversations',{p_business: business,p_action: 'create',p_title: Array.from(prompt).slice(0,100).join('')});
        if (created.error) throw created.error;
        id = created.data.id as string;
        setSelected(id); setLegacy(false); setMessages([]);
      }
      const image = file ? await attachment(file) : undefined;
      request.signal.throwIfAborted();
      const scope=JSON.stringify([business,user,id,current,period,lang]);
      if(!attempt.current||attempt.current.prompt!==prompt||attempt.current.file!==file||attempt.current.scope!==scope)
        attempt.current={id:crypto.randomUUID(),prompt,file,scope};
      const response = await client.functions.invoke<Response>('tovarix-ai',{
        headers: { Authorization: 'Bearer '+session.data.session.access_token },
        body: { requestId:attempt.current.id,...(smartAI?{feature:current}:{}),business, question: prompt, image, conversation: id, language: lang, stream: true, ...(extendedRetail&&(!smartAI||current==='assistant') ? {period} : {}) }, signal: request.signal,
      });
      if (response.error || !response.data?.body) {
        const status = (response.error?.context as Response | undefined)?.status;
        failure = status===401 ? message.auth : status===403 ? message.forbidden : status===429 ? message.quota : message.retry;
        if(status===409)failure=errors.duplicate;
        if(status===503){
          const code=(await (response.error?.context as Response).json().catch(()=>null))?.error;
          failure=code==='AI provider not configured'?{uz:'AI provayderi sozlanmagan',ru:'Провайдер AI не настроен',en:'AI provider is not configured'}[lang]:
            code==='provider_throttled'?{uz:'AI provayderi band',ru:'Лимит провайдера AI',en:'AI provider rate limit'}[lang]:
            {uz:'AI vaqtincha mavjud emas',ru:'AI временно недоступен',en:'AI temporarily unavailable'}[lang];
        }
        if (status === 429) {
          const detail = await (response.error?.context as Response).json().catch(() => null);
          if (detail?.error === 'user_throttled') failure = periodText[9];
        }
        throw response.error ?? new Error('Response unavailable');
      }
      const reader = response.data.body.getReader();
      const cancelStream = () => { void reader.cancel().catch(() => undefined); };
      request.signal.addEventListener('abort',cancelStream,{once:true});
      const decoder = new TextDecoder();
      let pending = '';
      let answer = '';
      let final: AiEvent['done'];
      try {
        request.signal.throwIfAborted();
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) pending+=decoder.decode()+"\n";
          else pending += decoder.decode(chunk.value,{stream:true});
          const lines = pending.split('\n');
          pending = lines.pop() ?? '';
          for (const line of lines) if (line.startsWith('data:')) {
            const item = JSON.parse(line.slice(5)) as AiEvent;
            if (item.error) {
              failure=errors[item.error]??message.retry;
              if(smartAI&&item.error!=='interrupted'&&item.error!=='history_error')attempt.current=null;
              throw new Error(item.error);
            }
            if (item.done) final = item.done;
            if (item.delta) answer += item.delta;
          }
          if(chunk.done)break;
          setDraft({question:prompt,answer});
        }
      } finally {
        request.signal.removeEventListener('abort',cancelStream);
        await reader.cancel().catch(() => undefined);
        reader.releaseLock();
      }
      request.signal.throwIfAborted();
      if (!final?.id||!final.answer?.trim()){failure=errors.incomplete;throw new Error('Response interrupted');}
      attempt.current=null;
      setMessages(old => [...old,{id:final.id,question:prompt,answer:final.answer}]);
      setChart(final.chart??[]);
      setSourcePeriod(final.period);
      setQuestion(''); setFile(undefined);
      if (attachmentInput.current) attachmentInput.current.value = '';
      await handleProposal(final.id,'get');
      requestAnimationFrame(()=>tail.current?.scrollIntoView({ block: 'nearest' }));
    } catch {
      if (!request.signal.aborted) setError(navigator.onLine ? failure : message.offline);
      if (id && !request.signal.aborted) await load(id,false).then(setMessages).catch(() => undefined);
    } finally {
      if (generation.current === request) generation.current = null;
      setDraft(undefined);
      setBusy(false);
      void refresh().catch(() => undefined);
    }
  }

  async function changeChat(action: 'rename'|'delete') {
    if (!selected || busy || loading) return;
    const current = chats.find(chat => chat.id === selected)?.title;
    const title = action === 'rename' ? window.prompt(t.rename,current)?.trim() : undefined;
    if (action === 'rename' && !title) return;
    if (action === 'delete' && !window.confirm(t.remove + '?'+(hasUnsentDraft?' '+draftGuard.open:''))) return;
    const result = await client.rpc('ai_conversations',{p_business:business,p_action:action,p_id:selected,p_title:title});
    if (result.error) { setError(t.failure); return; }
    if (action === 'delete') reset(null);
    await refresh().catch(() => setError(t.failure));
  }

  const starterText={
    uz:{choice:'Qoralama mavjud. Tayyor savol bilan nima qilamiz?',append:'Qoralamaga qo‘shish',replace:'Qoralamani almashtirish',cancel:'Bekor qilish',keep:'Qo‘shishda joriy davr saqlanadi; almashtirishda yangi savol davri tanlanadi.'},
    ru:{choice:'У вас есть черновик. Что сделать с новым вопросом?',append:'Добавить к черновику',replace:'Заменить черновик',cancel:'Отмена',keep:'Добавление сохраняет текущий период отчёта; замена использует период нового вопроса.'},
    en:{choice:'You already have a draft. What should we do with the new question?',append:'Append to draft',replace:'Replace draft',cancel:'Cancel',keep:'Appending keeps the current report period; replacing uses the new question’s period.'},
  }[lang];
  const modeText={
    uz:{choice:'Qoralama uchun boshqa AI rejimiga o‘tish',confirm:'Rejimni almashtirish',cancel:'Joriy rejimni saqlash',special:'Qoralama saqlanadi. Yangi rejim o‘z ma’lumotidan foydalanadi, yordamchining sanalari saqlanadi.',assistant:'Qoralama saqlanadi. Yordamchi avval tanlangan hisobot davridan foydalanadi.',library:'Tayyor savollar faqat yordamchi rejimida mavjud.'},
    ru:{choice:'Переключить режим AI для черновика',confirm:'Сменить режим',cancel:'Оставить текущий режим',special:'Черновик сохранится. Новый режим использует собственные данные, а даты помощника сохранятся.',assistant:'Черновик сохранится. Помощник использует ранее выбранный период отчёта.',library:'Библиотека вопросов доступна только в режиме помощника.'},
    en:{choice:'Switch AI mode for this draft',confirm:'Switch mode',cancel:'Keep current mode',special:'Your draft stays unchanged. The new mode uses its own context; your Assistant dates stay saved.',assistant:'Your draft stays unchanged. Assistant uses your previously selected report period.',library:'The question library is available in Assistant mode only.'},
  }[lang];
  const canUseStarters=!smartAI||current==='assistant';
  function switchMode(next:typeof mode){
    if(busy||loading||smartAI&&!modes.includes(next))return;
    setMode(next);setPendingMode(undefined);setPendingPrompt(undefined);setError('');
    if(!hasUnsentDraft&&next!=='assistant')setQuestion(prompts[lang][next]);
    requestAnimationFrame(()=>document.querySelector<HTMLTextAreaElement>('.ai-compose textarea')?.focus());
  }
  function applyStarter(id:PromptStarterId,kind:'append'|'replace'){
    if(busy||loading||pendingMode||!canUseStarters)return;
    const starter=promptSelection(id,lang,tashkentDate());
    const next=insertPrompt(question,starter.prompt,kind);
    if(next.length>maxQuestion){setError({uz:'Savol juda uzun. Qoralamani qisqartiring.',ru:'Черновик слишком длинный. Сократите текст.',en:'Draft too long. Shorten it before adding a question.'}[lang]);return;}
    setQuestion(next);setMode('assistant');setError('');setPendingPrompt(undefined);
    if(kind==='replace'){setPreset(starter.period);if(starter.from&&starter.through){setFrom(starter.from);setThrough(starter.through);}}
    requestAnimationFrame(()=>document.querySelector<HTMLTextAreaElement>('.ai-compose textarea')?.focus());
  }
  const maximum = Math.max(1,...chart.map(point => point.revenue));
  const controlsDisabled = busy || loading;
  return <section data-update-blocked={busy||!!question||!!file} className="ai-chat page-enter" aria-label="TOVARIX AI">
    <header className="ai-chat-header"><div className="ai-brand"><Sparkles aria-hidden /><div><h2>TOVARIX AI</h2><small>BY PIXELFORGE UZ</small></div></div>
      <div className="controls">
        <button type="button" className="icon-button" disabled={controlsDisabled} onClick={() => history.current?.showModal()} aria-label={t.history}><History size={19}/></button>
        <button type="button" className="icon-button" disabled={controlsDisabled} onClick={() => void select(null)} aria-label={t.new}><Plus size={20}/></button>
        {selected && <><button type="button" className="icon-button" disabled={controlsDisabled} onClick={() => void changeChat('rename')} aria-label={t.rename}><Pencil size={17}/></button>
        <button type="button" className="icon-button" disabled={controlsDisabled} onClick={() => void changeChat('delete')} aria-label={t.remove}><Trash2 size={17}/></button></>}
      </div>
      {blocked ? <p className="ai-quota" role="status">{blocked}</p> : quota && <small className="ai-quota">{smartAI?allowance(lang,quota):t.remaining+' · '+quota.remaining}</small>}
      {(!quota || blocked) && !loading && online && !denied &&
        <button type="button" onClick={()=>void refresh().then(()=>setError('')).catch(()=>setError(message.retry))}>{message.check}</button>}
    </header>
    <AITools {...{lang,plan,quota,current,scan,client,business,analytics}} busy={controlsDisabled} choose={m=>{
      if((!smartAI?'assistant':current)===m){
        setPendingMode(undefined);document.querySelector<HTMLTextAreaElement>('.ai-compose textarea')?.focus();return;
      }
      if(hasUnsentDraft){
        setPendingMode(m);
        requestAnimationFrame(()=>modeChoice.current?.scrollIntoView({block:'nearest'}));
        return;
      }
      switchMode(m);
    }}/>
    {pendingMode&&<aside className="tvx-starter-choice" ref={modeChoice} aria-label={modeText.choice}>
      <strong>{modeText.choice} · {modeNames[lang][pendingMode]}</strong>
      <p>{pendingMode==='assistant'?modeText.assistant:modeText.special}</p>
      <div className="controls"><button type="button" disabled={controlsDisabled||smartAI&&!modes.includes(pendingMode)} onClick={()=>switchMode(pendingMode)}>{modeText.confirm}</button><button type="button" onClick={()=>setPendingMode(undefined)}>{modeText.cancel}</button></div>
    </aside>}
    {extendedRetail && (!smartAI||current==='assistant') && <div className="controls">
      <label>{periodText[0]} <select value={preset} disabled={busy} onChange={e => setPreset(e.target.value as typeof preset)}>
        {presets.map((value,index) => <option key={value} value={value}>{periodText[index+1]}</option>)}
      </select></label>
      {preset === 'custom' && <>
        <label>{periodText[6]} <input type="date" value={from} max={through} disabled={busy} onChange={e => setFrom(e.target.value)} /></label>
        <label>{periodText[7]} <input type="date" value={through} min={from} disabled={busy} onChange={e => setThrough(e.target.value)} /></label>
      </>}
      {sourcePeriod && <small>{periodText[8]} <time dateTime={sourcePeriod.as_of}>
        {new Intl.DateTimeFormat(lang, {dateStyle:'short',timeStyle:'short',timeZone:'Asia/Tashkent'}).format(new Date(sourcePeriod.as_of))}
      </time> · {sourcePeriod.from} → &lt;{sourcePeriod.until} · Asia/Tashkent</small>}
    </div>}
    <dialog className="debt-sheet" ref={history} aria-label={t.history}>
      <form method="dialog"><button aria-label={t.cancel}>×</button></form><h3>{t.history}</h3>
      <input aria-label={t.search} placeholder={t.search} value={search} onChange={event=>setSearch(event.target.value)}/>
      <button type="button" onClick={()=>void select(null,true)}>{t.legacy}</button>
      {chats.filter(chat=>chat.title.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map(chat=>
        <button type="button" key={chat.id} aria-current={selected===chat.id ? 'true' : undefined} onClick={()=>void select(chat.id)}>{chat.title}</button>)}
    </dialog>
    {loading && <div className="loading-skeleton" role="status" aria-label={t.wait}/>}
    {!loading && !messages.length && !draft && <div className="ai-welcome"><h3>{t.intro}</h3></div>}
    {messages.map(turn=><div className="ai-turn" key={turn.id}>
      <p className="ai-user-message">{turn.question}</p>
      <article className="ai-reply"><Markdown skipHtml disallowedElements={['img','a']} unwrapDisallowed remarkPlugins={[remarkGfm]}>{turn.answer}</Markdown>
        <div className="controls">
          <button type="button" className="icon-button" aria-label={t.copy} onClick={()=>void navigator.clipboard.writeText(turn.answer).then(()=>setNotice(t.copied)).catch(()=>setError(t.failure))}><Copy size={16}/></button>
          <button type="button" className="icon-button" disabled={busy} aria-label={t.retry} onClick={()=>retryPrevious(turn.question)}><RotateCcw size={16}/></button>
        </div>
      </article>
    </div>)}
    {draft && <div className="ai-turn"><p className="ai-user-message">{draft.question}</p>
      <article className="ai-reply ai-draft" aria-busy="true">{draft.answer || <span role="status" className="ai-generating">{t.wait}</span>}</article></div>}
    {chart.length>0 && <details className="ai-reply" open>
      <summary>{t.sales}</summary>
      <div className="ai-chart">{chart.map(point=><button type="button" key={point.day} aria-label={point.day+' · '+money(point.revenue)}
        aria-pressed={selectedPoint?.day===point.day} onClick={()=>setPoint(point)}>
        <span style={{ height: Math.max(6,point.revenue/maximum*100)+'%' }}/>
      </button>)}</div>
      {selectedPoint && <p>{selectedPoint.day} · {money(selectedPoint.revenue)}
        {selectedPoint.gross_profit!==null && ' · '+t.profit+': '+money(selectedPoint.gross_profit)}</p>}
    </details>}
    {proposal && <article className="ai-proposal">
      <h3>{t.proposal}</h3><p>{proposal.name} · {money(proposal.old_price)} → {money(proposal.new_price)}</p>
      <p>{t.status[['pending','applied','cancelled','expired'].indexOf(proposal.status)]}</p>
      {proposal.status==='pending' && <div className="controls">{[['confirm',t.confirm],['cancel',t.cancel]].map(([operation,label])=>
        <button key={operation} type="button" disabled={busy} onClick={()=>void handleProposal(proposal.id,operation).catch(()=>setError(t.failure))}>{label}</button>
      )}</div>}
    </article>}
    {demo!==null&&canEdit&&<DemoProducts key={business+':'+demo} {...{client,business,shop,lang,updated}} initial={demo} close={()=>setDemo(null)}/>}
    <div ref={tail}/>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {error&&maxQuestion===2000&&<small>{{uz:'Qayta yuborishdan oldin tarix va limitni tekshiring. Server so‘rovni hisoblagan bo‘lishi mumkin.',ru:'Перед повтором проверьте историю и остаток запросов. Сервер мог уже учесть попытку.',en:'Check your history and remaining requests before retrying. The server may have counted the attempt.'}[lang]}</small>}
    {!loading&&!canUseStarters&&modes.includes('assistant')&&<small className="tvx-starter-mode-note">{modeText.library}</small>}
    {!loading&&canUseStarters&&<AIStarterLibrary lang={lang} disabled={busy||!!pendingMode} initialOpen={!messages.length&&!draft} select={id=>{
      if(question.trim()){setPendingPrompt(id);requestAnimationFrame(()=>promptChoice.current?.scrollIntoView({block:'nearest'}));return;}
      applyStarter(id,'replace');
    }}/>}
    {pendingPrompt&&canUseStarters&&!pendingMode&&<aside ref={promptChoice} className="tvx-starter-choice" aria-label={starterText.choice}>
      <strong>{starterText.choice}</strong><p>{promptSelection(pendingPrompt,lang,tashkentDate()).prompt}</p><small>{starterText.keep}</small>
      <div className="controls"><button type="button" disabled={controlsDisabled} onClick={()=>applyStarter(pendingPrompt,'append')}>{starterText.append}</button><button type="button" disabled={controlsDisabled} onClick={()=>applyStarter(pendingPrompt,'replace')}>{starterText.replace}</button><button type="button" onClick={()=>setPendingPrompt(undefined)}>{starterText.cancel}</button></div>
    </aside>}
    <form className="ai-compose" aria-label={t.input} onSubmit={event=>void submit(event)}>
      {error&&question.length<=maxQuestion&&question.trim()&&!busy&&<button className="ai-retry" type="submit" disabled={loading||!!pendingMode||!quota||Boolean(blocked)||!period}>{{uz:'Qayta yuborish',ru:'Отправить повторно',en:'Retry'}[lang]}</button>}
      <textarea aria-label={t.input} placeholder={t.input} value={question} onChange={event=>{if(!hasUnsentDraft&&current)setMode(current);setQuestion(event.target.value)}} rows={2} disabled={controlsDisabled} enterKeyHint="send" onKeyDown={event=>{
        if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing) {
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }
      }}/>
      {file && <small>{file.name} <button type="button" aria-label={t.cancel} onClick={()=>{setFile(undefined);if(attachmentInput.current)attachmentInput.current.value='';}}>×</button></small>}
      <div className="controls">
        {allowPhoto&&<label className="icon-button" title={t.attach}><FilePlus size={19} aria-hidden/>
          <input ref={attachmentInput} className="ai-file" type="file" accept={accepted.join(',')} aria-label={t.attach} disabled={busy}
            onChange={event=>{const next=event.target.files?.[0];if(next && (!accepted.includes(next.type)||next.size>1_400_000)){setError(t.size);setFile(undefined);event.target.value='';}
              else {if(next&&!hasUnsentDraft&&current)setMode(current);setFile(next);setError('');}}}/>
        </label>}
        {busy ? <button type="button" className="icon-button" aria-label={t.stop} onClick={()=>generation.current?.abort()}><Square size={18}/></button> :
          <button type="submit" className="icon-button primary-button" aria-label={t.send} disabled={loading||!!pendingMode||!quota||Boolean(blocked)||!question.trim()||!period}><ArrowUp size={20}/></button>}
      </div>
    </form>
  </section>;
}
