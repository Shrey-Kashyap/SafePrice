import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';

// Complement AST traversal with a tracked-file inventory and literal references.
// A shared token is a candidate relationship, never evidence that code executed.
export function indexFiles(files){
 const sources=new Map(),entities=new Map();
 function define(kind,name,file){
  const id=kind+':'+name;
  if(!entities.has(id))entities.set(id,{kind,name,definitions:[],references:[]});
  entities.get(id).definitions.push(file);
 }
 for(const file of files){
  if(!/\.(?:html|sql|js|mjs|ts|css|py|rs|jsonc|yml|yaml)$/i.test(file)||/\.min\.js$|\/vendor\//.test(file)||!existsSync(file))continue;
  const source=readFileSync(file,'utf8');
  sources.set(file,source);
  if(file.endsWith('.sql')){
   for(const m of source.matchAll(/\bcreate\s+table\s+(?:if\s+not\s+exists\s+)?["\x60\[]?(\w+)/gi))define('table',m[1],file);
  }
  if(file.endsWith('.html')){
   for(const m of source.matchAll(/\sid="([\w-]+)"/g))define('dom',m[1],file);
   for(const m of source.matchAll(/<(?:a|button)\b[^>]*>([^<>]{4,80})<\/(?:a|button)>/gi))define('label',m[1].trim(),file);
  }
 }
 for(const entity of entities.values()){
  const token=entity.kind==='table'?new RegExp('\\b'+entity.name+'\\b','i'):null;
  for(const [file,source] of sources){
   if(entity.definitions.includes(file))continue;
   if(token?token.test(source):source.includes(entity.name))entity.references.push(file);
  }
 }
 return {files,entities:[...entities.values()]};
}
export function repositoryIndex(){
 const files=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
 return indexFiles(files);
}
