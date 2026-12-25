// Handles synthetic staff identities only; cannot modify an existing auth user.
import {createClient} from 'npm:@supabase/supabase-js@2.119.2';
import {readBoundedBody} from '../payment-webhook/body.ts';
const hex=(d:ArrayBuffer|Uint8Array)=>Array.from(new Uint8Array(d as ArrayBuffer),x=>x.toString(16).padStart(2,'0')).join('');
Deno.serve(async (req:Request)=>{
 const origin=req.headers.get('origin')||'';
 const origins=(Deno.env.get('TOVARIX_STAFF_ORIGINS')||'https://tovarix-cloud.vercel.app,https://localhost,capacitor://localhost').split(',').map(s=>s.trim());
 const headers:Record<string,string>={'Cache-Control':'no-store','Vary':'Origin','Content-Type':'application/json'};
 const respond=(status:number,code:string)=>new Response(JSON.stringify({code}),{status,headers});
 if(origin&&!origins.includes(origin))return respond(403,'access');
 if(origin)headers['Access-Control-Allow-Origin']=origin;
 headers['Access-Control-Allow-Headers']='authorization, apikey, content-type, x-client-info';headers['Access-Control-Allow-Methods']='POST, OPTIONS';
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return respond(405,'fields');
 if(!req.headers.get('content-type')?.startsWith('application/json'))return respond(415,'fields');
 const bearer=req.headers.get('authorization')||'';
 if(!/^Bearer [^\s]+$/i.test(bearer))return respond(401,'access');
 let stage='configuration';
 // Diagnostics are fixed labels only. Never stringify input or provider errors.
 const unconfirmed=()=>{console.warn('staff-account: unconfirmed at '+stage);return respond(503,'unknown')};
 try{
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!anon||!service)return unconfirmed();
 const auth={persistSession:false,autoRefreshToken:false,detectSessionInUrl:false};
 const boundedFetch=(input:RequestInfo|URL,init?:RequestInit)=>fetch(input,{...init,signal:AbortSignal.timeout(15000)});
 const client=createClient(url,anon,{auth,global:{fetch:boundedFetch,headers:{Authorization:bearer}}});
 stage='caller';
 const {data, error:authError}=await client.auth.getUser(bearer.slice(7));
 if(authError||!data.user)return respond(401,'access');
 const body=await readBoundedBody(req,4096);if(body===null)return respond(413,'fields');
 let v;try{v=JSON.parse(body)}catch{return respond(400,'fields')}
 if(!v||typeof v!=='object'||typeof v.business!=='string'||!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(v.business)
  ||typeof v.name!=='string'||!v.name.trim()||v.name.trim().length>100||typeof v.login!=='string'||typeof v.password!=='string'
  ||v.password.length<12||new TextEncoder().encode(v.password).length>72||!Array.isArray(v.permissions)||v.permissions.length>14
  ||v.permissions.some((p:unknown)=>typeof p!=='string')||typeof v.role!=='string')return respond(400,'fields');
 const login=v.login.trim().toLowerCase();if(!/^[a-z][a-z0-9._-]{2,31}$/.test(login))return respond(400,'fields');
 const proof=hex(crypto.getRandomValues(new Uint8Array(32)));
 const digest=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(proof)));
 stage='reservation';
 const prep=await client.rpc('prepare_staff_login',{p_business:v.business,p_login:login,p_name:v.name.trim(),p_role:v.role,p_permissions:v.permissions,p_digest:digest});
 if(prep.error){const codes:Record<string,[number,string]>={'42501':[403,'access'],'23505':[409,'unavailable_login'],'P0001':[409,'limit'],'P0002':[429,'rate'],'22023':[400,'fields']};return codes[prep.error.code]?respond(...codes[prep.error.code]):unconfirmed();}
 if(typeof prep.data!=='string')return unconfirmed();
 stage='auth-create';
 const admin=createClient(url,service,{auth,global:{fetch:boundedFetch}});
 const created=await admin.auth.admin.createUser({email:login+'@staff.tovarix.invalid',password:v.password,email_confirm:true,
  app_metadata:{tovarix_staff_request:prep.data},user_metadata:{full_name:v.name.trim(),tovarix_control_invite_proof:proof}});
 if(created.error||!created.data.user){const code=created.error?.code;
  if(code==='weak_password')return respond(400,'fields');
  if(code==='email_exists'||code==='user_already_exists')return respond(409,'unavailable_login');
  return unconfirmed();}
 return respond(201,'created');
 }catch{return unconfirmed();}
});
