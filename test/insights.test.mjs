import test from 'node:test';
import assert from 'node:assert/strict';
import {betaOne,isAdmin,validEvent,validFeedback} from '../worker/insights.js';
import {sourceFor,campaignFor,scanMetrics} from '../public/telemetry.js';
const id=()=>crypto.randomUUID();
const base=()=>({id:id(),visitor:id(),session:id(),source:'reddit',campaign:'reddit',device:'mobile',mode:'real',event:'upload_ok',details:{kind:'supplier',format:'xlsx',bytes:300,rows:20,columns:4}});
test('feature flag explicit true only; unknown values restore quota',()=>{for(const v of [true,'true'])assert.equal(betaOne({BETA_ONE:v}),true);for(const v of [false,'false','TRUE','1',undefined])assert.equal(betaOne({BETA_ONE:v}),false);});
test('admin uses exact verified Google subject; no default or spoof',()=>{assert(isAdmin('google:123',{ADMIN_GOOGLE_SUBS:'456, 123'}));assert(!isAdmin('google:123',{}));assert(!isAdmin('google:12',{ADMIN_GOOGLE_SUBS:'123'}));assert(!isAdmin('123',{ADMIN_GOOGLE_SUBS:'123'}));});
test('telemetry rejects fields that could leak catalog content',()=>{let b=base();assert(validEvent(b));for(const details of [{...b.details,sku:'secret'},{...b.details,filename:'secret.xlsx'},{...b.details,rows:-1},{...b.details,bytes:Infinity},{...b.details,format:'secret'}])assert(!validEvent({...b,details}));assert(!validEvent({...b,event:'arbitrary'}));assert(!validEvent({...b,source:'https://private.example/path'}));assert(!validEvent({...b,userEmail:'a@example.test'}));});
test('every known event accepts expected schema and rejects arbitrary detail',()=>{const modes={landing_view:{},operation_start:{},export_manifest:{},export_recovery:{},page_view:{},landing_upload_click:{},landing_demo_click:{},workspace_open:{},demo_start:{},pricing_view:{},tutorial_open:{},step_view:{stage:'review'},upload_ok:base().details,upload_error:{kind:'fresh',code:'parse'},mapping_changed:{field:'sku'},template_saved:{},template_used:{},template_error:{},ai_interest:{},challenge_start:{},challenge_reveal:{check:'snapshot'},challenge_complete:{},challenge_real_click:{},sample_template_click:{template:'cost'},sample_template_download:{template:'selling',kind:'supplier',format:'xlsx'},sample_exit:{},scan_complete:{target:'price',ready:1,review:1,blocked:1,same:0,matched:2,unmatched:1,duplicates:0,ms:3},scan_error:{code:'mapping'},freshness_ok:{},freshness_error:{code:'freshness'},selection_changed:{selected:2},confirmation_changed:{confirmed:true},export_update:{rows:1},export_rollback:{rows:1},export_error:{code:'download'},workflow_reset:{},feedback_open:{},feedback_sent:{},sign_in_clicked:{}};for(const [event,details] of Object.entries(modes)){assert(validEvent({...base(),event,details}),event);assert(!validEvent({...base(),event,details:{...details,secret:'x'}}),event);}});
test('feedback size, category, optional email and session validation',()=>{const b={id:id(),category:'bug',message:'Mapping was difficult',replyEmail:'',session:null};assert(validFeedback(b));assert(validFeedback({...b,replyEmail:'user@example.test',session:id()}));for(const patch of [{message:'short'},{message:'x'.repeat(2001)},{replyEmail:'bad\nTo:x@example.test'},{category:'wrong'},{session:'private-id'},{attachment:'file'}])assert(!validFeedback({...b,...patch}));});
test('attribution only allows coarse source and whitelisted campaigns',()=>{assert.equal(sourceFor('https://www.reddit.com/r/shopify?secret=1',new URLSearchParams()),'reddit');assert.equal(sourceFor('https://private.example/path',new URLSearchParams()),'other');assert.equal(sourceFor('',new URLSearchParams('utm_source=twitter')),'x');assert.equal(campaignFor(new URLSearchParams('utm_campaign=x_margin')),'x_margin');assert.equal(campaignFor(new URLSearchParams('utm_campaign=customer_secret')),'other');});
test('scan metrics omit raw product values',()=>{const result=scanMetrics({results:[{sku:'SECRET',newPrice:'123.45',row:0,status:'ready',reason:'Within threshold'},{sku:'SECRET2',status:'blocked',reason:'Duplicate SKU'},{sku:'SECRET3',status:'blocked',reason:'SKU not found in catalogue'}]},'cost',2.5);assert.deepEqual(result,{target:'cost',ready:1,review:0,blocked:2,same:0,matched:1,unmatched:1,duplicates:1,ms:3});assert(!JSON.stringify(result).includes('SECRET'));});

test('AI and guide referrals use fixed coarse sources and sample events reject arbitrary data',()=>{
 for(const [query,source] of [['utm_source=chatgpt.com','chatgpt'],['utm_source=chatgpt','chatgpt'],['utm_source=perplexity','perplexity'],['utm_source=guide','guide']]){
  assert.equal(sourceFor('',new URLSearchParams(query)),source);
  assert(validEvent({...base(),source}));
 }
 assert.equal(sourceFor('https://chatgpt.com/c/sensitive',new URLSearchParams()),'chatgpt');
 assert.equal(sourceFor('https://www.perplexity.ai/search/private',new URLSearchParams()),'perplexity');
 assert(!validEvent({...base(),event:'sample_template_click',details:{template:'private supplier'}}));
 assert(!validEvent({...base(),event:'challenge_reveal',details:{check:'private SKU'}}));
});

test('navigation telemetry records an ordered, timestamped journey without arbitrary labels',()=>{
 const details={from:'workspace',to:'step_2',control:'step',sequence:2,elapsedMs:1450,clientAt:Date.now()};
 assert(validEvent({...base(),event:'nav_click',details}));
 assert(!validEvent({...base(),event:'nav_click',details:{...details,sku:'private'}}));
 assert(!validEvent({...base(),event:'nav_click',details:{...details,to:'private page'}}));
 assert(!validEvent({...base(),event:'nav_click',details:{...details,sequence:-1}}));
});

test('metrics respect denial, reload and withdrawal across workflow steps',async t=>{
 const storage=()=>{
  const data=new Map();
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 };
 const sent=[];
 const mocks={window:{crypto,localStorage:storage(),sessionStorage:storage()},location:{search:''},document:{referrer:''},matchMedia:()=>({matches:false}),fetch:async(url,opts)=>sent.push([url,JSON.parse(opts.body).event])};
 for(const [key,value] of Object.entries(mocks)){
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,key);
  t.after(()=>{if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];});
  Object.defineProperty(globalThis,key,{value,configurable:true});
 }
 const metrics=await import('../public/telemetry.js?consent');
 metrics.initAnalytics(true);
 metrics.setAnalyticsConsent(false);
 metrics.track('step_view',{stage:'upload'});
 assert.deepEqual(sent,[]);
 metrics.setAnalyticsConsent(true);
 const reload=await import('../public/telemetry.js?reload');
 assert.equal(reload.initAnalytics(true),true);
 reload.track('step_view',{stage:'map'});
 assert.deepEqual(sent.map(x=>x[1]),['page_view','page_view','step_view']);
 assert.ok(sent.every(x=>x[0]==='/api/insights/events'));
 reload.setAnalyticsConsent(false);
 assert.equal(window.sessionStorage.getItem('sp.analytics.session.v1'),null);
 reload.track('step_view',{stage:'review'});
 assert.equal(reload.initAnalytics(true),false);
 assert.equal(sent.length,3);
});

test('calculator handoff allows only the fixed campaign, never entered amounts',()=>{
 const query=new URLSearchParams('utm_source=guide&utm_campaign=cost_calculator');
 const event={...base(),source:sourceFor('',query),campaign:campaignFor(query)};
 assert.equal(event.source,'guide');
 assert.equal(event.campaign,'cost_calculator');
 assert.ok(validEvent(event));
 query.set('utm_campaign','cost_calculator_123.45');
 assert.equal(campaignFor(query),'other');
 assert.ok(!validEvent({...event,campaign:query.get('utm_campaign')}));
});
