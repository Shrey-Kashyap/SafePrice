import {sameOriginWrite,isJSON} from './write-policy.js';
import {betaOne,isAdmin,insightRoute,purge} from './insights.js';
import {PUBLIC_ORIGIN as ORIGIN,bingVerification,verificationResponse} from './seo.js';
import {publicPolicy} from './policy.js';
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'}});
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('');
const cookie=(name,value,age)=>name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age;
const getCookie=(request,name)=>request.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1);
const redirect=(url,cookies=[])=>{const headers=new Headers({location:url,'cache-control':'no-store','referrer-policy':'no-referrer','x-robots-tag':'noindex, nofollow'});for(const c of cookies)headers.append('set-cookie',c);return new Response(null,{status:303,headers});};
const CSP="default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
const secureResponse=response=>{
 const headers=new Headers(response.headers);
 headers.set('content-security-policy',CSP);
 headers.set('x-content-type-options','nosniff');
 headers.set('referrer-policy','no-referrer');
 headers.set('strict-transport-security','max-age=31536000');
 headers.set('x-frame-options','DENY');
 headers.set('permissions-policy','camera=(), microphone=(), geolocation=(), payment=()');
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
};
const ready=env=>Boolean(env.DB&&env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET);
const safeToken=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
async function identity(request,env){const token=getCookie(request,'__Host-sp_session');if(!ready(env)||!safeToken(token))return null;const row=await env.DB.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at > ?').bind(await hash(token),Date.now()).first();return row?.user_id??null;}
async function auth(request,env,url){
 if(!ready(env))return json({error:'Google sign-in is not configured yet.'},503);
 if(url.origin!==ORIGIN)return json({error:'Invalid origin'},403);
 if(url.pathname==='/auth/google'&&request.method==='GET'){
  const state=random(),verifier=random();
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
  const challenge=btoa(String.fromCharCode(...digest)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
  const target=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  target.search=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:ORIGIN+'/auth/google/callback',response_type:'code',scope:'openid',state,code_challenge:challenge,code_challenge_method:'S256'}).toString();
  return redirect(target.href,[cookie('__Host-sp_oauth',state+'.'+verifier,600)]);
 }
 if(url.pathname==='/auth/google/callback'&&request.method==='GET'){
  const [state,verifier]=(getCookie(request,'__Host-sp_oauth')||'').split('.');
  const clear=cookie('__Host-sp_oauth','',0);
  if(!safeToken(state)||!safeToken(verifier)||url.searchParams.get('state')!==state||!url.searchParams.get('code'))return redirect('/?auth=failed',[clear]);
  const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:url.searchParams.get('code'),client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:ORIGIN+'/auth/google/callback',grant_type:'authorization_code',code_verifier:verifier})});
  if(!response.ok)return redirect('/?auth=failed',[clear]);
  const {access_token}=await response.json();if(typeof access_token!=='string')return redirect('/?auth=failed',[clear]);
  const profile=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{authorization:'Bearer '+access_token}});
  if(!profile.ok)return redirect('/?auth=failed',[clear]);
  const {sub}=await profile.json();if(typeof sub!=='string'||!sub||sub.length>255)return redirect('/?auth=failed',[clear]);
  const token=random(),user='google:'+sub;
  await env.DB.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES (?,?,?)').bind(await hash(token),user,Date.now()+86400000*7).run();
  return redirect('/',[clear,cookie('__Host-sp_session',token,604800)]);
 }
 if(url.pathname==='/auth/logout'&&request.method==='POST'){
  if(!sameOriginWrite(request,ORIGIN)||request.headers.get('x-safeprice-action')!=='logout')return json({error:'Logout rejected'},403);
  const token=getCookie(request,'__Host-sp_session');if(safeToken(token))await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await hash(token)).run();
  return new Response(null,{status:204,headers:{'cache-control':'no-store','set-cookie':cookie('__Host-sp_session','',0)}});
 }
 return json({error:'Not found'},404);
}
export async function handle(request,env){
 const url=new URL(request.url),path=url.pathname;
 const bing=bingVerification(request,env.BING_SITE_AUTH);
 if(bing)return bing;
 const verification=verificationResponse(request,env.GOOGLE_SITE_VERIFICATION_FILE);if(verification)return verification;
 if(path.startsWith('/auth/'))return auth(request,env,url);
 if(path.startsWith('/api/insights/')||path.startsWith('/api/admin/'))return insightRoute(request,env,path.startsWith('/api/admin/')?await identity(request,env):null,ORIGIN);
 if(['/admin','/admin/','/admin.html'].includes(path)){
  if(!isAdmin(await identity(request,env),env))return json({error:'Forbidden'},403);
 }
 if(path==='/api/agent/capabilities'){
  if(request.method!=='GET')return json({error:'Method not allowed'},405);
  return json({version:1,protocols:['openapi-3.1'],tools:[{name:'get_safeprice_policy',method:'GET',path:'/api/policy',sideEffects:false},{name:'get_safeprice_capabilities',method:'GET',path:'/api/agent/capabilities',sideEffects:false}],constraints:{spreadsheetUploads:false,rawSpreadsheetValues:false,skuOrPricePayloads:false,writeActions:false,merchantApprovalRequired:true},policy:publicPolicy()});
 }
 if(path==='/api/policy'){
  if(request.method!=='GET')return json({error:'Method not allowed'},405);
  return json(publicPolicy());
 }
 if(path==='/api/account'){
  if(request.method!=='GET')return json({error:'Method not allowed'},405);
  const user=await identity(request,env);
  const beta=betaOne(env);
  const row=user&&!beta?await env.DB.prepare('SELECT request_id FROM export_claims WHERE user_id=?').bind(user).first():null;
  return json({signedIn:!!user,freeExport:beta||!!user&&!row,checkoutEnabled:false,authEnabled:ready(env),betaOne:beta,admin:isAdmin(user,env),insightsAvailable:!!env.DB,adminSetupId:user&&!env.ADMIN_GOOGLE_SUBS?user.slice(7):undefined});
 }
 if(path==='/api/export/claim'){
  if(request.method!=='POST')return json({error:'Method not allowed'},405);
  const user=await identity(request,env);if(!user&&!betaOne(env))return json({error:'Sign in first'},401);
  if(!sameOriginWrite(request,ORIGIN)||!isJSON(request))return json({error:'Invalid origin or content type'},403);
  if(Number(request.headers.get('content-length'))>256)return json({error:'Invalid request'},400);
  let body;try{const text=await request.text();if(text.length>256)throw Error();body=JSON.parse(text);}catch{return json({error:'Invalid request'},400);}
  if(!body||Object.keys(body).length!==1||typeof body.requestId!=='string'||!/^[-a-f0-9]{36}$/.test(body.requestId))return json({error:'Invalid request'},400);
  if(betaOne(env))return json({granted:true,betaOne:true});
  await env.DB.prepare('INSERT OR IGNORE INTO export_claims(user_id,request_id) VALUES (?,?)').bind(user,body.requestId).run();
  const row=await env.DB.prepare('SELECT request_id FROM export_claims WHERE user_id=?').bind(user).first();
  return row?.request_id===body.requestId?json({granted:true}):json({error:'Free export already claimed.'},409);
 }
 if(path.startsWith('/api/'))return json({error:'Checkout is not enabled.'},503);
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
 const assetPath=path==='/'?'/index.html':(['/admin','/admin/'].includes(path)?'/admin.html':path);
 const response=await env.ASSETS.fetch(assetPath!==path?new Request(new URL(assetPath,url),{method:request.method,headers:request.headers}):request);const headers=new Headers(response.headers);
 headers.set('content-security-policy',CSP);headers.set('x-content-type-options','nosniff');headers.set('referrer-policy','no-referrer');if(assetPath==='/admin.html'||/^\/google[A-Za-z0-9_-]{8,128}\.html$/.test(assetPath)){headers.set('cache-control','no-store');headers.set('x-robots-tag','noindex, nofollow');}
 if(url.origin!==ORIGIN || path==='/index.html' || response.status>=400){
  headers.set('x-robots-tag','noindex, follow');
 }
 return new Response(response.body,{status:response.status,headers});
}
export default {async scheduled(_controller,env,ctx){ctx.waitUntil(purge(env.DB));},async fetch(request,env){try{return secureResponse(await handle(request,env));}catch{return secureResponse(json({error:'Service temporarily unavailable'},503));}}};

