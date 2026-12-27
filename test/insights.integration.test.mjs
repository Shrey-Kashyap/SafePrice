import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import app from '../worker/cloudflare.js';
import {purge} from '../worker/insights.js';
const origin='https://safeprice.retailops.workers.dev',uuid=()=>crypto.randomUUID();
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+file,'utf8'));
 const DB={prepare(query){return{bind(...args){return{async run(){const r=sql.prepare(query).run(...args);return{meta:{changes:Number(r.changes)}};},async first(){return sql.prepare(query).get(...args)||null;},async all(){return{results:sql.prepare(query).all(...args)};}};}};},async batch(statements){sql.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const env={DB,BETA_ONE:'true',GOOGLE_CLIENT_ID:'test',GOOGLE_CLIENT_SECRET:'test',ADMIN_GOOGLE_SUBS:'admin',ANALYTICS_LIMIT:{limit:async()=>({success:true})},FEEDBACK_LIMIT:{limit:async()=>({success:true})},ASSETS:{fetch:async req=>new Response(new URL(req.url).pathname)}};
 const request=(path,body,headers={})=>app.fetch(new Request(origin+path,body===undefined?{headers}:{method:'POST',headers:{origin,'content-type':'application/json',...headers},body:JSON.stringify(body)}),env);
 const login=async(user,expires=Date.now()+20000)=>{const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,'0')).join('');sql.prepare('INSERT INTO sessions VALUES (?,?,?)').run(hash,'google:'+user,expires);return{cookie:'__Host-sp_session='+token};};
 return{sql,env,request,login};
}
const evt=(over={})=>({id:uuid(),visitor:uuid(),session:uuid(),source:'reddit',campaign:'reddit',device:'mobile',mode:'real',event:'page_view',details:{},...over});
const fb=(over={})=>({id:uuid(),category:'workflow',message:'Need better vendor mappings',replyEmail:'',session:null,...over});
test('beta on: repeated anonymous and signed-in claims without consumption; flag off restores original policy',async()=>{const {sql,env,request,login}=fixture();const account=await(await request('/api/account')).json();assert(account.betaOne&&account.freeExport);for(let i=0;i<5;i++)assert.equal((await request('/api/export/claim',{requestId:uuid()})).status,200);const user=await login('merchant');assert.equal((await request('/api/export/claim',{requestId:uuid()},user)).status,200);assert.equal(sql.prepare('SELECT count(*) n FROM export_claims').get().n,0);env.BETA_ONE='false';assert.equal((await request('/api/export/claim',{requestId:uuid()})).status,401);const id=uuid();assert.equal((await request('/api/export/claim',{requestId:id},user)).status,200);assert.equal((await request('/api/export/claim',{requestId:id},user)).status,200);assert.equal((await request('/api/export/claim',{requestId:uuid()},user)).status,409);assert.equal((await request('/api/checkout')).status,503);});
test('beta claims still validate origin and payload',async()=>{const {request}=fixture();assert.equal((await request('/api/export/claim',{requestId:uuid()},{origin:'https://evil.test'})).status,403);assert.equal((await request('/api/export/claim',{requestId:'bad'})).status,400);});
test('analytics real SQL: dedupe IDs, preserve separate sample/real counts, reject session hijack',async()=>{const {request,sql,login}=fixture();const e=evt();assert.equal((await request('/api/insights/events',e)).status,200);assert.equal((await request('/api/insights/events',e)).status,200);assert.equal((await request('/api/insights/events',{...e,id:uuid(),visitor:uuid()})).status,409);assert.equal((await request('/api/insights/events',{...e,id:uuid(),event:'export_update',details:{rows:5}})).status,200);assert.equal((await request('/api/insights/events',{...e,id:uuid(),mode:'sample',event:'export_update',details:{rows:2}})).status,200);assert.equal((await request('/api/insights/events',{...e,id:uuid(),mode:'unknown',event:'task_intent',details:{intent:'cost'}})).status,200);assert.equal((await request('/api/insights/events',{...e,id:uuid(),mode:'unknown',event:'task_intent',details:{intent:'supplier_price_dump'}})).status,400);assert.equal((await request('/api/insights/events',{...e,id:uuid(),event:'stage_blocked',details:{stage:'export',reason:'freshness_conflict'}})).status,200);assert.equal((await request('/api/insights/events',{...e,id:uuid(),event:'action_attempt',details:{action:'download_update'}})).status,200);assert.equal((await request('/api/insights/events',{...e,id:uuid(),event:'action_failed',details:{action:'download_update',code:'download'}})).status,200);assert.equal((await request('/api/insights/events',{...e,id:uuid(),event:'scan_finding',details:{reason:'duplicate_sku',severity:'blocked',rows:3}})).status,200);assert.equal((await request('/api/insights/events',{...e,id:uuid(),event:'stage_blocked',details:{stage:'export',reason:'customer_email'}})).status,400);assert.equal(sql.prepare('SELECT count(*) n FROM analytics_events').get().n,8);assert.equal(sql.prepare('SELECT count(*) n FROM analytics_visitors').get().n,1);const admin=await login('admin');const r=await request('/api/admin/summary?days=7',undefined,admin);assert.equal(r.status,200);const s=await r.json();assert.equal(s.overview.sessions,1);assert.equal(s.funnel.find(x=>x.event==='export_update').sessions,1);assert.equal(s.events.filter(x=>x.event==='export_update').length,2);assert.equal(s.intents.find(x=>x.intent==='cost').sessions,1);assert.equal(s.blockers.find(x=>x.reason==='freshness_conflict').sessions,1);assert.equal(s.attempts.find(x=>x.action==='download_update').sessions,1);assert.equal(s.failures.find(x=>x.action==='download_update').total,1);assert.equal(s.findings.find(x=>x.reason==='duplicate_sku').rows,3);assert.equal(s.attempts.find(x=>x.action==='download_update').mode,'real');const t=await(await request('/api/admin/session?id='+e.session,undefined,admin)).json();assert.equal(t.events.length,8);assert.equal(sql.prepare('SELECT count(*) n FROM admin_audit').get().n,2);});
test('self-reported import outcomes accept only bounded, coherent real-mode choices and aggregate separately',async()=>{const {request,login}=fixture();const e=evt({event:'import_outcome',mode:'real',details:{tested:'yes',result:'not_matched',reason:'missing_products'}});assert.equal((await request('/api/insights/events',e)).status,200);assert.equal((await request('/api/insights/events',{...e,id:uuid(),details:{tested:'yes',result:'not_matched',reason:'none'}})).status,400);assert.equal((await request('/api/insights/events',{...e,id:uuid(),details:{tested:'not_yet',result:'matched',reason:'none'}})).status,400);assert.equal((await request('/api/insights/events',{...e,id:uuid(),mode:'sample'})).status,400);assert.equal((await request('/api/insights/events',{...e,id:uuid(),details:{tested:'yes',result:'matched',reason:'wrong_values'}})).status,400);const admin=await login('admin');const summary=await(await request('/api/admin/summary?days=7',undefined,admin)).json();assert.equal(summary.importOutcomes.length,1);assert.equal(summary.importOutcomes[0].tested,'yes');assert.equal(summary.importOutcomes[0].result,'not_matched');assert.equal(summary.importOutcomes[0].sessions,1);});
test('analytics rejects foreign origin, unexpected fields, oversize, rate limited requests',async()=>{const {request,sql,env}=fixture();assert.equal((await request('/api/insights/events',evt(),{origin:'https://other.test'})).status,403);assert.equal((await request('/api/insights/events',evt({details:{price:'secret'}}))).status,400);assert.equal((await request('/api/insights/events',evt({details:{x:'x'.repeat(3000)}}))).status,400);env.ANALYTICS_LIMIT={limit:async()=>({success:false})};assert.equal((await request('/api/insights/events',evt())).status,429);assert.equal(sql.prepare('SELECT count(*) n FROM analytics_events').get().n,0);});
test('admin routes deny anonymous, nonadmin, expired session and spoofed headers; allow admin and revoke dynamically',async()=>{const {request,login,env}=fixture();for(const path of ['/admin','/admin.html','/api/admin/summary','/api/admin/session?id='+uuid()]){assert.equal((await request(path)).status,403);assert.equal((await request(path,undefined,await login('merchant'))).status,403);assert.equal((await request(path,undefined,{'oai-authenticated-user-id':'google:admin'})).status,403);}assert.equal((await request('/api/admin/summary',undefined,await login('admin',Date.now()-1))).status,403);const admin=await login('admin');assert.equal((await request('/admin',undefined,admin)).status,200);assert.equal((await request('/api/admin/summary?days=999',undefined,admin)).status,400);assert.equal((await request('/api/admin/retry-feedback',{id:uuid()},{...admin,origin:'https://evil.test'})).status,403);env.ADMIN_GOOGLE_SUBS='';assert.equal((await request('/api/admin/summary',undefined,admin)).status,403);});
test('feedback persists without email config, deduplicates and rejects ID conflict',async()=>{const {request,sql}=fixture();const form=fb();const r=await request('/api/insights/feedback',form);assert.equal(r.status,201);assert.deepEqual(await r.json(),{saved:true,delivery:'unconfigured'});assert.equal((await request('/api/insights/feedback',form)).status,201);assert.equal((await request('/api/insights/feedback',{...form,message:'Different message entirely'})).status,409);assert.equal(sql.prepare('SELECT count(*) n FROM feedback').get().n,1);assert.equal(sql.prepare('SELECT status FROM feedback_delivery').get().status,'unconfigured');});
test('feedback provider failure is durable; retry from authorized admin succeeds; fixed recipient, no duplicate sends',async(t)=>{const {request,sql,env,login}=fixture();Object.assign(env,{FEEDBACK_EMAIL:'owner@example.test',FEEDBACK_FROM:'safeprice@example.test',RESEND_API_KEY:'test'});let calls=0;const payloads=[];t.mock.method(globalThis,'fetch',async(url,opts)=>{calls++;assert.equal(url,'https://api.resend.com/emails');payloads.push(JSON.parse(opts.body));assert.match(opts.headers['idempotency-key'],/^safeprice-feedback-/);return new Response('',{status:calls===1?500:200});});const form=fb({replyEmail:'merchant@example.test'});assert.deepEqual(await(await request('/api/insights/feedback',form)).json(),{saved:true,delivery:'failed'});assert.equal(sql.prepare('SELECT count(*) n FROM feedback').get().n,1);assert.equal((await request('/api/admin/retry-feedback',{id:form.id})).status,403);const admin=await login('admin');assert.deepEqual(await(await request('/api/admin/retry-feedback',{id:form.id},admin)).json(),{delivery:'sent'});assert.deepEqual(await(await request('/api/admin/retry-feedback',{id:form.id},admin)).json(),{delivery:'sent'});assert.equal(calls,2);assert.deepEqual(payloads[0].to,['owner@example.test']);assert.equal(payloads[0].reply_to,'merchant@example.test');assert.equal(sql.prepare('SELECT attempts FROM feedback_delivery').get().attempts,2);});
test('feedback validation, rate limiting and cross-origin checks',async()=>{const {request,env,sql}=fixture();assert.equal((await request('/api/insights/feedback',fb({message:'short'}))).status,400);assert.equal((await request('/api/insights/feedback',fb(),{origin:'https://other.test'})).status,403);env.FEEDBACK_LIMIT={limit:async()=>({success:false})};assert.equal((await request('/api/insights/feedback',fb())).status,429);assert.equal(sql.prepare('SELECT count(*) n FROM feedback').get().n,0);});
test('retention removes expired events, sessions, visitors, feedback, deliveries and auth sessions',async()=>{const {request,sql,env,login}=fixture();await request('/api/insights/events',evt());await request('/api/insights/feedback',fb());await login('admin');await purge(env.DB,Date.now()+366*86400000);for(const table of ['analytics_events','analytics_sessions','analytics_visitors','feedback','feedback_delivery','sessions'])assert.equal(sql.prepare('SELECT count(*) n FROM '+table).get().n,0,table);});
test('production build keeps beta controls and analytics without pricing or checkout',()=>{
 const html=readFileSync('dist/cloudflare/index.html','utf8');
 const js=readFileSync('dist/cloudflare/legacy/app.js','utf8');
 assert.match(html,/id="view-workspace"/);
 assert.doesNotMatch(html,/id="(?:nav-pricing|view-pricing|buy)"|class="[^"]*\b(?:future-plan|planned-options)\b[^"]*"/);
 assert.match(html,/analyticsConsent/);
 assert.match(html,/feedbackForm/);
 assert.match(html,/\/auth\/google/);
 assert.match(js,/account\?\.betaOne/);
 assert.match(readFileSync('dist/cloudflare/admin.html','utf8'),/Beta insights/);
});
test('browser telemetry opt-in through actual Worker + SQLite, revocation stops new events',async(t)=>{
 const {sql,env}=fixture();
 const saved=new Map(),session=new Map();
 const storage=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
 const descriptors={};for(const [k,v] of Object.entries({window:{crypto,localStorage:storage(saved),sessionStorage:storage(session)},location:{search:'?utm_source=reddit&utm_campaign=customer-sensitive-string'},document:{referrer:'https://www.reddit.com/r/shopify?private=1'},matchMedia:()=>({matches:true})})){descriptors[k]=Object.getOwnPropertyDescriptor(globalThis,k);Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});}
 const pending=[];t.mock.method(globalThis,'fetch',(path,opts)=>{const p=app.fetch(new Request(origin+path,{...opts,headers:{...opts.headers,origin}}),env);pending.push(p);return p;});
 try{
 const analytics=await import('../public/telemetry.js?integration');
 assert.equal(analytics.initAnalytics(true),false);analytics.track('page_view');assert.equal(pending.length,0);
 analytics.setAnalyticsConsent(true);await Promise.all(pending);analytics.track('upload_ok',{kind:'catalog',format:'csv',bytes:200,rows:5,columns:3},'real');await Promise.all(pending);assert.equal(saved.has('sp.analytics.visitor.v1'),false);const anonymousSession=JSON.parse(session.get('sp.analytics.session.v1'));assert.match(anonymousSession.visitor,/^[a-f0-9-]{36}$/i);
 assert.equal(sql.prepare('SELECT count(*) n FROM analytics_events').get().n,2);
 const seen=sql.prepare('SELECT source,campaign,device FROM analytics_sessions').get();assert.deepEqual({...seen},{source:'reddit',campaign:'other',device:'mobile'});
 assert(analytics.currentAnalyticsSession());analytics.setAnalyticsConsent(false);analytics.track('export_update',{rows:5},'real');assert.equal(pending.length,2);assert.equal(analytics.currentAnalyticsSession(),null);assert.equal(saved.has('sp.analytics.visitor.v1'),false);assert.equal(session.has('sp.analytics.session.v1'),false);
 }finally{for(const [k,d] of Object.entries(descriptors))if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}
});
test('asset routes explicitly serve index and protected admin HTML without redirect; private admin shell is no-store',async()=>{const {request,login}=fixture();const home=await request('/');assert.equal(await home.text(),'/index.html');assert.equal((await request('/admin/')).status,403);const r=await request('/admin',undefined,await login('admin'));assert.equal(await r.text(),'/admin.html');assert.equal(r.headers.get('cache-control'),'no-store');assert.match(r.headers.get('content-security-policy'),/frame-ancestors 'none'/);});
test('acquisition shows distinct consented sessions by CTA, channel and real outcomes; sample downloads excluded',async()=>{
 const {request,login}=fixture();
 const a=evt({source:'x',campaign:'x_safety',mode:'unknown',event:'landing_upload_click'});
 const b=evt({source:'reddit',campaign:'reddit',mode:'unknown',event:'landing_demo_click'});
 for(const e of [a,{...a,id:uuid()},b,{...a,id:uuid(),mode:'real',event:'export_update',details:{rows:2}},{...b,id:uuid(),mode:'sample',event:'export_update',details:{rows:2}}])assert.equal((await request('/api/insights/events',e)).status,200);
 const s=await(await request('/api/admin/summary',undefined,await login('admin'))).json();
 assert.deepEqual(s.acquisition.find(x=>x.source==='x'),{source:'x',campaign:'x_safety',device:'mobile',sessions:1,upload_intent:1,demo_intent:0,real_scans:0,real_downloads:1});
 assert.deepEqual(s.acquisition.find(x=>x.source==='reddit'),{source:'reddit',campaign:'reddit',device:'mobile',sessions:1,upload_intent:0,demo_intent:1,real_scans:0,real_downloads:0});
});

test('security headers are applied consistently to API, authentication and static responses',async()=>{
 const {request}=fixture();
 for(const path of ['/api/account','/auth/google','/']){
  const response=await request(path);
  assert.equal(response.headers.get('strict-transport-security'),'max-age=31536000',path);
  assert.equal(response.headers.get('x-frame-options'),'DENY',path);
  assert.equal(response.headers.get('x-content-type-options'),'nosniff',path);
  assert.equal(response.headers.get('referrer-policy'),'no-referrer',path);
  assert.equal(response.headers.get('permissions-policy'),'camera=(), microphone=(), geolocation=(), payment=()',path);
  assert.match(response.headers.get('content-security-policy')||'',/frame-ancestors 'none'/,path);
  assert.match(response.headers.get('content-security-policy')||'',/script-src 'self'; script-src-attr 'none'/,path);
 }
});

test('logout requires same-origin intent and clears only the current session',async()=>{
 const {env,request,login}=fixture();
 const user=await login('merchant'),other=await login('other');
 const post=headers=>app.fetch(new Request(origin+'/auth/logout',{method:'POST',headers:{...user,...headers}}),env);
 const action={'x-safeprice-action':'logout'};
 for(const headers of [action,{origin},{...action,origin:'null'},{...action,origin:'https://other.test'},
  {...action,origin,'sec-fetch-site':'cross-site'},{...action,origin,'sec-fetch-site':'same-site'}]){
  assert.equal((await post(headers)).status,403);
 }
 assert.equal((await request('/auth/logout',undefined,user)).status,404);
 const signedIn=async headers=>(await(await request('/api/account',undefined,headers)).json()).signedIn;
 assert.equal(await signedIn(user),true);
 const response=await post({...action,origin,'sec-fetch-site':'same-origin'});
 assert.equal(response.status,204);
 assert.equal(response.headers.get('cache-control'),'no-store');
 assert.match(response.headers.get('set-cookie'),/^__Host-sp_session=; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=0$/);
 assert.equal(await signedIn(user),false);
 assert.equal(await signedIn(other),true);
 assert.equal((await post({...action,origin})).status,204);
});

test('JSON writes require the JSON media type and consistent browser metadata',async()=>{
 const {request}=fixture();
 for(const [path,body] of [['/api/export/claim',{requestId:uuid()}],['/api/insights/events',evt()]]){
  assert.equal((await request(path,body,{'sec-fetch-site':'cross-site'})).status,403);
  assert.ok([400,403].includes((await request(path,body,{'content-type':'application/json-other'})).status));
  assert.equal((await request(path,body,{'content-type':'application/json; charset=UTF-8'})).status,200);
 }
});
