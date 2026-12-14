import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import tst,{TST_ORIGIN} from '../worker/tst.js';
import production from '../worker/cloudflare.js';
import {verifyAccess} from '../worker/tst-access.js';
import {PUBLIC_ORIGIN} from '../worker/seo.js';
import {assertProductionBranch} from '../scripts/production-release.mjs';
import {createTstConfig} from '../scripts/deploy-tst.mjs';

const issuer='https://safeprice-fixture.cloudflareaccess.com',aud='a'.repeat(64),email='tester@example.test';
const config={TST_ACCESS_ISSUER:issuer,TST_ACCESS_AUD:aud,TST_ALLOWED_EMAILS:email};
const kp=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',kp.publicKey),kid:'fixture',alg:'RS256',use:'sig'};
const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
async function token(over={},head={}){
 const now=Math.floor(Date.now()/1000),bits=encode({alg:'RS256',kid:'fixture',...head})+'.'+encode({iss:issuer,aud:[aud],email,iat:now,exp:now+300,...over});
 return bits+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',kp.privateKey,new TextEncoder().encode(bits))).toString('base64url');
}
const request=(path,auth,init={})=>new Request(TST_ORIGIN+path,{...init,headers:{...(auth?{'cf-access-jwt-assertion':auth}:{}),...init.headers}});
const db=()=>{
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+file,'utf8'));
 return {sql,binding:{prepare(query){return{bind(...args){return{async run(){return{meta:{changes:Number(sql.prepare(query).run(...args).changes)}}},async first(){return sql.prepare(query).get(...args)||null},async all(){return{results:sql.prepare(query).all(...args)}}}}}},async batch(statements){sql.exec('BEGIN');try{const rs=[];for(const s of statements)rs.push(await s.run());sql.exec('COMMIT');return rs}catch(e){sql.exec('ROLLBACK');throw e}}}};
};

test('private test worker denies every route and alias before touching assets or either database',async()=>{
 const trap=new Proxy({},{get(){assert.fail('Unauthenticated request reached a resource')}});
 const env={...config,ASSETS:trap,TST_DB:trap,DB:trap};
 for(const path of ['/','/index.html','/app.js','/assets/v/app.js','/guides/shopify-price-update.html','/api/account','/api/insights/events','/admin','/admin.html','/auth/google','/robots.txt','/sitemap.xml','/google043bf5d045fbf82d.html']){
  const r=await tst.fetch(request(path,null,{headers:{'cf-access-authenticated-user-email':email}}),env);
  assert.equal(r.status,403,path);assert.match(r.headers.get('x-robots-tag'),/noindex/);assert.match(r.headers.get('cache-control'),/no-store/);
 }
 assert.equal((await tst.fetch(new Request('https://preview.example/'),env)).status,403);
 assert.equal((await tst.fetch(request('/',await token()),{})).status,403);
});

test('Access gate validates signed issuer, audience, email, time, algorithm and signature; never trust spoofed identity',async(t)=>{
 let calls=0;t.mock.method(globalThis,'fetch',async(url,opts)=>{calls++;assert.equal(url,issuer+'/cdn-cgi/access/certs');assert.equal(opts.redirect,'error');return Response.json({keys:[jwk]})});
 const good=await token();
 assert.equal(await verifyAccess(request('/',good),config),true);
 assert.equal(await verifyAccess(request('/',good),config),true);
 assert.equal(calls,1,'short-lived public-key cache');
 const now=Math.floor(Date.now()/1000);
 for(const bad of [await token({iss:'https://evil.test'}),await token({aud:['b'.repeat(64)]}),await token({email:'other@example.test'}),await token({exp:now-1}),await token({iat:now+600}),await token({nbf:now+600}),await token({}, {alg:'none'}),await token({}, {kid:'unknown'}),good.slice(0,good.lastIndexOf('.')+1)+'AA','broken']){
  assert.equal(await verifyAccess(request('/',bad),config),false);
 }
 assert.equal(await verifyAccess(request('/',good),{...config,TST_ALLOWED_EMAILS:''}),false);
 assert.equal(await verifyAccess(request('/',good),{...config,TST_ACCESS_ISSUER:'https://example.test'}),false);
});

test('authorized TST serves private HTML and isolated account, feedback, OAuth; no production DB or outbound email',async(t)=>{
 const {sql,binding}=db(), productionDB=new Proxy({},{get(){assert.fail('Production DB touched')}});
 const good=await token();
 // Previously verified key may be reused across tests; all other fetches are forbidden.
 t.mock.method(globalThis,'fetch',async url=>{assert.equal(url,issuer+'/cdn-cgi/access/certs');return Response.json({keys:[jwk]})});
 const env={...config,TST_DB:binding,DB:productionDB,BETA_ONE:'true',GOOGLE_CLIENT_ID:'production-client',GOOGLE_CLIENT_SECRET:'production-secret',RESEND_API_KEY:'never-send',FEEDBACK_EMAIL:'owner@example.test',FEEDBACK_FROM:'from@example.test',ANALYTICS_LIMIT:{limit:async()=>({success:true})},FEEDBACK_LIMIT:{limit:async()=>({success:true})},
  ASSETS:{fetch:async req=>new Response(readFileSync('dist/cloudflare/'+new URL(req.url).pathname.slice(1)),{headers:{'content-type':'text/html; charset=utf-8'}})}};
 const send=(path,body,extra={})=>tst.fetch(request(path,good,body===undefined?extra:{method:'POST',body:JSON.stringify(body),headers:{origin:TST_ORIGIN,'content-type':'application/json',...extra.headers}}),env);
 let r=await send('/');assert.equal(r.status,200);assert.equal(r.headers.get('x-safeprice-environment'),'tst');assert.match(r.headers.get('cache-control'),/no-store/);
 const html=await r.text();assert.match(html,/TST — Private testing only/);assert.match(html,/name="robots" content="noindex,nofollow,noarchive"/);assert.doesNotMatch(html,/rel="canonical"|application\/ld\+json|property="og:url"/);
 assert.equal((await send('/admin')).status,403);
 assert.equal((await send('/sitemap.xml')).status,404);assert.match(await (await send('/robots.txt')).text(),/Disallow: \//);
 const account=await (await send('/api/account')).json();assert.equal(account.authEnabled,false);assert.equal(account.betaOne,true);assert.equal(account.insightsAvailable,true);
 assert.equal((await send('/auth/google')).status,503);
 Object.assign(env,{TST_GOOGLE_CLIENT_ID:'tst-client',TST_GOOGLE_CLIENT_SECRET:'tst-secret'});
 const oauth=await send('/auth/google');const target=new URL(oauth.headers.get('location'));assert.equal(target.searchParams.get('client_id'),'tst-client');assert.equal(target.searchParams.get('redirect_uri'),TST_ORIGIN+'/auth/google/callback');
 const form={id:crypto.randomUUID(),category:'workflow',message:'Synthetic TST feedback only',replyEmail:'',session:null};
 r=await send('/api/insights/feedback',form);assert.equal(r.status,201);assert.deepEqual(await r.json(),{saved:true,delivery:'unconfigured'});assert.equal(sql.prepare('SELECT count(*) n FROM feedback').get().n,1);
 assert.equal((await send('/api/insights/feedback',{...form,id:crypto.randomUUID()},{headers:{origin:PUBLIC_ORIGIN}})).status,403);
 assert.equal((await tst.fetch(request('/api/account',good),{...env,TST_DB:undefined})).status,503);
 sql.close();
});

test('production rejects version/preview hostnames and cannot render TST notice',async()=>{
 const env={ASSETS:{fetch:async()=>{assert.fail('Preview hostname reached production asset')}}};
 for(const path of ['/','/api/account','/auth/google','/app.js'])assert.equal((await production.fetch(new Request('https://preview-safeprice.retailops.workers.dev'+path),env)).status,403);
 const r=await production.fetch(new Request(PUBLIC_ORIGIN+'/'),{ASSETS:{fetch:async()=>new Response(readFileSync('dist/cloudflare/index.html'),{headers:{'content-type':'text/html'}})}});
 assert.equal(r.status,200);assert.doesNotMatch(await r.text(),/TST — Private testing only/);
});

test('deployment guard rejects missing, nil, production or non-tst database/branch and separate configs disable version URLs',()=>{
 const prod=JSON.parse(readFileSync('wrangler.jsonc','utf8')),tstConfig=JSON.parse(readFileSync('environments/tst/wrangler.jsonc','utf8')),id='12345678-1234-1234-1234-123456789abc';
 assert.equal(prod.preview_urls,false);assert.equal(tstConfig.preview_urls,false);assert.equal(tstConfig.assets.run_worker_first,true);
 for(const bad of [undefined,'bad','00000000-0000-0000-0000-000000000000',prod.d1_databases[0].database_id])assert.throws(()=>createTstConfig(bad,'tst',tstConfig,prod));
 for(const branch of ['main','feature/example',''])assert.throws(()=>createTstConfig(id,branch,tstConfig,prod));
 assert.doesNotThrow(()=>assertProductionBranch('main'));
 for(const branch of ['tst','feature/example',''])assert.throws(()=>assertProductionBranch(branch));
 const out=createTstConfig(id,'tst',tstConfig,prod);assert.equal(out.d1_databases[0].database_id,id);assert.equal(out.d1_databases[0].binding,'TST_DB');assert.equal(out.name,'safeprice-tst');assert.equal(out.triggers,undefined);
 assert.throws(()=>createTstConfig(id,'tst',{...tstConfig,name:'safeprice'},prod));
 assert.notEqual(out.ratelimits[0].namespace_id,prod.ratelimits[0].namespace_id);
});
