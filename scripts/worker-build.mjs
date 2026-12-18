import {execFileSync} from 'node:child_process';
execFileSync('npm',['run','ci'],{stdio:'inherit'});
// Cloudflare's Git production deploy must migrate before publishing the Worker.
// Never migrate remote D1 from local dev, GitHub CI or branch previews.
if(process.env.WORKERS_CI==='1'&&process.env.WORKERS_CI_BRANCH==='main'){
 execFileSync('npm',['run','db:migrations:apply'],{stdio:'inherit'});
}
