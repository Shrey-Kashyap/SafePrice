import {mkdir,readFile,readdir,writeFile,copyFile,rm} from 'node:fs/promises';
const types={png:'image/png',ico:'image/x-icon',svg:'image/svg+xml',html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',txt:'text/plain; charset=utf-8'};
const assets={};
async function walk(dir,prefix=''){
 for(const f of await readdir(dir,{withFileTypes:true})){
  const p=dir+'/'+f.name,k=prefix+'/'+f.name;
  if(f.isDirectory()){await walk(p,k);continue;}
  const ext=f.name.split('.').pop();
  const binary=ext==='png'||ext==='ico';
  assets[k]={type:types[ext]||types.txt,body:await readFile(p,binary?'base64':'utf8'),binary};
 }
}
await walk('public');
await rm('dist',{recursive:true,force:true});await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true});await mkdir('dist/drizzle',{recursive:true});
const source=await readFile('worker/index.js','utf8');
await writeFile('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+source.replace("import { assets } from './assets.js';",''));
await copyFile('.openai/hosting.json','dist/.openai/hosting.json').catch(e=>{if(e.code!=='ENOENT')throw e});
for(const name of await readdir('drizzle'))await copyFile('drizzle/'+name,'dist/drizzle/'+name);
