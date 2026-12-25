// Private product model endpoint. The caller token is never sent to third parties.
import {createClient} from 'npm:@supabase/supabase-js@2.119.2';
import {validateProductGlb,readModelBody,MODEL_BUCKET,MAX_MODEL_BYTES} from '../_shared/product-model.ts';
const uuid=(s:unknown):s is string=>typeof s==='string'&&/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(s);
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('origin')||'';
 const origins=(Deno.env.get('TOVARIX_MODEL_ORIGINS')||'https://tovarix-cloud.vercel.app,https://localhost,capacitor://localhost').split(',').map(s=>s.trim());
 const headers:Record<string,string>={'Cache-Control':'private, no-store','Vary':'Origin','X-Content-Type-Options':'nosniff','Content-Type':'application/json'};
 const reply=(status:number,code:string)=>new Response(JSON.stringify({code}),{status,headers});
 if(origin&&!origins.includes(origin))return reply(403,'access');if(origin)headers['Access-Control-Allow-Origin']=origin;
 headers['Access-Control-Allow-Headers']='authorization, apikey, content-type, x-client-info';headers['Access-Control-Allow-Methods']='GET, PUT, DELETE, OPTIONS';
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});if(!['GET','PUT','DELETE'].includes(req.method))return reply(405,'method');
 const bearer=req.headers.get('authorization')||'';if(!/^Bearer [^\s]+$/i.test(bearer))return reply(401,'access');
 const params=new URL(req.url).searchParams,business=params.get('business'),product=params.get('product');if(!uuid(business)||!uuid(product))return reply(400,'fields');
 try{
  const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');if(!url||!anon||!service)return reply(503,'unavailable');
  const auth={persistSession:false,autoRefreshToken:false,detectSessionInUrl:false};const boundedFetch=(input:RequestInfo|URL,init?:RequestInit)=>fetch(input,{...init,signal:AbortSignal.timeout(25000)});
  const caller=createClient(url,anon,{auth,global:{fetch:boundedFetch,headers:{Authorization:bearer}}});const {data,error}=await caller.auth.getUser(bearer.slice(7));if(error||!data.user)return reply(401,'access');
  const access=await caller.rpc('product_model_access',{p_business:business,p_product:product});if(access.error||!access.data)return reply(503,'unavailable');
  const perms=access.data as {view?:boolean;manage?:boolean;present?:boolean;session?:string};
  if(req.method==='GET'&&(!perms.view||!perms.present))return reply(perms.view?404:403,perms.view?'missing':'access');
  if(req.method==='PUT'&&(!perms.view||!perms.manage)||req.method==='DELETE'&&!perms.manage)return reply(403,'access');
  const path=business.toLowerCase()+'/'+product.toLowerCase()+'.glb';const admin=createClient(url,service,{auth,global:{fetch:boundedFetch}});const storage=admin.storage.from(MODEL_BUCKET);
  if(req.method==='GET'){
   const download=await storage.download(path);if(download.error||!download.data)return reply(503,'unavailable');
   if(download.data.size>MAX_MODEL_BYTES)return reply(422,'format');const bytes=new Uint8Array(await download.data.arrayBuffer());if(!validateProductGlb(bytes).ok)return reply(422,'format');
   return new Response(download.data,{status:200,headers:{...headers,'Content-Type':'application/octet-stream'}});
  }
  if(!uuid(perms.session))return reply(403,'access');
  let bytes:Uint8Array|null=null;
  if(req.method==='PUT'){
   if(!['model/gltf-binary','application/octet-stream'].includes((req.headers.get('content-type')??'').split(';')[0]))return reply(415,'format');
   bytes=await readModelBody(req);if(!bytes)return reply(413,'size');const check=validateProductGlb(bytes);if(!check.ok)return reply(check.reason==='size'?413:400,check.reason);
  }
  const operation=req.method==='PUT'?'upload':'remove';const reserve=await admin.rpc('product_model_reserve',{p_business:business,p_product:product,p_actor:data.user.id,p_session:perms.session,p_operation:operation});
  if(reserve.error){const c=reserve.error.code;return reply(c==='55P03'?409:c==='P0001'?409:c==='42501'?403:503,c==='55P03'?'busy':c==='P0001'?'capacity':c==='42501'?'access':'unavailable');}
  if(!reserve.data&&operation==='remove')return reply(200,'removed');if(!uuid(reserve.data))return reply(503,'unavailable');
  let success=false;try{const result=operation==='upload'?await storage.upload(path,new Blob([bytes!.slice().buffer as ArrayBuffer],{type:'model/gltf-binary'}),{upsert:true,contentType:'model/gltf-binary',cacheControl:'0'}):await storage.remove([path]);success=!result.error;}catch {success=false;}
  const finish=await admin.rpc('product_model_finish',{p_business:business,p_product:product,p_lease:reserve.data,p_operation:operation,p_success:success});
  if(finish.error||finish.data!==true||!success)return reply(503,'unconfirmed');return reply(operation==='upload'?201:200,operation==='upload'?'saved':'removed');
 }catch{return reply(503,'unavailable');}
});
