import {cp,mkdir,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {seoHead,robotsTxt,sitemapXml} from '../worker/seo.js';
const out='dist/cloudflare';await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});await cp('public',out,{recursive:true});
let html=await readFile(out+'/index.html','utf8');
html=html.replace('Sign-in is provided by ChatGPT; SafePrice stores only the site-scoped account identifier, export request identifier and claim timestamp to enforce one free export.','When enabled, Google sign-in uses your account identifier; we store the identifier, session token hash and expiry, and export claim records when the free beta is off.').replace('ChatGPT Sites hosts this page','Cloudflare hosts this page').replace('https://openai.com/policies/privacy-policy/','https://www.cloudflare.com/privacypolicy/').replace('https://openai.com/policies/chatgpt-sites-terms/','https://www.cloudflare.com/terms/')
.replace('/signin-with-chatgpt?return_to=/','/auth/google').replace('Sign in with ChatGPT','Continue with Google').replace('<span class="tag" id="accountStatus">','<form method="POST" action="/auth/logout" id="logout" hidden><button class="secondary" type="submit">Sign out</button></form><a id="headerSignIn" href="/auth/google" hidden>Continue with Google</a><span class="tag" id="accountStatus">');
html=html.replace('</head>',seoHead()+'</head>');
await writeFile(out+'/index.html',html);
await writeFile(out+'/robots.txt',robotsTxt());
await writeFile(out+'/sitemap.xml',sitemapXml());
let js=await readFile(out+'/app.js','utf8');
js=js.replace("$('signIn').hidden=demo||account?.betaOne||account?.signedIn!==false","$('signIn').hidden=demo||account?.betaOne||!account?.authEnabled||account.signedIn; $('logout').hidden=!account?.signedIn; $('headerSignIn').hidden=!account?.authEnabled||account.signedIn; $('exportHelp').hidden=demo||account?.betaOne||account?.signedIn||!account?.authEnabled");
await writeFile(out+'/app.js',js);

// Publish one content-addressed asset graph so a new HTML revision cannot load
// cached modules from an earlier release. Keep the old unversioned paths for
// compatibility; all generated pages use the versioned graph.
const files=[];
async function collect(dir,prefix=''){
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const relative=prefix+entry.name;
  if(entry.isDirectory())await collect(dir+'/'+entry.name,relative+'/');
  else files.push(relative);
 }
}
await collect(out);
const assets=files.filter(f=>/\.(?:js|css)$/.test(f)).sort();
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
for(const file of files.filter(f=>f.endsWith('.html'))){
 const document=await readFile(out+'/'+file,'utf8');
 const revised=document.replace(/\b(src|href)="(\/?[^"]+\.(?:js|css))"/g,(original,attr,path)=>{
  const asset=path.replace(/^\//,'');
  return assetSet.has(asset)?attr+'="/assets/'+version+'/'+asset+'"':original;
 });
 if(revised!==document)await writeFile(out+'/'+file,revised);
}
