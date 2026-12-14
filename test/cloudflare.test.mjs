import test from 'node:test';import assert from 'node:assert/strict';import app from '../worker/cloudflare.js';
const origin='https://safeprice.retailops.workers.dev';
const env={DB:{},GOOGLE_CLIENT_ID:'test-client',GOOGLE_CLIENT_SECRET:'test-secret'};
test('unconfigured account is anonymous',async()=>{const r=await app.fetch(new Request(origin+'/api/account'),{});assert.deepEqual(await r.json(),{signedIn:false,freeExport:false,checkoutEnabled:false,authEnabled:false,betaOne:false,admin:false,insightsAvailable:false});});
test('spoofed platform header never authenticates',async()=>{const r=await app.fetch(new Request(origin+'/api/account',{headers:{'oai-authenticated-user-id':'fake'}}),env);assert.equal((await r.json()).signedIn,false);});
test('unconfigured sign-in fails closed',async()=>assert.equal((await app.fetch(new Request(origin+'/auth/google'),{})).status,503));
test('OAuth initiation uses PKCE and secure state cookie',async()=>{const r=await app.fetch(new Request(origin+'/auth/google'),env);const target=new URL(r.headers.get('location'));assert.equal(target.hostname,'accounts.google.com');assert.equal(target.searchParams.get('code_challenge_method'),'S256');assert.equal(target.searchParams.get('scope'),'openid');assert.match(r.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Lax/);});
test('OAuth callback rejects missing state',async()=>{const r=await app.fetch(new Request(origin+'/auth/google/callback?code=x&state=x'),env);assert.equal(r.headers.get('location'),'/?auth=failed');});
test('unauthenticated export denied',async()=>assert.equal((await app.fetch(new Request(origin+'/api/export/claim',{method:'POST'}),env)).status,401));
test('payment remains disabled',async()=>assert.equal((await app.fetch(new Request(origin+'/api/checkout'),env)).status,503));

