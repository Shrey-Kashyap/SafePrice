import {cp,mkdir,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {describeGuide} from './guide-metadata.mjs';
import {GUIDE_PATHS,seoHead,robotsTxt,sitemapXml} from '../worker/seo.js';

const out='dist/cloudflare';
await rm(out,{recursive:true,force:true});
const angular=spawnSync('npx',['ng','build','--configuration','production'],{stdio:'inherit'});
if(angular.status!==0)throw new Error('Angular production build failed');
await mkdir(out,{recursive:true});
await cp('dist/angular/browser',out,{recursive:true});

const componentFiles=[];
async function walk(dir){
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const path=dir+'/'+entry.name;
  if(entry.isDirectory())await walk(path);
  else if(entry.name.endsWith('.component.ts'))componentFiles.push(path);
 }
}
await walk('src/app/components');
const components=new Map();
for(const file of componentFiles){
 const source=await readFile(file,'utf8');
 const selector=source.match(/selector:\s*'([^']+)'/)?.[1];
 const template=source.match(/templateUrl:\s*'([^']+)'/)?.[1];
 if(!selector||!template)throw new Error('Invalid standalone component metadata: '+file);
 components.set(selector,await readFile(file.slice(0,file.lastIndexOf('/')+1)+template,'utf8'));
}
async function render(template,stack=[]){
 const tag=/<(sp-[a-z0-9-]+)\s*\/>/g;
 let output='',last=0,match;
 while((match=tag.exec(template))){
  output+=template.slice(last,match.index);
  const selector=match[1],child=components.get(selector);
  if(!child)throw new Error('Unknown component selector '+selector);
  if(stack.includes(selector))throw new Error('Recursive component '+[...stack,selector].join(' -> '));
  output+=await render(child,[...stack,selector]);
  last=tag.lastIndex;
 }
 return output+template.slice(last);
}
const staticApp=await render(await readFile('src/app/app.component.html','utf8'),['app-root']);
let html=await readFile('public/index.html','utf8');
html=html.replace('Sign-in is provided by ChatGPT; SafePrice stores only the site-scoped account identifier, export request identifier and claim timestamp to enforce one free export.','When enabled, Google sign-in uses your account identifier; we store the identifier, session token hash and expiry, and export claim records when the free beta is off.')
 .replace('ChatGPT Sites hosts this page','Cloudflare hosts this page')
 .replace('https://openai.com/policies/privacy-policy/','https://www.cloudflare.com/privacypolicy/')
 .replace('https://openai.com/policies/chatgpt-sites-terms/','https://www.cloudflare.com/terms/');
html=html.replace(/<link rel="stylesheet" href="style\.css[^"]*">/,'');
html=html.replace(/<script defer src="vendor\/exceljs\.min\.js"><\/script>/,'');
html=html.replace(/<script type="module" src="app\.js"><\/script>/,'');
const angularHtml=await readFile('dist/angular/browser/index.html','utf8');
const css=[...angularHtml.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/g)].map(m=>m[1]);
const mainTag=angularHtml.match(/<script\b[^>]*type="module"[^>]*><\/script>/)?.[0];
const main=mainTag?.match(/\bsrc="([^"]+)"/)?.[1];
if(!main)throw new Error('Angular entry bundle missing from production output');
const guides=[];
for(const path of GUIDE_PATHS){
 const guide=describeGuide(path,await readFile(out+path,'utf8'));
 await writeFile(out+path,guide.html);
 guides.push(guide.page);
}
html=html.replace('</head>',css.map(href=>'<link rel="stylesheet" href="'+href+'">').join('')+seoHead(guides)+'</head>');
html=html.replace(/<body([^>]*)>[\s\S]*?<\/body>/,'<body$1><app-root>'+staticApp+'</app-root><script type="module" src="'+main+'"></script></body>');
await writeFile(out+'/index.html',html);
const adminPath=out+'/admin.html';
let admin=await readFile(adminPath,'utf8');
admin=admin.replace('src="/admin.js"','src="/legacy/admin.js"').replace('src="admin.js"','src="/legacy/admin.js"');
await writeFile(adminPath,admin);
let legacy=await readFile(out+'/legacy/app.js','utf8');
legacy=legacy.replace("$('signIn').hidden=demo||account?.betaOne||account?.signedIn!==false","$('signIn').hidden=demo||account?.betaOne||!account?.authEnabled||account.signedIn; $('logout').hidden=!account?.signedIn; $('headerSignIn').hidden=!account?.authEnabled||account.signedIn; $('exportHelp').hidden=demo||account?.betaOne||account?.signedIn||!account?.authEnabled");
await writeFile(out+'/legacy/app.js',legacy);
await writeFile(out+'/robots.txt',robotsTxt());
await writeFile(out+'/sitemap.xml',sitemapXml());

const files=[];
async function collect(dir,prefix=''){
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const relative=prefix+entry.name;
  if(entry.isDirectory())await collect(dir+'/'+entry.name,relative+'/');
  else files.push(relative);
 }
}
await collect(out);
const assets=files.filter(file=>/\.(?:js|css)$/.test(file)).sort();
const digest=createHash('sha256');
for(const file of assets)digest.update(file+'\0').update(await readFile(out+'/'+file)).update('\0');
const version=digest.digest('hex').slice(0,20);
const assetRoot=out+'/assets/'+version;
for(const file of assets){
 const destination=assetRoot+'/'+file;
 await mkdir(destination.slice(0,destination.lastIndexOf('/')),{recursive:true});
 await cp(out+'/'+file,destination);
}
const assetSet=new Set(assets);
for(const file of files.filter(file=>file.endsWith('.html'))){
 const path=out+'/'+file,document=await readFile(path,'utf8');
 const revised=document.replace(/\b(src|href)="(\/?[^"]+\.(?:js|css))"/g,(original,attr,url)=>{
  const asset=url.replace(/^\//,'');
  return assetSet.has(asset)?attr+'="/assets/'+version+'/'+asset+'"':original;
 });
 if(revised!==document)await writeFile(path,revised);
}
