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

test('agent references, sitemap, schema and merchant links agree on every guide',async()=>{
 const {seoHead,sitemapXml,GUIDE_PATHS}=await import('../worker/seo.js');
 const spec=JSON.parse(await readFile('public/openapi.json','utf8'));
 const llms=await readFile('public/llms.txt','utf8');
 const landing=await readFile('src/app/components/landing/landing.component.html','utf8');
 const graph=JSON.parse(seoHead().match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
 const urls=GUIDE_PATHS.map(path=>origin+path).sort();
 assert.deepEqual(graph.find(n=>n['@type']==='WebSite').hasPart.map(n=>n.url).sort(),urls);
 assert.deepEqual(spec['x-merchant-guides'].map(g=>g.url).sort(),urls);
 for(const path of Object.keys(spec.paths))assert.ok(llms.includes(origin+path));
 for(const path of GUIDE_PATHS){
  const html=await readFile('public'+path,'utf8');
  assert.ok(landing.includes('href="'+path+'"'));
  assert.ok(llms.includes(origin+path));
  assert.ok(sitemapXml().includes('<loc>'+origin+path+'</loc>'));
  assert.ok(html.includes('rel="canonical" href="'+origin+path+'"'));
  assert.equal(html.match(/<h1>/g)?.length,1);
  assert.match(html,/class="guide-answer"/);
  for(const other of GUIDE_PATHS.filter(p=>p!==path))assert.ok(html.includes('href="'+other+'"'));
 }
});

test('guide metadata mirrors visible sections and links to the five tutorial steps',async()=>{
 const {describeGuide}=await import('../scripts/guide-metadata.mjs');
 const {GUIDE_PATHS,seoHead}=await import('../worker/seo.js');
 const pages=[];
 for(const path of GUIDE_PATHS){
  const source=await readFile('public'+path,'utf8');
  const {page,html}=describeGuide(path,source);
  pages.push(page);
  const data=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const [article,crumbs]=data['@graph'];
  assert.equal(article.headline,page.name);
  assert.deepEqual(article.articleSection,page.hasPart.map(part=>part.name));
  assert.equal(crumbs.itemListElement.at(-1).item,page.url);
  assert.ok(html.includes('name="twitter:description"'));
  for(const section of page.hasPart)if(section.url)assert.ok(source.includes('id="'+section.url.split('#')[1]+'"'));
 }
 const schema=JSON.parse(seoHead(pages).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 const directory=schema['@graph'].find(node=>node['@type']==='WebSite').hasPart;
 assert.ok(directory.every(item=>item.description&&item.name&&item.hasPart.length));
 const tutorial=directory.find(item=>item.url.endsWith('/shopify-csv-tutorial.html'));
 assert.deepEqual(tutorial.hasPart.filter(item=>item.url).map(item=>item.url.split('#')[1]),['prepare','map','review','fresh','recover']);
});
