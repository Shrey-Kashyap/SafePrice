import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import app from '../worker/cloudflare.js';
import {PUBLIC_ORIGIN,GUIDE_PATHS} from '../worker/seo.js';
const home=PUBLIC_ORIGIN+'/';
const read=file=>readFileSync('dist/cloudflare/'+file,'utf8');

test('public homepage has static meaningful content and a single canonical without campaign tracking',()=>{
 const html=read('index.html');
 assert.match(html,/<title>SafePrice \| Shopify CSV Price &amp; Cost Checker<\/title>/);
 assert.match(html,/<meta name="description" content="Compare a Shopify product CSV with a supplier Excel or CSV file\./);
 assert.equal(Array.from(html.matchAll(/rel="canonical" href="([^"]+)"/g),m=>m[1]).join(),home);
 assert.match(html,/<meta name="robots" content="index,follow">/);
 assert.match(html,/Catch risky price changes/);
 assert.match(html,/<app-root>[\s\S]*<\/app-root>/);
 assert.match(html,/type="module" src="\/assets\/[a-f0-9]{20}\/main-[^"]+\.js"/);
 assert.match(html,/<meta property="og:url" content="https:\/\/safeprice\.retailops\.workers\.dev\/">/);
 const schema=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 const software=schema['@graph'].find(x=>x['@type']==='SoftwareApplication');assert.equal(software.url,home);assert.ok(schema['@graph'].some(x=>x['@type']==='Organization'&&x.sameAs.includes('https://www.linkedin.com/company/safeprice-retailops')));
 for(const key of ['aggregateRating','review','offers'])assert.equal(software[key],undefined);
});

test('robots allows the public landing page and its rendering assets; sitemap lists canonical public pages only',()=>{
 const robots=read('robots.txt'),sitemap=read('sitemap.xml');
 const wildcardGroup=robots.slice(0,robots.indexOf('# Allow search discovery'));assert.ok(wildcardGroup.includes('Allow: /'));assert.equal(wildcardGroup.includes('Disallow: /'+String.fromCharCode(10)),false);
 assert.match(robots,/^User-agent: \*\nAllow: \//);
 assert.match(robots,/Disallow: \/api\//);assert.match(robots,/Disallow: \/auth\//);assert.match(robots,/User-agent: OAI-SearchBot[\s\S]*Allow: \/[\s\S]*User-agent: GPTBot\nDisallow: \/\n/);
 assert.ok(robots.includes('Sitemap: '+home+'sitemap.xml'));assert.ok(read('llms.txt').includes(home+'guides/shopify-price-update.html'));assert.ok(JSON.parse(read('openapi.json')).openapi.startsWith('3.1.'));
 assert.deepEqual(Array.from(sitemap.matchAll(/<loc>(.*?)<\/loc>/g),m=>m[1]),[home,...GUIDE_PATHS.map(p=>PUBLIC_ORIGIN+p)]);
 assert.match(read('admin.html'),/<meta name="robots" content="noindex,nofollow">/);
});

test('public crawler receives homepage and discovery files without auth; admin remains forbidden and non-indexable',async()=>{
 const env={ASSETS:{fetch:async req=>{
  const file=new URL(req.url).pathname.slice(1);
  return new Response(req.method==='HEAD'?null:read(file),{headers:{'content-type':file.endsWith('.xml')?'application/xml':file.endsWith('.txt')?'text/plain':'text/html'}});
 }}};
 for(const path of ['','?utm_source=x&utm_campaign=x_safety','robots.txt','sitemap.xml',...GUIDE_PATHS.map(p=>p.slice(1))]){
  const r=await app.fetch(new Request(home+path),env);
  assert.equal(r.status,200,path);assert.equal(r.headers.has('x-robots-tag'),false,path);
 }
 const head=await app.fetch(new Request(home+'sitemap.xml',{method:'HEAD'}),env);assert.equal(head.status,200);assert.equal(await head.text(),'');
 for(const path of ['admin','admin/','admin.html']){
  const r=await app.fetch(new Request(home+path),env);
  assert.equal(r.status,403);assert.match(r.headers.get('x-robots-tag'),/noindex/);
 }
});

test('Search Console file verification requires an exact owner-configured filename and is non-cacheable',async()=>{
 const file='google12cfc68677988bb4.html',env={GOOGLE_SITE_VERIFICATION_FILE:file,ASSETS:{fetch:async()=>new Response('Not found',{status:404})}};
 const url=home+file;
 const get=await app.fetch(new Request(url),env);
 assert.equal(get.status,200);assert.equal(await get.text(),'google-site-verification: '+file);
 assert.match(get.headers.get('cache-control'),/no-store/);assert.match(get.headers.get('x-robots-tag'),/noindex/);
 const head=await app.fetch(new Request(url,{method:'HEAD'}),env);assert.equal(head.status,200);assert.equal(await head.text(),'');
 assert.equal((await app.fetch(new Request(url,{method:'POST'}),env)).status,405);
 assert.equal((await app.fetch(new Request(url),{...env,GOOGLE_SITE_VERIFICATION_FILE:undefined})).status,404);
 assert.equal((await app.fetch(new Request(url),{...env,GOOGLE_SITE_VERIFICATION_FILE:'../'+file})).status,404);
 assert.equal((await app.fetch(new Request(home+'google1234567890abcdef.html'),env)).status,404);
 assert.equal((await app.fetch(new Request('https://preview.example/'+file),env)).status,404);
});

test('owner-provided verification file is built and served even when runtime variable is absent',async()=>{
 const file='google043bf5d045fbf82d.html',expected='google-site-verification: '+file;
 assert.equal(read(file),expected);
 const env={ASSETS:{fetch:async req=>{const path=new URL(req.url).pathname.slice(1);return path===file?new Response(req.method==='HEAD'?null:read(path),{headers:{'content-type':'text/html; charset=utf-8'}}):new Response('Not found',{status:404});}}};
 for(const suffix of ['', '?utm_source=chatgpt.com']){const response=await app.fetch(new Request(home+file+suffix),env);assert.equal(response.status,200);assert.equal(await response.text(),expected);assert.match(response.headers.get('x-robots-tag'),/noindex/);assert.equal(response.headers.get('cache-control'),'no-store');}
});

test('GEO guide pages are static, individually canonical, linked and actionable without JavaScript',()=>{
 const html=read('index.html');
 for(const path of GUIDE_PATHS){
  const guide=read(path.slice(1));
  assert.ok(html.includes('href="'+path+'"'));
  assert.ok(guide.includes('rel="canonical" href="'+PUBLIC_ORIGIN+path+'"'));
  assert.match(guide,/<h1>[^<]+<\/h1>/);
  assert.match(guide,/<meta name="robots" content="index,follow">/);
  assert.match(guide,/help\.shopify\.com/);
  assert.match(guide,/href="\/?\?utm_source=guide#templates"/);
  const metadata=Array.from(guide.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g));
  assert.equal(metadata.length,1);
  const [article,crumbs]=JSON.parse(metadata[0][1])['@graph'];
  assert.equal(article.url,PUBLIC_ORIGIN+path);
  assert.equal(crumbs.itemListElement.at(-1).item,article.url);
  const scripts=guide.replace(metadata[0][0],'').match(/<script\b[^>]*>/g)||[];
  if(path.endsWith('/shopify-cost-per-item.html')){
   assert.equal(scripts.length,1);
   assert.match(scripts[0],/^<script type="module" src="\/assets\/[a-f0-9]{20}\/legacy\/cost-calculator\.js">$/);
   assert.match(guide,/<noscript>Divide pack cost/);
  }else assert.equal(scripts.length,0);
  for(const other of GUIDE_PATHS.filter(p=>p!==path))assert.ok(guide.includes('href="'+other+'"'));
 }
});

test('built pages load the content-addressed Angular bundle and preserve the browser-only legacy modules',()=>{
 const html=read('index.html'),version=html.match(/src="\/assets\/([a-f0-9]{20})\/main-[^"]+\.js"/)?.[1];
 assert.ok(version,'versioned Angular entry point');
 const root='assets/'+version+'/';
 for(const file of ['index.html','admin.html',...GUIDE_PATHS.map(p=>p.slice(1))]){
  const refs=Array.from(read(file).matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g),m=>m[1]);
  assert.ok(refs.length,file+' has local rendering assets');
  for(const ref of refs){assert.ok(ref.startsWith('/'+root),ref);assert.ok(read(ref.slice(1)));}
 }
 const seen=new Set();
 function check(file){
  if(seen.has(file))return;seen.add(file);
  const content=read(root+file);
  assert.equal(content,read(file));
  for(const dep of content.matchAll(/from ['"]\.\/([^'"]+\.js)['"]/g)){
   const parent=file.includes('/')?file.slice(0,file.lastIndexOf('/')+1):'';
   check(parent+dep[1]);
  }
 }
 check('legacy/app.js');check('legacy/admin.js');
 for(const file of ['legacy/workflow.js','legacy/samples.js','legacy/challenge.js','legacy/engine.js','legacy/ui.js'])assert.ok(seen.has(file),file);
});

test('Bing verification is configured only on the canonical host',async()=>{
 const code='AB12'.repeat(8);
 const get=(origin=home,token=code,method='GET')=>app.fetch(new Request(origin+'BingSiteAuth.xml',{method}),{BING_SITE_AUTH:token,ASSETS:{fetch:async()=>new Response(null,{status:404})}});
 const res=await get();
 assert.equal(await res.text(),'<?xml version="1.0"?><users><user>'+code+'</user></users>');
 assert.match(res.headers.get('x-robots-tag'),/noindex/);
 assert.equal(await (await get(home,code,'HEAD')).text(),'');
 assert.equal((await get(home,code,'POST')).status,405);
 assert.equal((await get(home,'invalid')).status,404);
 assert.equal((await get('https://preview.example/')).status,404);
});

test('only canonical production pages are indexable among HTML aliases and previews',async()=>{
 const env={ASSETS:{fetch:async()=>new Response('page')}};
 for(const url of [home,home+'index.html','https://preview.example/']){
  const res=await app.fetch(new Request(url),env);
  assert.equal(res.status,200);
  assert.equal(res.headers.has('x-robots-tag'),url!==home);
 }
});

test('public pages have distinct metadata and consistent beta pricing',()=>{
 const titles=new Set(),descriptions=new Set();
 for(const file of ['index.html',...GUIDE_PATHS.map(p=>p.slice(1))]){
  const html=read(file);
  titles.add(html.match(/<title>([^<]+)<\/title>/)[1]);
  descriptions.add(html.match(/name="description" content="([^"]+)"/)[1]);
  assert.match(html,/property="og:image:alt" content="SafePrice logo"/);
  assert.doesNotMatch(html,/Buy an export|\$9 planned/);
 }
 assert.equal(titles.size,GUIDE_PATHS.length+1);
 assert.equal(descriptions.size,titles.size);
});

test('unit cost calculator handles fractional costs, losses and invalid amounts',async()=>{
 const {calculatePackCost:calc}=await import('../public/cost-calculator.js');
 assert.deepEqual(calc('144.00','12','20'),{unit:12,profit:8,margin:40});
 assert.equal(calc('0','1','10').margin,100);
 assert.equal(calc('24','2','10').margin,-20);
 assert.ok(Math.abs(calc('10','3','5').margin-100/3)<1e-10);
 for(const args of [['','1','10'],['10','0','5'],['1','1.5','2'],['-1','2','10'],['1','1','0'],['1e3','1','1'],['1.234','1','2']])assert.equal(calc(...args),null);
});

test('search and sharing tags agree and structured sections resolve to visible headings',()=>{
 for(const path of ['/',...GUIDE_PATHS]){
  const html=read(path==='/'?'index.html':path.slice(1));
  const one=pattern=>{
   const matches=[...html.matchAll(pattern)];
   assert.equal(matches.length,1,path+' '+pattern);
   return matches[0][1];
  };
  const title=one(/<title>([^<]+)<\/title>/g);
  const description=one(/<meta name="description" content="([^"]+)"/g);
  for(const [key,value] of Object.entries({title,description})){
   for(const prefix of ['property="og:','name="twitter:']){
    assert.equal(one(new RegExp('<meta '+prefix+key+'" content="([^"]+)"','g')),value,path);
   }
  }
  const url=PUBLIC_ORIGIN+path;
  assert.equal(one(/<meta property="og:url" content="([^"]+)"/g),url);
  const graph=JSON.parse(one(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))['@graph'];
  const page=graph.find(node=>node['@id']===url+'#page');
  const entity=graph.find(node=>node['@id']===page.mainEntity['@id']);
  assert.equal(entity.url,url);
  assert.equal(entity.description,description.replaceAll('&amp;','&'));
  if(path==='/')continue;
  assert.equal(entity.mainEntityOfPage['@id'],page['@id']);
  assert.ok(entity.hasPart.length>0);
  for(const section of entity.hasPart){
   assert.ok(section.url.startsWith(url+'#'));
   const id=section.url.split('#')[1];
   assert.equal(html.split('id="'+id+'"').length,2,id);
   assert.ok(html.includes('<h2 id="'+id+'">'));
  }
 }
});

test('built tabs and share cards use packaged SafePrice icons',()=>{
 for(const path of ['index.html','admin.html',...GUIDE_PATHS.map(p=>p.slice(1))]){
  const html=read(path);
  assert.equal(html.match(/<link rel="icon"[^>]*>/g)?.length,1,path);
  assert.ok(html.includes('rel="icon" type="image/png" sizes="96x96" href="/favicon.png"'),path);
  assert.ok(html.includes('rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png"'),path);
  if(path==='admin.html')continue;
  for(const tag of ['property="og:image"','name="twitter:image"']){
   assert.ok(html.includes(tag+' content="'+home+'safeprice-logo.png"'),path);
  }
 }
 for(const [file,size] of [['favicon.png',96],['apple-touch-icon.png',180],['safeprice-logo.png',512]]){
  const bytes=readFileSync('dist/cloudflare/'+file);
  assert.equal(bytes.readUInt32BE(0),0x89504e47);
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[size,size]);
 }
 assert.equal(readFileSync('dist/cloudflare/favicon.ico').readUInt32LE(0),65536);
});

test('guide attribution, answers, breadcrumbs and citations agree with visible content',()=>{
 const graph=html=>JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
 const app=graph(read('index.html')).find(node=>node['@type']==='SoftwareApplication');
 assert.deepEqual(app.subjectOf.map(ref=>ref['@id']),GUIDE_PATHS.map(path=>PUBLIC_ORIGIN+path+'#article'));
 const answers=[...read('llms.txt').matchAll(/^- \[([^\]]+\?)\]\((https:[^)]+\.html#[^)]+)\)$/gm)];
 for(const path of GUIDE_PATHS){
  const html=read(path.slice(1));
  const [article,crumbs]=graph(html);
  assert.ok(html.includes('By SafePrice'));
  assert.equal(article.author['@id'],article.publisher['@id']);
  assert.equal(article.abstract,html.match(/<p class="guide-answer">([^]*?)<\/p>/)[1].replace(/<[^>]+>/g,'').replaceAll('&amp;','&'));
  assert.ok(article.citation.length);
  for(const source of article.citation){
   assert.equal(new URL(source).hostname,'help.shopify.com');
   assert.ok(html.includes('href="'+source+'"'));
  }
  const trail=html.match(/<nav aria-label="Breadcrumb">([^]*?)<\/nav>/)[1];
  const items=crumbs.itemListElement;
  assert.deepEqual(items.map(i=>i.name),trail.replace(/<[^>]+>/g,'').split(' / '));
  assert.deepEqual(items.map(i=>i.item),[home,...(path.endsWith('shopify-csv-tutorial.html')?[]:[home+'guides/shopify-csv-tutorial.html']),PUBLIC_ORIGIN+path]);
  assert.equal(article.about.name,items.at(-1).name);
  assert.ok(html.includes('property="article:section" content="'+article.about.name+'"'));
  const matches=answers.filter(([,q,href])=>href.startsWith(PUBLIC_ORIGIN+path+'#'));
  assert.ok(matches.length,path);
  for(const [,question,href] of matches){
   const anchor='id="'+new URL(href).hash.slice(1)+'"';
   assert.equal(html.split(anchor).length,2,href);
   assert.ok(html.includes(anchor+'>'+question+'<'),href);
  }
 }
});

test('public keyword labels are page-specific and agree with structured data',()=>{
 const seen=new Set();
 for(const path of ['/',...GUIDE_PATHS]){
  const html=read(path==='/'?'index.html':path.slice(1));
  const tags=[...html.matchAll(/<meta name="keywords" content="([^"]+)">/g)];
  assert.equal(tags.length,1,path);
  const graph=JSON.parse(html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)[1])['@graph'];
  const node=graph.find(item=>item['@id']===PUBLIC_ORIGIN+path+(path==='/'?'#page':'#article'));
  assert.equal(node.keywords.join(', '),tags[0][1].replaceAll('&amp;','&'));
  assert.equal(new Set(node.keywords).size,node.keywords.length);
  assert.ok(!seen.has(tags[0][1]),path);
  seen.add(tags[0][1]);
 }
});

test('OpenAPI and the discovery index point to the same visible guide sections',()=>{
 const spec=JSON.parse(read('openapi.json'));
 const index=read('llms.txt');
 for(const guide of spec['x-merchant-guides']){
  const path=new URL(guide.url).pathname;
  const html=read(path.slice(1));
  const expected=Array.from(html.matchAll(/<h[23] id="([^"]+)">([^<]+)<\/h[23]>/g),([,id,title])=>({
   title:title.replaceAll('&amp;','&'),url:guide.url+'#'+id
  }));
  assert.deepEqual(guide.sections,expected,path);
  for(const section of expected)assert.ok(index.includes('['+section.title+']('+section.url+')'),section.url);
 }
});

test('merchant answers identify the checker and explain the decision before import',()=>{
 for(const [slug,detail] of [
  ['shopify-price-update',/90% drop/],
  ['shopify-cost-per-item',/rollback file separately/],
  ['supplier-sku-matching',/leading zeros/]
 ]){
  const html=read('guides/'+slug+'.html');
  const answer=html.match(/<p class="guide-answer">([\s\S]*?)<\/p>/)[1];
  assert.match(answer,/SafePrice/);
  assert.match(answer,detail);
  assert.match(answer,/import.*in Shopify/);
 }
});
