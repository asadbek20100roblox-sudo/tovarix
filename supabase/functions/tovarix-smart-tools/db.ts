import postgres from 'npm:postgres@3.4.7';
const url=Deno.env.get('SUPABASE_DB_URL');
if(!url)throw Error('Database unavailable');
export const db=postgres(url,{max:1,prepare:false,idle_timeout:4,connect_timeout:6,ssl:'require',onnotice:()=>{}});
export async function ready(){
 try{
  const [r]=await db`select to_regprocedure('public.ai_analytics_context(uuid)') is not null and exists(select from commerce_private.ai_model_rates) as ok`;
  return new Response(null,{status:r.ok&&Deno.env.get('GEMINI_API_KEY')?204:503});
 }catch{return new Response(null,{status:503})}
}
