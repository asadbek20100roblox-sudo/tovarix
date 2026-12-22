import type postgres from 'npm:postgres@3.4.7';
type Tx=postgres.TransactionSql;
export type Identity={sub:string;session_id:string;aal:string};
export type Intent={business:string;feature:string;requestId:string};
export type Result={question:string;answer:string;chat:string|null;model:string;input:number|null;output:number|null};
export const advanced=['forecast','advisor','product','invoice'];
export class ToolError extends Error {
 status:number;
 constructor(status:number,code:string){super(code);this.status=status}
}
function ceiling(plan:string){
 if(['PRO','PREMIUM'].includes(plan))return advanced;
 if(['STANDARD','PLUS'].includes(plan))return advanced.slice(0,2);
 return [];
}
export function store(db:postgres.Sql,identity:Identity){
 // Only the verified Auth identity is installed in the short transaction.
 const actor=identity.sub;
 async function transaction<T>(fn:(tx:Tx)=>Promise<T>){
  return await db.begin(async tx=>{
   await tx`set local statement_timeout='8s'`;
   await tx`select set_config('request.jwt.claim.sub',${actor},true),set_config('request.jwt.claims',${JSON.stringify(identity)},true)`;
   const [session]=await tx`select 1 from auth.sessions s join auth.users u on u.id=s.user_id
    where s.id=${identity.session_id} and s.user_id=${actor} and (u.banned_until is null or u.banned_until<=now())`;
   if(!session)throw new ToolError(401,'session');
   return await fn(tx);
  });
 }
 async function rules(tx:Tx){
  // The settings event is itself the audited revision. No changes to subscription rows.
  const rows=await tx`select l.plan,l.daily_requests as quota,a.detail,a.id::text as revision
   from commerce_private.ai_plan_limits l left join lateral (
    select id,detail from commerce_private.platform_audit where action='ai.tools.settings'
     and detail->>'plan'=l.plan order by id desc limit 1
   ) a on true order by l.daily_requests,l.plan`;
  return rows.map(r=>{
   const options=ceiling(r.plan);
   return {plan:String(r.plan),limit:Number(r.quota),options,revision:r.revision??'0',
    features:options.filter(k=>!r.detail||r.detail.features.includes(k)),weekly:false};
  });
 }
 async function control(change?:{plan:string;features:string[];revision:string}){
  return await transaction(async tx=>{
   const [admin]=await tx`select commerce_private.is_super_admin() as ok`;
   if(!admin.ok)throw new ToolError(403,'forbidden');
   if(change){
    await tx`select pg_advisory_xact_lock(hashtextextended('ai.tools.settings',0))`;
    const r=(await rules(tx)).find(r=>r.plan===change.plan);
    if(!r?.options.length||!Array.isArray(change.features)||change.features.length>4||
       new Set(change.features).size!==change.features.length||change.features.some(f=>!r.options.includes(f)))
      throw new ToolError(400,'invalid');
    if(change.revision!==r.revision)throw new ToolError(409,'stale');
    await tx`insert into commerce_private.platform_audit(actor,action,detail) values
     (${actor},'ai.tools.settings',${tx.json({plan:r.plan,features:change.features})})`;
   }
   const stats=await tx`select detail->>'feature' feature,detail->>'status' status,count(*)::int total from public.audit_log
    where action='ai.tool.finish' and created_at>=now()-interval '7 days' group by 1,2`;
   return {plans:await rules(tx),stats:[...stats]};
  });
 }
 async function permissions(tx:Tx,b:string){
  const [r]=await tx`select commerce_private.effective_plan(${b}) plan, public.ai_remaining(${b}) quota,
    commerce_private.can_access(${b},'analytics') analytics, commerce_private.can_access(${b},'profit') profit,
    commerce_private.can_access(${b},'catalog') catalog,commerce_private.can_access(${b},'cost') cost,
    commerce_private.can_access(${b},'inventory') inventory,
    ai_enabled and ai_daily_usd_micros>0 and ai_daily_budget>0 active,
    (now() at time zone 'Asia/Tashkent')::date::text as day from commerce_private.platform_settings where singleton`;
  const plan=(await rules(tx)).find(p=>p.plan===r.plan);
  if(!plan)throw new ToolError(403,'forbidden');
  const allowed:Record<string,boolean>={forecast:r.analytics,advisor:r.analytics&&r.profit,product:r.catalog,invoice:r.inventory&&r.cost};
  const features=['assistant',...plan.features.filter(f=>allowed[f]&&r.active)];
  return {...plan,features,day:String(r.day),enabled:Boolean(r.quota.enabled),remaining:Number(r.quota.remaining)};
 }
 async function reserve({business:b,requestId:id,feature}:Intent){
  return await transaction(async tx=>{
   await tx`select pg_advisory_xact_lock(hashtextextended('ai104:'||${b},0))`;
   const p=await permissions(tx,b);
   if(!advanced.includes(feature)||!p.enabled||!p.features.includes(feature))throw new ToolError(403,'forbidden');
   if(!p.remaining)throw new ToolError(429,'quota');
   const [old]=await tx`select 1 from public.audit_log where business_id=${b} and action='ai.tool.start' and detail->>'request'=${id} limit 1`;
   if(old)throw new ToolError(409,'duplicate');
   const [recent]=await tx`select count(*) filter(where actor_id=${actor} and created_at>now()-interval '1 minute') attempts,
    count(*) filter(where not exists(select from public.audit_log z where z.business_id=${b} and z.action='ai.tool.finish'
      and z.detail->>'request'=a.detail->>'request')) pending
    from public.audit_log a where business_id=${b} and action='ai.tool.start' and created_at>now()-interval '3 minutes'`;
   if(Number(recent.attempts)>=6||Number(recent.pending)>=p.remaining)throw new ToolError(429,'quota');
   const budget=await tx`insert into commerce_private.ai_global_usage as g(day,count)
    select ${p.day}::date,1 from commerce_private.platform_settings where singleton and ai_enabled and ai_daily_budget>0
    on conflict(day) do update set count=g.count+1 where g.count<(select ai_daily_budget from commerce_private.platform_settings where singleton) returning day`;
   if(!budget.length)throw new ToolError(429,'quota');
   await tx`insert into public.audit_log(business_id,actor_id,action,detail) values
    (${b},${actor},'ai.tool.start',${tx.json({request:id,feature,day:p.day})})`;
   return p.day;
  });
 }
 async function finish({business:b,requestId:id,feature}:Intent,status:string,result?:Result){
  return await transaction(async tx=>{
   await tx`select pg_advisory_xact_lock(hashtextextended('ai104:'||${b},0))`;
   const [start]=await tx`select detail->>'day' as day from public.audit_log where business_id=${b} and actor_id=${actor}
    and action='ai.tool.start' and detail->>'request'=${id} and detail->>'feature'=${feature} and created_at>now()-interval '3 minutes'`;
   const [done]=await tx`select 1 from public.audit_log where business_id=${b} and action='ai.tool.finish' and detail->>'request'=${id}`;
   if(!start||done)throw new ToolError(409,'duplicate');
   let turn='';
   if(result){
    const p=await permissions(tx,b);
    if(!p.enabled||!p.features.includes(feature)||start.day!==p.day)throw new ToolError(403,'forbidden');
    const charged=await tx`insert into commerce_private.ai_usage as u(business_id,day,count) values(${b},${p.day},1)
     on conflict(business_id,day) do update set count=u.count+1 where u.count<${p.limit} returning count`;
    if(!charged.length||p.limit<=0)throw new ToolError(429,'quota');
    const [saved]=await tx`select public.record_ai_turn(${b},${actor},${result.chat},${result.question},${result.answer},
      ${result.model},${result.input},${result.output},${feature==='advisor'}) id`;
    turn=saved.id;
   }
   await tx`insert into public.audit_log(business_id,actor_id,action,detail) values
    (${b},${actor},'ai.tool.finish',${tx.json({request:id,feature,status})})`;
   return turn;
  });
 }
 async function forecast(b:string){
  return await transaction(async tx=>{
   if(!(await permissions(tx,b)).features.includes('forecast'))throw new ToolError(403,'forbidden');
   return [...await tx`with net as (
    select (s.created_at at time zone 'Asia/Tashkent')::date sold,i.product_id,i.quantity-coalesce(r.qty,0) qty
    from public.sales s cross join lateral jsonb_to_recordset(s.items) i(product_id uuid,quantity numeric)
    left join lateral (select sum(pr.quantity) qty from public.partial_returns pr where pr.sale_id=s.id and pr.product_id=i.product_id and pr.business_id=${b}) r on true
    where s.business_id=${b} and s.created_at>=((now() at time zone 'Asia/Tashkent')::date-29)::timestamp at time zone 'Asia/Tashkent'
     and not exists(select from public.sale_returns sr where sr.sale_id=s.id)
   ), units as (select product_id,sum(qty) qty,count(distinct sold) filter(where qty>0) days from net group by product_id),
   stock as (select product_id,sum(quantity) qty from public.stock where business_id=${b} group by product_id),
   sample as (select count(distinct sold) filter(where qty>0)>=7 sufficient from net)
   select p.name,coalesce(p.attributes->>'unit','dona') unit,coalesce(u.qty,0) sold_30d,coalesce(s.qty,0) on_hand,
    case when sufficient and u.days>=3 then ceil(greatest(0,u.qty*7/30-coalesce(s.qty,0))*factor)/factor end reorder_7d,
    sufficient and coalesce(u.qty,0)=0 and s.qty>0 slow,sufficient and coalesce(u.days,0)>=3 enough_history
   from public.products p cross join sample
    cross join lateral (select case when p.attributes->>'unit' in ('kg','litr','l') then 1000 else 1 end factor) scale
    left join units u on u.product_id=p.id left join stock s on s.product_id=p.id
    where p.business_id=${b} order by reorder_7d desc nulls last,slow desc nulls last,on_hand,p.id limit 60`];
  });
 }
 return {control,reserve,finish,forecast,access:(b:string)=>transaction(tx=>permissions(tx,b))};
}
