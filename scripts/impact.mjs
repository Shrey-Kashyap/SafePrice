// Run from the repository root. Graphify reads code, git grep covers HTML,
// exact button names, docs, workflow files and assertions missed by AST edges.
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {repositoryIndex} from './reference-index.mjs';
import {parseArgs} from 'node:util';

const {values,positionals:terms}=parseArgs({allowPositionals:true,options:{ci:{type:'boolean'}}});
if(!terms.length||terms.some(term=>!term.trim()||term.startsWith('-')||term.includes('\n'))){
 console.error('Usage: npm run impact -- reviewHint "Explore sample files"');
 process.exit(2);
}
const env={...process.env,GRAPHIFY_BACKEND:'none'};
const version=readFileSync('scripts/graphify-requirements.txt','utf8').trim();
function graphify(...args){
 const command=values.ci?'graphify':'uvx';
 const argv=values.ci?args:['--from',version,'graphify',...args];
 const result=spawnSync(command,argv,{env,stdio:'inherit'});
 if(result.status!==0){
  console.error(result.error?.message||'Graphify failed: '+args[0]);
  process.exitCode=1;
  return false;
 }
 return true;
}

const built=graphify('extract','.','--code-only')&&existsSync('graphify-out/graph.json');
if(!built)process.exitCode=1;
if(built){
 // The first argument is the main symbol. The rest can be exact UI strings.
 graphify('query',terms[0],'--budget','1000');
 if(values.ci){
  graphify('cluster-only','.');
  graphify('export','html');
 }
}

const index=repositoryIndex();
console.log('Indexed',index.files.length,'tracked paths and',index.entities.length,'literal entities.');
for(const entity of index.entities){
 if(entity.kind==='table'||terms.includes(entity.name)){
  console.log(entity.kind,entity.name,entity.definitions.join(', '),'->',entity.references.join(', '));
 }
}
const references=Object.create(null);
for(const term of terms){
 const result=spawnSync('git',['grep','-n','-I','-i','-F','-e',term,'--','.',
  ':!graphify-out/**',':!**/vendor/**',':!package-lock.json',':!*.min.js'],
  {encoding:'utf8',maxBuffer:32*1024*1024});
 if(![0,1].includes(result.status))throw result.error||new Error(result.stderr);
 const locations=new Set();
 for(const line of result.stdout.split('\n')){
  const match=line.match(/^(.+?):(\d+):/);
  if(match)locations.add(match[1]+':'+match[2]);
 }
 const hits=[...locations].sort((a,b)=>Number(b.startsWith('test/'))-Number(a.startsWith('test/')));
 console.log('\n'+term+' references ('+hits.length+')');
 console.log(hits.join('\n')||'No literal references. Check alternate names and generated files.');
 references[term]=hits;
}
if(values.ci&&built){
 writeFileSync('graphify-out/references.json',JSON.stringify({...index,lookups:references},null,2)+'\n');
 for(const file of ['graph.html','GRAPH_REPORT.md']){
  if(!existsSync('graphify-out/'+file))throw Error('Missing graph artifact: '+file);
 }
}
