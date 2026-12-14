import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import app from '../worker/cloudflare.js';
import {PUBLIC_ORIGIN,GUIDE_PATHS} from '../worker/seo.js';
const home=PUBLIC_ORIGIN+'/';
const read=file=>readFileSync('dist/cloudflare/'+file,'utf8');

test('public homepage has static meaningful content and a single canonical without campaign tracking',()=>{
 const html=read('index.html');
 assert.match(html,/<title>Shopify CSV Price &amp; Cost Checker \| SafePrice<\/title>/);
 assert.match(html,/<meta name="description" content="Preview Shopify CSV and Excel supplier price or cost updates\./);
 assert.equal(Array.from(html.matchAll(/rel="canonical" href="([^"]+)"/g),m=>m[1]).join(),home);
 assert.match(html,/<meta name="robots" content="index,follow">/);
 assert.match(html,/Catch risky price changes/);
 assert.match(html,/<meta property="og:url" content="https:\/\/safeprice\.retailops\.workers\.dev\/">/);
 const schema=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(schema['@type'],'WebApplication');assert.equal(schema.url,home);
 for(const key of ['aggregateRating','review','offers'])assert.equal(schema[key],undefined);
});

test('robots allows the public landing page and its rendering assets; sitemap lists canonical public pages only',()=>{
 const robots=read('robots.txt'),sitemap=read('sitemap.xml');
 assert.match(robots,/^User-agent: \*\nAllow: \//);
 assert.equal(robots.includes('Disallow: /\n'),false);
 assert.match(robots,/Disallow: \/api\//);assert.match(robots,/Disallow: \/auth\//);
 assert.ok(robots.includes('Sitemap: '+home+'sitemap.xml'));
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
 const file='google043bf5d045fbf82d.html';
 const expected='google-site-verification: '+file;
 assert.equal(read(file),expected);
 const env={ASSETS:{fetch:async req=>{
  const path=new URL(req.url).pathname.slice(1);
  return path===file?new Response(req.method==='HEAD'?null:read(path),{headers:{'content-type':'text/html; charset=utf-8'}}):new Response('Not found',{status:404});
 }}};
 for(const suffix of ['', '?utm_source=chatgpt.com']){
  const response=await app.fetch(new Request(home+file+suffix),env);
  assert.equal(response.status,200);
  assert.equal(await response.text(),expected);
  assert.match(response.headers.get('x-robots-tag'),/noindex/);
  assert.equal(response.headers.get('cache-control'),'no-store');
 }
});

test('GEO guide pages are static, individually canonical, linked and actionable without scripts',()=>{
 const html=read('index.html');
 for(const path of GUIDE_PATHS){
  const guide=read(path.slice(1));
  assert.ok(html.includes('href="'+path+'"'));
  assert.ok(guide.includes('rel="canonical" href="'+PUBLIC_ORIGIN+path+'"'));
  assert.match(guide,/<h1>[^<]+<\/h1>/);
  assert.match(guide,/<meta name="robots" content="index,follow">/);
  assert.match(guide,/help\.shopify\.com/);
  assert.match(guide,/href="\/\?utm_source=guide#templates"/);
  assert.doesNotMatch(guide,/<script\b/);
  for(const other of GUIDE_PATHS.filter(p=>p!==path))assert.ok(guide.includes('href="'+other+'"'));
 }
});

test('built pages load one content-addressed asset graph with every local module present',()=>{
 const html=read('index.html'),version=html.match(/src="\/assets\/([a-f0-9]{20})\/app.js"/)?.[1];
 assert.ok(version,'versioned app entry point');
 const root='assets/'+version+'/';
 for(const file of ['index.html','admin.html',...GUIDE_PATHS.map(p=>p.slice(1))]){
  const refs=Array.from(read(file).matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g),m=>m[1]);
  assert.ok(refs.length);
  for(const ref of refs){assert.ok(ref.startsWith('/'+root),ref);assert.ok(read(ref.slice(1)));}
 }
 const seen=new Set();
 function check(file){
  if(seen.has(file))return;seen.add(file);
  const content=read(root+file);
  assert.equal(content,read(file));
  for(const dep of content.matchAll(/from ['"]\.\/([^'"]+\.js)['"]/g))check(dep[1]);
 }
 check('app.js');check('admin.js');
 for(const file of ['workflow.js','samples.js','challenge.js','engine.js','ui.js'])assert.ok(seen.has(file));
});
