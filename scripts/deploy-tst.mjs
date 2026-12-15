// Only the dedicated TST branch may deploy, and never with the production database.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const configPath='environments/tst/wrangler.generated.jsonc';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createTstConfig(dbId,branch,template,production){
 if(branch!=='tst')throw Error('TST deploys are allowed only from the tst branch.');
 if(typeof dbId!=='string'||!uuid.test(dbId)||/^0{8}-0{4}-0{4}-0{4}-0{12}$/.test(dbId)||
   production.d1_databases.some(d=>d.database_id.toLowerCase()===dbId.toLowerCase()))throw Error('Provide a separate TST_DATABASE_ID, never production D1.');
 if(template.name!=='safeprice-tst'||template.main!=='../../worker/tst.js'||template.preview_urls!==false||template.assets.run_worker_first!==true||
   template.d1_databases.length!==1||template.d1_databases[0].binding!=='TST_DB'||template.d1_databases[0].database_name!=='safeprice_tst_db')throw Error('Unsafe TST configuration.');
 const config=structuredClone(template);config.d1_databases[0].database_id=dbId;return config;
}
function run(cmd,args){execFileSync(cmd,args,{stdio:'inherit',cwd:root});}
function deploy(){
 const branch=process.env.WORKERS_CI==='1'?process.env.WORKERS_CI_BRANCH:
  execFileSync('git',['branch','--show-current'],{cwd:root,encoding:'utf8'}).trim();
 const config=createTstConfig(process.env.TST_DATABASE_ID,branch,JSON.parse(readFileSync(root+'environments/tst/wrangler.jsonc','utf8')),JSON.parse(readFileSync(root+'wrangler.jsonc','utf8')));
 try{
  run('npm',['run','ci']);
  writeFileSync(root+configPath,JSON.stringify(config,null,2)+'\n',{mode:0o600});
  run('npx',['wrangler','d1','migrations','apply','TST_DB','--remote','--config',configPath]);
  run('npx',['wrangler','deploy','--config',configPath]);
 }finally{rmSync(root+configPath,{force:true});}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])deploy();
