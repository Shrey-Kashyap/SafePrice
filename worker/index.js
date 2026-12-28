// Asset map is generated at build time, no spreadsheet payload is accepted by any route.
import { assets } from './assets.js';
const csp="default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
function json(data,status=200){return Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});}
function identity(request){return request.headers.get('oai-authenticated-user-id');}
export async function handle(request,env){
 const url=new URL(request.url), path=url.pathname;
 if(path==='/api/account'){
  if(request.method!=='GET')return json({error:'Method not allowed'},405);
  const user=identity(request);if(!user)return json({signedIn:false,freeExport:false,checkoutEnabled:false});
  const row=await env.DB.prepare('SELECT request_id FROM export_claims WHERE user_id = ?').bind(user).first();
  return json({signedIn:true,freeExport:!row,checkoutEnabled:false});
 }
 if(path==='/api/export/claim'){
  if(request.method!=='POST')return json({error:'Method not allowed'},405);
  const user=identity(request);if(!user)return json({error:'Sign in first'},401);
  if(request.headers.get('origin')!==url.origin||!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Invalid origin or content type'},403);
  if(Number(request.headers.get('content-length'))>256)return json({error:'Invalid request'},400);
  let body;try{const raw=await request.text();if(raw.length>256)return json({error:'Invalid request'},400);body=JSON.parse(raw);}catch{return json({error:'Invalid request'},400);}
  if(!body||Object.keys(body).length!==1||typeof body.requestId!=='string'||!/^[-a-f0-9]{36}$/.test(body.requestId))return json({error:'Invalid request'},400);
  await env.DB.prepare('INSERT OR IGNORE INTO export_claims(user_id,request_id) VALUES (?,?)').bind(user,body.requestId).run();
  const row=await env.DB.prepare('SELECT request_id FROM export_claims WHERE user_id = ?').bind(user).first();
  return row?.request_id===body.requestId?json({granted:true}):json({granted:false,error:'Free export already claimed. Paid checkout is not enabled during beta.'},409);
 }
 if(path==='/api/checkout')return json({error:'Checkout is not enabled. No payments are being collected.'},503);
 if(request.method!=='GET'&&request.method!=='HEAD')return new Response('Method not allowed',{status:405});
 const asset=assets[path==='/'?'/index.html':path];
 if(!asset)return new Response('Not found',{status:404});
 const body=request.method==='HEAD'?null:asset.binary?Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)):asset.body;
 return new Response(body,{headers:{'content-type':asset.type,'content-security-policy':csp,'x-content-type-options':'nosniff','referrer-policy':'no-referrer','cache-control':'no-store'}});
}
export default {async fetch(request,env){try{return await handle(request,env);}catch{return json({error:'Service temporarily unavailable'},503);}}};
