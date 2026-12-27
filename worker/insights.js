import {sameOriginWrite,isJSON} from './write-policy.js';
// Deliberately strict metadata contract: no arbitrary strings, filenames, URLs, or cells.
export const betaOne = env => env.BETA_ONE === 'true' || env.BETA_ONE === true;
const uuid = x => typeof x === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x);
const enumOf = (...values) => x => values.includes(x);
const count = x => Number.isSafeInteger(x) && x >= 0 && x <= 10_000_000;
const mode = enumOf('sample','real','unknown');
const stages = enumOf('upload','map','review','export');
const errors = enumOf('parse','size','mapping','engine','freshness','download','network','unsupported','unknown');
const sources = enumOf('direct','reddit','x','google','linkedin','shopify','chatgpt','perplexity','guide','other');
const campaigns = enumOf('none','x_safety','x_productivity','x_margin','x_free_service','cost_calculator','reddit','linkedin','other');
const devices = enumOf('mobile','desktop','tablet','other');
const schemas = {
 landing_view:{}, operation_start:{}, export_manifest:{}, export_recovery:{},
 page_view:{}, landing_upload_click:{}, landing_demo_click:{}, workspace_open:{}, demo_start:{}, pricing_view:{}, tutorial_open:{},
 import_outcome:details=>exact(details,{tested:enumOf('yes','no','not_yet'),result:enumOf('matched','not_matched','unsure','not_asked'),reason:enumOf('none','wrong_values','missing_products','shopify_rejected','other')})&&(details.tested==='yes'?details.result!=='not_asked'&&(details.result==='not_matched'?details.reason!=='none':details.reason==='none'):details.result==='not_asked'&&details.reason==='none'),
 nav_click:{from:enumOf('workspace','templates','tutorial','pricing','privacy','step_1','step_2','step_3','step_4'),to:enumOf('workspace','templates','tutorial','pricing','privacy','step_1','step_2','step_3','step_4'),control:enumOf('tab','step','tutorial_next','tutorial_back'),sequence:count,elapsedMs:count,clientAt:x=>Number.isSafeInteger(x)&&x>0},
 task_intent:{intent:enumOf('price','cost','unsure')},
 stage_blocked:{stage:stages,reason:enumOf('missing_catalog','missing_supplier','missing_report','no_selection','engine_loading','invalid_mapping','fresh_catalog_missing','freshness_conflict','confirmation_required')},
 action_attempt:{action:enumOf('upload_catalog','upload_supplier','upload_fresh','scan','freshness_check','download_update','download_previous','save_mapping','use_mapping')},
 action_failed:{action:enumOf('upload_catalog','upload_supplier','upload_fresh','scan','freshness_check','download_update','download_previous','save_mapping','use_mapping'),code:errors},
 stage_recovered:{stage:stages,action:enumOf('upload','mapping','scan','fresh_catalog','confirm','retry')},
 scan_finding:{reason:enumOf('unsupported_cell','missing_sku','duplicate_sku','unmatched_sku','missing_handle','invalid_value','unchanged','threshold_review'),severity:enumOf('blocked','review','unchanged'),rows:count},
 step_view:{stage:stages}, upload_ok:{kind:enumOf('catalog','supplier','fresh'),format:enumOf('csv','xlsx'),bytes:count,rows:count,columns:count},
 upload_error:{kind:enumOf('catalog','supplier','fresh'),code:errors},
 mapping_changed:{field:enumOf('sku','price','locale','currency','priceMode','markup','target','threshold','sheet','headerRow')},
 template_saved:{}, template_used:{}, template_error:{}, ai_interest:{},
 challenge_start:{}, challenge_reveal:{check:enumOf('price','sku','snapshot')}, challenge_complete:{}, challenge_real_click:{},
 sample_template_click:{template:enumOf('risks','selling','cost','markup')},
 sample_template_download:{template:enumOf('risks','selling','cost','markup'),kind:enumOf('catalogue','supplier'),format:enumOf('csv','xlsx')}, sample_exit:{},
 scan_complete:{target:enumOf('price','cost'),ready:count,review:count,blocked:count,same:count,matched:count,unmatched:count,duplicates:count,ms:count},
 scan_error:{code:errors}, freshness_ok:{}, freshness_error:{code:errors},
 selection_changed:{selected:count}, confirmation_changed:{confirmed:x=>typeof x==='boolean'},
 export_update:{rows:count}, export_rollback:{rows:count}, export_error:{code:errors},
 workflow_reset:{}, feedback_open:{}, feedback_sent:{}, sign_in_clicked:{}
};
const exact=(value, schema)=>value && typeof value==='object' && !Array.isArray(value) &&
 Object.keys(value).length===Object.keys(schema).length && Object.entries(schema).every(([key,check])=>Object.hasOwn(value,key)&&check(value[key]));
export function validEvent(body){
 const valid=exact(body,{id:uuid,visitor:uuid,session:uuid,event:x=>typeof x==='string'&&Object.hasOwn(schemas,x),mode,source:sources,campaign:campaigns,device:devices,details:x=>x!==null&&typeof x==='object'});
 if(!valid||(body.event==='import_outcome'&&body.mode!=='real'))return false;
 const schema=schemas[body.event];
 return typeof schema==='function'?schema(body.details):exact(body.details,schema);
}
export function validFeedback(body){
 return exact(body,{id:uuid,category:enumOf('feature','bug','workflow','general'),message:x=>typeof x==='string'&&x.trim().length>=10&&x.length<=2000,replyEmail:x=>typeof x==='string'&&x.length<=254&&(!x||/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(x)),session:x=>x===null||uuid(x)});
}
export const isAdmin=(user,env)=>typeof user==='string'&&user.startsWith('google:')&&String(env.ADMIN_GOOGLE_SUBS||'').split(',').map(x=>x.trim()).filter(Boolean).includes(user.slice(7));
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
const day=86400000;
async function readJSON(request,max){
 if(!isJSON(request)||Number(request.headers.get('content-length'))>max||!request.body)throw Error('invalid');
 const reader=request.body.getReader();let n=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>max){await reader.cancel();throw Error('invalid');}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(n);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export async function recordEvent(db,b,now=Date.now()){
 // Batch is atomic in D1; session ownership is checked before accepting an event.
 const s=await db.prepare('SELECT visitor_id FROM analytics_sessions WHERE id=?').bind(b.session).first();
 if(s&&s.visitor_id!==b.visitor)return false;
 await db.batch([
 db.prepare('INSERT INTO analytics_visitors VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET last_seen=max(last_seen,excluded.last_seen)').bind(b.visitor,now,now),
 db.prepare('INSERT INTO analytics_sessions VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET last_seen=max(last_seen,excluded.last_seen) WHERE visitor_id=excluded.visitor_id').bind(b.session,b.visitor,now,now,b.source,b.campaign,b.device),
 db.prepare('INSERT OR IGNORE INTO analytics_events SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM analytics_sessions WHERE id=? AND visitor_id=?)').bind(b.id,b.session,now,b.event,b.mode,JSON.stringify(b.details),b.session,b.visitor)
 ]);return true;
}
export async function deliverFeedback(env,id){
 const db=env.DB;
 const config=Boolean(env.FEEDBACK_EMAIL&&env.FEEDBACK_FROM&&env.RESEND_API_KEY);
 if(!config){await db.prepare("UPDATE feedback_delivery SET status='unconfigured',updated_at=? WHERE feedback_id=? AND status IN ('pending','failed','unconfigured')").bind(Date.now(),id).run();return 'unconfigured';}
 const now=Date.now();
 const claim=await db.prepare("UPDATE feedback_delivery SET status='sending',attempts=attempts+1,updated_at=? WHERE feedback_id=? AND attempts<5 AND (status IN ('pending','failed','unconfigured') OR (status='sending' AND updated_at<?))").bind(now,id,now-600000).run();
 if(!claim.meta.changes)return (await db.prepare('SELECT status FROM feedback_delivery WHERE feedback_id=?').bind(id).first())?.status||'missing';
 let status='failed';
 try{
 const row=await db.prepare('SELECT category,message,reply_email FROM feedback WHERE id=?').bind(id).first();
 const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{authorization:'Bearer '+env.RESEND_API_KEY,'content-type':'application/json','idempotency-key':'safeprice-feedback-'+id},body:JSON.stringify({from:env.FEEDBACK_FROM,to:[env.FEEDBACK_EMAIL],subject:'SafePrice feedback: '+row.category,text:row.message+(row.reply_email?'\n\nReply email: '+row.reply_email:''),...(row.reply_email?{reply_to:row.reply_email}:{})}),signal:AbortSignal.timeout(8000)});
 if(response.ok)status='sent';
 }catch{/* no provider payload or user text in logs */}
 await db.prepare("UPDATE feedback_delivery SET status=?,updated_at=? WHERE feedback_id=? AND status='sending' AND updated_at=?").bind(status,Date.now(),id,now).run();return status;
}
async function limiter(request,env,binding){
 const limit=env[binding];if(!limit)return false;
 // Cloudflare supplies this header; use only as an ephemeral rate-limit key, never store it.
 return (await limit.limit({key:request.headers.get('CF-Connecting-IP')||'unknown'})).success;
}
async function rows(db,sql,...args){return (await db.prepare(sql).bind(...args).all()).results;}
export async function summary(db,days,now=Date.now()){
 const since=now-days*day;
 const events=await rows(db,'SELECT event,mode,count(*) AS total,count(DISTINCT session_id) AS sessions FROM analytics_events WHERE occurred_at>=? GROUP BY event,mode ORDER BY event,mode',since);
 const overview=await db.prepare(`SELECT count(*) AS sessions,coalesce(round(avg(last_seen-started_at)/1000),0) AS avg_observed_seconds FROM analytics_sessions WHERE started_at>=?`).bind(since).first();

 const acquisition=await rows(db,`SELECT s.source,s.campaign,s.device,count(DISTINCT s.id) AS sessions,
  count(DISTINCT CASE WHEN e.event='landing_upload_click' THEN s.id END) AS upload_intent,
  count(DISTINCT CASE WHEN e.event='landing_demo_click' THEN s.id END) AS demo_intent,
  count(DISTINCT CASE WHEN e.event='scan_complete' AND e.mode='real' THEN s.id END) AS real_scans,
  count(DISTINCT CASE WHEN e.event='export_update' AND e.mode='real' THEN s.id END) AS real_downloads
  FROM analytics_sessions s LEFT JOIN analytics_events e ON e.session_id=s.id
  WHERE s.started_at>=? GROUP BY s.source,s.campaign,s.device ORDER BY sessions DESC LIMIT 100`,since);
 const activity=await rows(db,'SELECT s.id,s.started_at,s.last_seen,s.source,s.campaign,s.device,(SELECT count(*) FROM analytics_events e WHERE e.session_id=s.id) AS events FROM analytics_sessions s WHERE started_at>=? ORDER BY last_seen DESC LIMIT 100',since);
 const feedback=await rows(db,'SELECT f.id,f.created_at,f.category,f.message,f.reply_email,d.status,d.attempts FROM feedback f JOIN feedback_delivery d ON f.id=d.feedback_id WHERE f.created_at>=? ORDER BY f.created_at DESC LIMIT 100',since);
 const issues=await rows(db,"SELECT event,json_extract(details,'$.code') AS code,count(*) AS total,count(DISTINCT session_id) AS sessions FROM analytics_events WHERE occurred_at>=? AND event IN ('upload_error','scan_error','freshness_error','export_error','action_failed') GROUP BY event,code ORDER BY total DESC",since);
 const blockers=await rows(db,"SELECT json_extract(details,'$.stage') AS stage,json_extract(details,'$.reason') AS reason,count(*) AS total,count(DISTINCT session_id) AS sessions FROM analytics_events WHERE occurred_at>=? AND event='stage_blocked' AND mode!='sample' GROUP BY stage,reason ORDER BY total DESC",since);
 const attempts=await rows(db,"SELECT mode,json_extract(details,'$.action') AS action,count(*) AS total,count(DISTINCT session_id) AS sessions FROM analytics_events WHERE occurred_at>=? AND event='action_attempt' GROUP BY mode,action ORDER BY total DESC",since);
 const failures=await rows(db,"SELECT mode,json_extract(details,'$.action') AS action,json_extract(details,'$.code') AS code,count(*) AS total,count(DISTINCT session_id) AS sessions FROM analytics_events WHERE occurred_at>=? AND event='action_failed' GROUP BY mode,action,code ORDER BY total DESC",since);
 const recoveries=await rows(db,"SELECT mode,json_extract(details,'$.stage') AS stage,json_extract(details,'$.action') AS action,count(*) AS total,count(DISTINCT session_id) AS sessions FROM analytics_events WHERE occurred_at>=? AND event='stage_recovered' GROUP BY mode,stage,action ORDER BY total DESC",since);
 const findings=await rows(db,"SELECT json_extract(details,'$.severity') AS severity,json_extract(details,'$.reason') AS reason,sum(json_extract(details,'$.rows')) AS rows,count(*) AS scans,count(DISTINCT session_id) AS sessions FROM analytics_events WHERE occurred_at>=? AND event='scan_finding' AND mode='real' GROUP BY severity,reason ORDER BY rows DESC",since);
 const funnel=await rows(db,"SELECT event,count(DISTINCT session_id) AS sessions FROM analytics_events WHERE occurred_at>=? AND mode!='sample' AND event IN ('page_view','landing_upload_click','workspace_open','upload_ok','scan_complete','freshness_ok','export_update','export_rollback') GROUP BY event",since);
 const navigation=await rows(db,`SELECT json_extract(details,'$.from') AS from_page,json_extract(details,'$.to') AS to_page,json_extract(details,'$.control') AS control,count(*) AS clicks,count(DISTINCT session_id) AS sessions,coalesce(round(avg(json_extract(details,'$.elapsedMs'))),0) AS avg_gap_ms FROM analytics_events WHERE occurred_at>=? AND event='nav_click' GROUP BY from_page,to_page,control ORDER BY clicks DESC LIMIT 100`,since);
 const intents=await rows(db,"SELECT json_extract(details,'$.intent') AS intent,mode,count(*) AS total,count(DISTINCT session_id) AS sessions FROM analytics_events WHERE occurred_at>=? AND event='task_intent' GROUP BY intent,mode ORDER BY intent,mode",since);
 const importOutcomes=await rows(db,"SELECT json_extract(details,'$.tested') AS tested,json_extract(details,'$.result') AS result,json_extract(details,'$.reason') AS reason,count(*) AS total,count(DISTINCT session_id) AS sessions FROM analytics_events WHERE occurred_at>=? AND event='import_outcome' AND mode='real' GROUP BY tested,result,reason ORDER BY tested,result,reason",since);
 const abandonment=await rows(db,"SELECT stage,count(*) AS sessions FROM (SELECT (SELECT json_extract(e.details,'$.stage') FROM analytics_events e WHERE e.session_id=s.id AND e.event='step_view' AND e.mode!='sample' ORDER BY e.occurred_at DESC,e.rowid DESC LIMIT 1) AS stage FROM analytics_sessions s WHERE s.started_at>=? AND s.last_seen<? AND NOT EXISTS (SELECT 1 FROM analytics_events e WHERE e.session_id=s.id AND e.event='export_update' AND e.mode='real')) WHERE stage IS NOT NULL GROUP BY stage",since,now-30*60000);
 const volume=await db.prepare("SELECT count(*) AS scans,coalesce(sum(json_extract(details,'$.matched')),0) AS matched,coalesce(sum(json_extract(details,'$.unmatched')),0) AS unmatched,coalesce(sum(json_extract(details,'$.duplicates')),0) AS duplicates,coalesce(round(avg(json_extract(details,'$.ms'))),0) AS avg_ms FROM analytics_events WHERE occurred_at>=? AND event='scan_complete' AND mode='real'").bind(since).first();

 return {days,overview,events,acquisition,activity,feedback,issues,blockers,attempts,failures,recoveries,findings,funnel,intents,navigation,abandonment,volume,importOutcomes};
}
export async function insightRoute(request,env,user,origin){
 const url=new URL(request.url),path=url.pathname;
 if(!path.startsWith('/api/insights/')&&!path.startsWith('/api/admin/'))return null;
 if(url.origin!==origin)return json({error:'Invalid origin'},403);
 const admin=path.startsWith('/api/admin/');
 if(admin&&!isAdmin(user,env))return json({error:'Forbidden'},403);
 if(!env.DB)return json({error:'Service unavailable'},503);
 const db=env.DB;
 if(path==='/api/admin/summary'&&request.method==='GET'){
  const days=Number(url.searchParams.get('days')||7);if(![1,7,30,90].includes(days))return json({error:'Invalid date range'},400);
  await db.prepare('INSERT INTO admin_audit VALUES (?,?,?,?)').bind(crypto.randomUUID(),Date.now(),user,'summary_view').run();
  return json(await summary(db,days));
 }
 if(path==='/api/admin/session'&&request.method==='GET'){
  const id=url.searchParams.get('id');if(!uuid(id))return json({error:'Invalid session'},400);
  await db.prepare('INSERT INTO admin_audit VALUES (?,?,?,?)').bind(crypto.randomUUID(),Date.now(),user,'session_view').run();
  return json({events:await rows(db,'SELECT occurred_at,event,mode,details FROM analytics_events WHERE session_id=? ORDER BY occurred_at,rowid LIMIT 300',id)});
 }
 if(request.method!=='POST')return json({error:'Method not allowed'},405);
 if(!sameOriginWrite(request,origin))return json({error:'Invalid origin'},403);
 if(!await limiter(request,env,path==='/api/insights/events'?'ANALYTICS_LIMIT':'FEEDBACK_LIMIT'))return json({error:'Too many requests or service unavailable'},429);
 let b;try{b=await readJSON(request,path==='/api/insights/events'?2048:8192);}catch{return json({error:'Invalid request'},400);}
 if(path==='/api/insights/events'){
  if(!validEvent(b))return json({error:'Invalid event'},400);
  return await recordEvent(db,b)?json({ok:true}):json({error:'Invalid session'},409);
 }
 if(path==='/api/insights/feedback'){
  if(!validFeedback(b))return json({error:'Invalid feedback'},400);
  // Persist before attempting email. Repeated ID behaves idempotently (no overwrite).
  const now=Date.now();
  await db.batch([db.prepare('INSERT OR IGNORE INTO feedback VALUES (?,?,?,?,?,?)').bind(b.id,now,b.category,b.message.trim(),b.replyEmail||null,b.session),
   db.prepare("INSERT OR IGNORE INTO feedback_delivery VALUES (?,'pending',0,?)").bind(b.id,now)]);
  const existing=await db.prepare('SELECT category,message,reply_email,session_id FROM feedback WHERE id=?').bind(b.id).first();
  if(existing.category!==b.category||existing.message!==b.message.trim()||existing.reply_email!==(b.replyEmail||null)||existing.session_id!==b.session)return json({error:'Feedback ID conflict'},409);
  let delivery='pending';try{delivery=await deliverFeedback(env,b.id);}catch{/* already stored */}
  return json({saved:true,delivery},201);
 }
 if(path==='/api/admin/retry-feedback'){
  if(!exact(b,{id:uuid}))return json({error:'Invalid feedback'},400);
  await db.prepare('INSERT INTO admin_audit VALUES (?,?,?,?)').bind(crypto.randomUUID(),Date.now(),user,'feedback_retry').run();
  return json({delivery:await deliverFeedback(env,b.id)});
 }
 return json({error:'Not found'},404);
}
export async function purge(db,now=Date.now()){
 await db.batch([
 db.prepare('DELETE FROM analytics_events WHERE occurred_at<?').bind(now-90*day),
 db.prepare('DELETE FROM analytics_sessions WHERE last_seen<? AND NOT EXISTS (SELECT 1 FROM analytics_events WHERE session_id=analytics_sessions.id)').bind(now-90*day),
 db.prepare('DELETE FROM analytics_visitors WHERE last_seen<? AND NOT EXISTS (SELECT 1 FROM analytics_sessions WHERE visitor_id=analytics_visitors.id)').bind(now-90*day),
 db.prepare('DELETE FROM feedback_delivery WHERE feedback_id IN (SELECT id FROM feedback WHERE created_at<?)').bind(now-365*day),
 db.prepare('DELETE FROM feedback WHERE created_at<?').bind(now-365*day),
 db.prepare('DELETE FROM admin_audit WHERE occurred_at<?').bind(now-90*day),
 db.prepare('DELETE FROM sessions WHERE expires_at<?').bind(now)
 ]);
}
