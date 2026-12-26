import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/chatgpt.mjs';
import {publicPolicy} from '../worker/policy.js';
import {readFileSync} from 'node:fs';

const request = (method,params,headers={},id=1) => worker.fetch(new Request('https://example.org/mcp',{
  method:'POST',headers:{'content-type':'application/json',...headers},
  body:JSON.stringify({jsonrpc:'2.0',id:id === false ? undefined : id,method,params})
}));
const rpc = async (...args) => (await request(...args)).json();
const summary = {catalogueRows:100,supplierRows:20,duplicateSkus:0,conflictingCosts:0,
  priceWarnings:0,unmatchedRows:0,freshCatalogue:true};
const review = async args => (await rpc('tools/call',{name:'review_safeprice_summary',arguments:args})).result;

test('stateless MCP initialization and discovery',async()=>{
  const init = await rpc('initialize',{protocolVersion:'2025-06-18'});
  assert.equal(init.result.protocolVersion,'2025-06-18');
  assert.equal((await request('notifications/initialized',{}, {},false)).status,202);
  const {tools} = (await rpc('tools/list')).result;
  assert.equal(tools.length,2);
  assert.ok(tools.every(t=>t.annotations.readOnlyHint && !t.inputSchema.additionalProperties));
  assert.deepEqual((await rpc('tools/call',{name:'get_safeprice_policy'})).result.structuredContent,publicPolicy());
  assert.equal((await rpc('tools/call',{name:'export'})).error.code,-32602);
});
test('no export approval even for zero warnings',async()=>{
  assert.equal((await review(summary)).structuredContent.status,'local_checks_required');
});
test('triages all risk types using current policy',async()=>{
  const data = (await review({...summary,freshCatalogue:false,catalogueRows:0,
    supplierRows:publicPolicy().limits.supplierRows+1,duplicateSkus:1,conflictingCosts:2,
    priceWarnings:1,unmatchedRows:1})).structuredContent;
  assert.equal(data.status,'review_needed');
  assert.equal(data.actions.length,7);
});
test('rejects missing, malformed or raw fields without echoing',async()=>{
  for (const extra of [{sku:'PRIVATE'},{price:1},{rows:[]},{supplierRows:undefined},
    {duplicateSkus:-1},{priceWarnings:1.5},{freshCatalogue:'yes'}]) {
    const result = await review({...summary,...extra});
    assert.equal(result.isError,true);
    assert.doesNotMatch(JSON.stringify(result),/PRIVATE/);
  }
});
test('limits transport and rejects incompatible requests',async()=>{
  assert.equal((await request('ping',{}, {origin:'https://example.org'})).status,403);
  assert.equal((await request('ping',{}, {'content-type':'text/csv'})).status,415);
  assert.equal((await request('ping',{data:'x'.repeat(16384)})).status,413);
  assert.equal((await request('ping',{}, {'mcp-protocol-version':'bad'})).status,400);
  assert.equal((await worker.fetch(new Request('https://example.org/mcp'))).status,405);
});
test('plugin references a dedicated service',()=>{
  const read = path => JSON.parse(readFileSync(new URL('../plugin/'+path,import.meta.url)));
  const manifest = read('.codex-plugin/plugin.json');
  const server = read(manifest.mcpServers).mcpServers.safeprice;
  assert.equal(server.url,'https://safeprice-chatgpt.retailops.workers.dev/mcp');
  assert.equal(server.extensions['com.openai'].auth.type,'none');
});
