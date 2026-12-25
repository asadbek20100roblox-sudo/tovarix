// Loopback-only proxy for the disposable GoTrue/PostgREST test services.
import http from 'node:http';
http.createServer((req,res)=>{
 if(['/functions/v1/control-login','/functions/v1/control-shop-invite','/functions/v1/staff-account'].includes(req.url)){
  const upstream=http.request({host:'127.0.0.1',port:req.url.endsWith('staff-account')?54325:req.url.endsWith('control-login')?54322:54323,path:'/',method:req.method,headers:req.headers},response=>{
   res.writeHead(response.statusCode,response.headers);response.pipe(res);
  });
  upstream.on('error',()=>{res.writeHead(502);res.end();});req.pipe(upstream);return;
 }
 res.setHeader('Access-Control-Allow-Origin','http://127.0.0.1:4173');
 res.setHeader('Access-Control-Allow-Headers',req.headers['access-control-request-headers'] ?? 'authorization,apikey,content-type,x-client-info,prefer,x-supabase-api-version,content-profile,accept-profile');
 res.setHeader('Access-Control-Allow-Methods','GET,POST,PATCH,PUT,DELETE,OPTIONS');
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
 const auth=req.url.startsWith('/auth/v1/'), rest=req.url.startsWith('/rest/v1/');
 if(!auth&&!rest){res.writeHead(404);return res.end();}
 const upstream=http.request({host:'127.0.0.1',port:auth?59999:(process.env.TOVARIX_TEST_REST_PORT||53000),method:req.method,
  path:req.url.slice(auth?8:8),headers:req.headers},response=>{
   const headers={...response.headers};delete headers['access-control-allow-origin'];
   res.writeHead(response.statusCode,headers);response.pipe(res);
  });
 upstream.on('error',()=>{res.writeHead(502);res.end();});req.pipe(upstream);
}).listen(54321,'127.0.0.1');
