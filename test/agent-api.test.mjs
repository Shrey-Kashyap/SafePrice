import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import worker from '../worker/cloudflare.js';

const origin='https://safeprice.retailops.workers.dev';
const env={DB:{},GOOGLE_CLIENT_ID:'test-client',GOOGLE_CLIENT_SECRET:'test-secret'};

test('agent capability endpoint is public, read-only and explicit about privacy boundaries',async()=>{
 const response=await worker.fetch(new Request(origin+'/api/agent/capabilities'),env);
 assert.equal(response.status,200);
 const body=await response.json();
 assert.equal(body.version,1);
 assert.ok(body.protocols.includes('openapi-3.1'));
 assert.equal(body.constraints.spreadsheetUploads,false);
 assert.equal(body.constraints.rawSpreadsheetValues,false);
 assert.equal(body.constraints.skuOrPricePayloads,false);
 assert.equal(body.constraints.writeActions,false);
 assert.equal(body.constraints.merchantApprovalRequired,true);
 assert.ok(body.tools.every(tool=>tool.method==='GET'&&tool.sideEffects===false));
});

test('agent capability endpoint rejects writes and request bodies',async()=>{
 for(const method of ['POST','PUT','PATCH','DELETE']){
  const response=await worker.fetch(new Request(origin+'/api/agent/capabilities',{method,headers:{'content-type':'text/csv'},body:method==='DELETE'?undefined:'SKU,Price\\nSECRET,999'}),env);
  assert.equal(response.status,405,method);
 }
});

test('OpenAPI only describes read-only GET operations and valid policy discovery',async()=>{
 const spec=JSON.parse(await readFile('public/openapi.json','utf8'));
 assert.match(spec.openapi,/^3\.1\./);
 assert.ok(spec.paths['/api/policy']?.get);
 assert.ok(spec.paths['/api/agent/capabilities']?.get);
 for(const [path,operations] of Object.entries(spec.paths)){
  assert.ok(path.startsWith('/api/'));
  assert.deepEqual(Object.keys(operations),['get'],path+' must not advertise writes');
  assert.ok(operations.get.operationId);
  assert.ok(operations.get.responses?.['200']);
 }
 const policy=await worker.fetch(new Request(origin+'/api/policy'),env);
 assert.equal(policy.status,200);
 assert.equal((await policy.json()).privacy.rawSpreadsheetUploads,false);
});

test('LLM discovery index describes actual product boundaries and public docs',async()=>{
 const llms=await readFile('public/llms.txt','utf8');
 assert.match(llms,/browser/i);
 assert.match(llms,/raw spreadsheet uploads/i);
 assert.match(llms,/guides\/shopify-price-update\.html/);
 assert.match(llms,/openapi\.json/);
 assert.match(llms,/No public tool accepts/);
});
