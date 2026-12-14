// Explicitly guarded entry points; never apply production migrations from a feature or TST branch.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
export function assertProductionBranch(branch){
 if(branch!=='main')throw Error('Production migrations and deployments are restricted to main.');
}
function run(cmd,args){execFileSync(cmd,args,{cwd:root,stdio:'inherit'});}
function release(mode){
 const branch=process.env.WORKERS_CI==='1'?process.env.WORKERS_CI_BRANCH:
  execFileSync('git',['branch','--show-current'],{cwd:root,encoding:'utf8'}).trim();
 assertProductionBranch(branch);
 if(mode==='migrate')run('npx',['wrangler','d1','migrations','apply','DB','--remote','--config','wrangler.jsonc']);
 else if(mode==='deploy'){
  run('npm',['run','ci']);
  run('npm',['run','db:migrations:apply']);
  run('npx',['wrangler','deploy','--config','wrangler.jsonc']);
 }else throw Error('Expected migrate or deploy');
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])release(process.argv[2]);
